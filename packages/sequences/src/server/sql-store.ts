/**
 * A store over the tables in sql/0001_sequences.sql, for apps that talk to
 * Postgres directly. It needs only a `query(text, params)` function — a pg
 * `Pool` fits as is (`pool.query.bind(pool)`), so does a Neon client.
 *
 * It gives the tick everything but the app's own knowledge: `source` minus
 * signals, `effects` minus rendering and notification, plus CRUD, enrolment,
 * suppressions, the outbox sender (`deliverDue`) and canvas stats. The app
 * composes:
 *
 *   const store = createSqlSequenceStore({ query, settings: extendSettings });
 *   runSequencesTick(
 *     { ...store.source, loadSignals },
 *     { ...store.effects, render },
 *     { conditions, exitRule },
 *   );
 *
 * Timestamps: Postgres keeps microseconds and JS Dates keep milliseconds, so
 * the CAS claim compares against the TEXT of next_run_at as read, never a
 * round-tripped Date.
 */
import type { PendingStatus } from "../plan.js";
import { aggregateNodeStats, type SequenceNodeStats } from "../node-stats.js";
import { normalizeGraph, normalizeSettings } from "../normalize.js";
import { walkOrder } from "../graph.js";
import type {
  BaseCondition,
  EnrollmentSource,
  EnrollmentStatus,
  FollowUpSequence,
  SequenceEnrollment,
  SequenceGraph,
  SequenceSettings,
  SequenceStatus,
} from "../types.js";
import type { QueueEmailRequest, RunnerEffects, SequenceEventKind, SequenceEventPayload } from "../runner/effects.js";
import type { TickSource } from "../runner/tick.js";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Row = Record<string, any>;
export type QueryFn = (text: string, params?: unknown[]) => Promise<{ rows: Row[]; rowCount?: number | null }>;

export interface SqlStoreOptions<X extends object, T> {
  query: QueryFn;
  /** Hydrate the app's own settings fields from the stored blob. */
  settings: (raw: Record<string, unknown>) => X;
  /** Hydrate the stored trigger; omit for manual-only sequences. */
  trigger?: (raw: unknown) => T | null;
}

export type SqlSequence<C extends BaseCondition, X extends object, T> = FollowUpSequence<C, X, T>;
export type SqlEnrollment = SequenceEnrollment<string, Record<string, unknown>>;

export interface SequenceSummary {
  id: string;
  name: string;
  status: SequenceStatus;
  updatedAt: string;
  steps: number;
  active: number;
  completed: number;
  exited: number;
}

export interface EnrollmentListRow extends SqlEnrollment {
  emailsSent: number;
}

export type EnrollResult =
  | { ok: true; enrollmentId: string }
  | { ok: false; code: "suppressed" | "already_enrolled" | "not_active" | "not_found" | "invalid_email"; message: string };

export interface OutboxRow {
  id: string;
  orgId: string;
  enrollmentId: string | null;
  sequenceId: string | null;
  stepId: string | null;
  leadEmail: string;
  fromEmail: string | null;
  subject: string;
  body: string;
  sendAt: string;
}

export type SendOutcome = { ok: true; providerId?: string | null } | { ok: false; error: string; retry?: boolean };

const iso = (v: unknown): string => (v instanceof Date ? v.toISOString() : String(v));
const isoOrNull = (v: unknown): string | null => (v == null ? null : iso(v));
const lower = (e: string) => e.trim().toLowerCase();
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

/** Columns that patches may write. Anything else in a patch is a bug, not data. */
const ENROLLMENT_COLUMNS = new Set([
  "status",
  "current_step_id",
  "next_run_at",
  "pending_scheduled_id",
  "last_email_sent_at",
  "attempts",
  "exited_at",
  "exit_reason",
  "error",
]);

export function createSqlSequenceStore<C extends BaseCondition, X extends object, T = unknown>(opts: SqlStoreOptions<X, T>) {
  const { query } = opts;
  type Seq = SqlSequence<C, X, T>;
  /** next_run_at exactly as Postgres printed it, for the CAS claim. */
  const nextRunRaw = new Map<string, string>();

  function rowToSequence(r: Row): Seq {
    return {
      id: r.id,
      orgId: r.org_id,
      name: r.name ?? "",
      status: (r.status ?? "draft") as SequenceStatus,
      fromEmail: r.from_email ?? null,
      settings: normalizeSettings(r.settings, opts.settings),
      graph: normalizeGraph<C>(r.graph),
      trigger: opts.trigger ? opts.trigger(r.trigger) : null,
      createdBy: r.created_by ?? null,
      createdAt: iso(r.created_at),
      updatedAt: iso(r.updated_at),
    };
  }

  function rowToEnrollment(r: Row): SqlEnrollment {
    if (r.next_run_raw) nextRunRaw.set(r.id, r.next_run_raw);
    return {
      id: r.id,
      sequenceId: r.sequence_id,
      orgId: r.org_id,
      leadEmail: r.lead_email ?? "",
      status: (r.status ?? "active") as EnrollmentStatus,
      currentStepId: r.current_step_id ?? null,
      nextRunAt: iso(r.next_run_at),
      pendingScheduledId: r.pending_scheduled_id ?? null,
      lastEmailSentAt: isoOrNull(r.last_email_sent_at),
      attempts: r.attempts ?? 0,
      enteredAt: iso(r.entered_at),
      exitedAt: isoOrNull(r.exited_at),
      exitReason: r.exit_reason ?? null,
      error: r.error ?? null,
      enrolledBy: r.enrolled_by ?? null,
      source: (r.source ?? "manual") as EnrollmentSource,
      context: r.context ?? {},
    };
  }

  async function logEvent(args: {
    orgId: string;
    leadEmail: string;
    kind: SequenceEventKind | "sequence_enrolled";
    payload: SequenceEventPayload | Record<string, unknown>;
  }): Promise<void> {
    const seqId = (args.payload as { sequenceId?: string }).sequenceId ?? null;
    await query(
      `insert into sequence_events (org_id, lead_email, sequence_id, kind, payload) values ($1, $2, $3, $4, $5)`,
      [args.orgId, lower(args.leadEmail), seqId, args.kind, JSON.stringify(args.payload)],
    ).catch((e) => console.error("[sequences] logEvent", args.kind, e));
  }

  // ── Tick source (minus signals) ────────────────────────────────────────
  const source: Omit<TickSource<Seq, SqlEnrollment, never, never>, "loadSignals" | "loadEnv"> = {
    async loadDue(now, limit) {
      const { rows } = await query(
        `select *, next_run_at::text as next_run_raw from sequence_enrollments
          where status = 'active' and next_run_at <= $1 order by next_run_at asc limit $2`,
        [now.toISOString(), limit],
      );
      return rows.map(rowToEnrollment);
    },
    async claim(enrollment, until) {
      const raw = nextRunRaw.get(enrollment.id);
      const { rowCount } = await query(
        `update sequence_enrollments set next_run_at = $2
          where id = $1 and status = 'active' and next_run_at = $3::timestamptz`,
        [enrollment.id, until.toISOString(), raw ?? enrollment.nextRunAt],
      );
      return (rowCount ?? 0) > 0;
    },
    async loadSequences(ids) {
      const out = new Map<string, Seq>();
      if (!ids.length) return out;
      const { rows } = await query(`select * from follow_up_sequences where id = any($1::uuid[])`, [ids]);
      for (const r of rows) out.set(r.id, rowToSequence(r));
      return out;
    },
    async loadPendings(ids) {
      const out = new Map<string, { status: PendingStatus; sendAt: string }>();
      if (!ids.length) return out;
      const { rows } = await query(`select id, status, send_at from sequence_emails where id = any($1::uuid[])`, [ids]);
      for (const r of rows) out.set(r.id, { status: r.status as PendingStatus, sendAt: iso(r.send_at) });
      return out;
    },
  };

  // ── Runner effects (minus render/notify/canSend) ───────────────────────
  const effects: Omit<RunnerEffects<Seq, SqlEnrollment>, "render" | "canSend" | "notify" | "notifyTask"> = {
    async updateEnrollment(id, patch) {
      const cols = Object.keys(patch).filter((k) => ENROLLMENT_COLUMNS.has(k));
      if (!cols.length) return;
      const sets = cols.map((c, i) => `${c} = $${i + 2}`).join(", ");
      await query(`update sequence_enrollments set ${sets} where id = $1`, [id, ...cols.map((c) => patch[c])]).catch((e) =>
        console.error("[sequences] updateEnrollment", id, e),
      );
    },
    async cancelPending(scheduledId) {
      await query(`update sequence_emails set status = 'canceled' where id = $1 and status = 'scheduled'`, [scheduledId]).catch(
        (e) => console.error("[sequences] cancelPending", scheduledId, e),
      );
    },
    async queueEmail(req: QueueEmailRequest<Seq, SqlEnrollment>) {
      try {
        const { rows } = await query(
          `insert into sequence_emails (org_id, enrollment_id, sequence_id, step_id, lead_email, from_email, subject, body, send_at)
           values ($1, $2, $3, $4, $5, $6, $7, $8, $9) returning id`,
          [
            req.enrollment.orgId,
            req.enrollment.id,
            req.sequence.id,
            req.stepId,
            req.enrollment.leadEmail,
            req.sequence.fromEmail,
            req.subject,
            req.body,
            req.sendAt.toISOString(),
          ],
        );
        return rows[0]?.id ?? null;
      } catch (e) {
        console.error("[sequences] queueEmail", req.enrollment.id, e);
        return null;
      }
    },
    async sentHistory(enrollmentId) {
      const { rows } = await query(
        `select subject from sequence_emails where enrollment_id = $1 and status = 'sent' order by send_at asc`,
        [enrollmentId],
      );
      return { count: rows.length, subjects: rows.map((r) => r.subject as string) };
    },
    logEvent,
  };

  // ── Sequences CRUD ─────────────────────────────────────────────────────
  async function listSequences(orgId: string): Promise<SequenceSummary[]> {
    const { rows } = await query(
      `select s.*,
         count(e.*) filter (where e.status = 'active')    as n_active,
         count(e.*) filter (where e.status = 'completed') as n_completed,
         count(e.*) filter (where e.status in ('exited','failed')) as n_exited
       from follow_up_sequences s
       left join sequence_enrollments e on e.sequence_id = s.id
       where s.org_id = $1 and s.status <> 'archived'
       group by s.id order by s.updated_at desc`,
      [orgId],
    );
    return rows.map((r) => {
      const seq = rowToSequence(r);
      return {
        id: seq.id,
        name: seq.name,
        status: seq.status,
        updatedAt: seq.updatedAt,
        steps: walkOrder(seq.graph).length,
        active: Number(r.n_active ?? 0),
        completed: Number(r.n_completed ?? 0),
        exited: Number(r.n_exited ?? 0),
      };
    });
  }

  async function getSequence(orgId: string, id: string): Promise<Seq | null> {
    const { rows } = await query(`select * from follow_up_sequences where org_id = $1 and id = $2`, [orgId, id]);
    return rows[0] ? rowToSequence(rows[0]) : null;
  }

  async function listActiveSequences(orgId: string): Promise<Seq[]> {
    const { rows } = await query(`select * from follow_up_sequences where org_id = $1 and status = 'active'`, [orgId]);
    return rows.map(rowToSequence);
  }

  async function createSequence(args: {
    orgId: string;
    name: string;
    graph?: SequenceGraph<C>;
    settings?: SequenceSettings<X>;
    trigger?: T | null;
    fromEmail?: string | null;
    createdBy?: string | null;
  }): Promise<Seq> {
    const { rows } = await query(
      `insert into follow_up_sequences (org_id, name, graph, settings, trigger, from_email, created_by)
       values ($1, $2, $3, $4, $5, $6, $7) returning *`,
      [
        args.orgId,
        args.name.trim() || "Untitled sequence",
        JSON.stringify(args.graph ?? { root: null, nodes: {} }),
        JSON.stringify(args.settings ?? {}),
        args.trigger == null ? null : JSON.stringify(args.trigger),
        args.fromEmail ?? null,
        args.createdBy ?? null,
      ],
    );
    return rowToSequence(rows[0]!);
  }

  /** Patch name/graph/settings/trigger/status/fromEmail. A graph write bumps graph_version. */
  async function updateSequence(
    orgId: string,
    id: string,
    patch: Partial<{ name: string; graph: SequenceGraph<C>; settings: SequenceSettings<X>; trigger: T | null; status: SequenceStatus; fromEmail: string | null }>,
  ): Promise<Seq | null> {
    const sets: string[] = [];
    const vals: unknown[] = [orgId, id];
    const add = (col: string, v: unknown) => {
      vals.push(v);
      sets.push(`${col} = $${vals.length}`);
    };
    if (patch.name !== undefined) add("name", patch.name.trim() || "Untitled sequence");
    if (patch.graph !== undefined) {
      add("graph", JSON.stringify(patch.graph));
      sets.push("graph_version = graph_version + 1");
    }
    if (patch.settings !== undefined) add("settings", JSON.stringify(patch.settings));
    if (patch.trigger !== undefined) add("trigger", patch.trigger == null ? null : JSON.stringify(patch.trigger));
    if (patch.status !== undefined) add("status", patch.status);
    if (patch.fromEmail !== undefined) add("from_email", patch.fromEmail);
    if (!sets.length) return getSequence(orgId, id);
    sets.push("updated_at = now()");
    const { rows } = await query(
      `update follow_up_sequences set ${sets.join(", ")} where org_id = $1 and id = $2 returning *`,
      vals,
    );
    return rows[0] ? rowToSequence(rows[0]) : null;
  }

  // ── Suppressions ───────────────────────────────────────────────────────
  async function suppress(orgId: string, email: string, reason: "unsubscribe" | "manual" | "bounce", src: "link" | "one_click" | "manual" | "system") {
    await query(
      `insert into sequence_suppressions (org_id, email, reason, source) values ($1, $2, $3, $4)
       on conflict (org_id, email) do nothing`,
      [orgId, lower(email), reason, src],
    );
    // Suppression exits every active enrollment at once rather than waiting for a tick.
    const { rows } = await query(
      `select id from sequence_enrollments where org_id = $1 and lead_email = $2 and status = 'active'`,
      [orgId, lower(email)],
    );
    for (const r of rows) await unenroll(orgId, r.id, "suppressed");
  }

  async function suppressedSet(orgId: string, emails: string[]): Promise<Set<string>> {
    if (!emails.length) return new Set();
    const { rows } = await query(`select email from sequence_suppressions where org_id = $1 and email = any($2::text[])`, [
      orgId,
      emails.map(lower),
    ]);
    return new Set(rows.map((r) => r.email as string));
  }

  // ── Enrolment ──────────────────────────────────────────────────────────
  async function enroll(args: {
    orgId: string;
    sequenceId: string;
    email: string;
    source?: EnrollmentSource;
    enrolledBy?: string | null;
    context?: Record<string, unknown>;
  }): Promise<EnrollResult> {
    const email = lower(args.email);
    if (!EMAIL_RE.test(email)) return { ok: false, code: "invalid_email", message: "That email doesn't look right." };
    const seq = await getSequence(args.orgId, args.sequenceId);
    if (!seq) return { ok: false, code: "not_found", message: "Sequence not found." };
    if (seq.status !== "active") return { ok: false, code: "not_active", message: "Activate the sequence first." };
    if ((await suppressedSet(args.orgId, [email])).size) {
      return { ok: false, code: "suppressed", message: "This address unsubscribed from automated email." };
    }
    try {
      const { rows } = await query(
        `insert into sequence_enrollments (sequence_id, org_id, lead_email, source, enrolled_by, context, graph_version)
         select $1, $2, $3, $4, $5, $6, graph_version from follow_up_sequences where id = $1 returning id`,
        [seq.id, args.orgId, email, args.source ?? "manual", args.enrolledBy ?? null, JSON.stringify(args.context ?? {})],
      );
      const id = rows[0]?.id as string;
      await logEvent({ orgId: args.orgId, leadEmail: email, kind: "sequence_enrolled", payload: { sequenceId: seq.id, sequenceName: seq.name, source: args.source ?? "manual" } });
      return { ok: true, enrollmentId: id };
    } catch (e) {
      if ((e as { code?: string }).code === "23505") {
        return { ok: false, code: "already_enrolled", message: "Already in an active sequence." };
      }
      throw e;
    }
  }

  async function unenroll(orgId: string, enrollmentId: string, reason: string = "manual"): Promise<boolean> {
    const { rows } = await query(
      `update sequence_enrollments set status = 'exited', exit_reason = $3, exited_at = now(), pending_scheduled_id = null
        where org_id = $1 and id = $2 and status = 'active'
        returning lead_email, sequence_id, (select name from follow_up_sequences f where f.id = sequence_id) as sequence_name`,
      [orgId, enrollmentId, reason],
    );
    const r = rows[0];
    if (!r) return false;
    await query(`update sequence_emails set status = 'canceled' where enrollment_id = $1 and status = 'scheduled'`, [enrollmentId]);
    await logEvent({ orgId, leadEmail: r.lead_email, kind: "sequence_exited", payload: { sequenceId: r.sequence_id, sequenceName: r.sequence_name ?? "", reason } });
    return true;
  }

  /** Every prior enrollment of this person in this sequence, for `mayReenroll`. */
  async function priorEnrollments(orgId: string, sequenceId: string, email: string) {
    const { rows } = await query(
      `select entered_at, status from sequence_enrollments where org_id = $1 and sequence_id = $2 and lead_email = $3`,
      [orgId, sequenceId, lower(email)],
    );
    return rows.map((r) => ({ enteredAt: iso(r.entered_at), status: r.status as string }));
  }

  async function listEnrollments(orgId: string, sequenceId: string, limit = 200): Promise<EnrollmentListRow[]> {
    const { rows } = await query(
      `select e.*, (select count(*) from sequence_emails m where m.enrollment_id = e.id and m.status = 'sent') as emails_sent
         from sequence_enrollments e where e.org_id = $1 and e.sequence_id = $2
         order by (e.status = 'active') desc, e.entered_at desc limit $3`,
      [orgId, sequenceId, limit],
    );
    return rows.map((r) => ({ ...rowToEnrollment(r), emailsSent: Number(r.emails_sent ?? 0) }));
  }

  async function nodeStats(orgId: string, sequenceId: string): Promise<SequenceNodeStats> {
    const [en, ob, ev] = await Promise.all([
      query(`select status, exit_reason from sequence_enrollments where org_id = $1 and sequence_id = $2`, [orgId, sequenceId]),
      query(`select step_id, status from sequence_emails where org_id = $1 and sequence_id = $2`, [orgId, sequenceId]),
      query(`select payload from sequence_events where sequence_id = $1 and kind = 'sequence_branch'`, [sequenceId]),
    ]);
    return aggregateNodeStats(
      en.rows as { status: string; exit_reason: string | null }[],
      ob.rows as { step_id: string | null; status: string }[],
      ev.rows as { payload: { stepId?: string; result?: boolean } | null }[],
    );
  }

  // ── Outbox sender ──────────────────────────────────────────────────────
  /**
   * Send every scheduled email that's due. Each row is claimed
   * scheduled → sending first (so two crons never send one row), suppression
   * is re-checked right before sending, and the row ends `sent` or `failed`.
   * The runner notices on its next tick and walks on.
   */
  async function deliverDue(
    send: (email: OutboxRow) => Promise<SendOutcome>,
    opts: { now?: Date; limit?: number } = {},
  ): Promise<{ sent: number; failed: number; skipped: number }> {
    const now = opts.now ?? new Date();
    const counts = { sent: 0, failed: 0, skipped: 0 };
    const { rows } = await query(
      `select * from sequence_emails where status = 'scheduled' and send_at <= $1 order by send_at asc limit $2`,
      [now.toISOString(), opts.limit ?? 40],
    );
    for (const r of rows) {
      const claimed = await query(`update sequence_emails set status = 'sending' where id = $1 and status = 'scheduled'`, [r.id]);
      if (!claimed.rowCount) {
        counts.skipped++;
        continue;
      }
      if ((await suppressedSet(r.org_id, [r.lead_email])).size) {
        await query(`update sequence_emails set status = 'canceled', error = 'suppressed' where id = $1`, [r.id]);
        counts.skipped++;
        continue;
      }
      let outcome: SendOutcome;
      try {
        outcome = await send({
          id: r.id,
          orgId: r.org_id,
          enrollmentId: r.enrollment_id ?? null,
          sequenceId: r.sequence_id ?? null,
          stepId: r.step_id ?? null,
          leadEmail: r.lead_email,
          fromEmail: r.from_email ?? null,
          subject: r.subject,
          body: r.body,
          sendAt: iso(r.send_at),
        });
      } catch (e) {
        outcome = { ok: false, error: e instanceof Error ? e.message : String(e), retry: true };
      }
      if (outcome.ok) {
        await query(`update sequence_emails set status = 'sent', sent_at = now(), provider_id = $2, error = null where id = $1`, [
          r.id,
          outcome.providerId ?? null,
        ]);
        counts.sent++;
      } else if (outcome.retry && (r.attempts ?? 0) < 2) {
        // A transient failure goes back in the queue for the next run.
        await query(`update sequence_emails set status = 'scheduled', attempts = attempts + 1, error = $2 where id = $1`, [
          r.id,
          outcome.error,
        ]);
        counts.failed++;
      } else {
        await query(`update sequence_emails set status = 'failed', attempts = attempts + 1, error = $2 where id = $1`, [r.id, outcome.error]);
        counts.failed++;
      }
    }
    return counts;
  }

  async function markOpened(emailId: string): Promise<void> {
    await query(`update sequence_emails set opened_at = coalesce(opened_at, now()) where id = $1`, [emailId]);
  }

  /** Last sent email per enrollment (for BaseSignals.lastEmail). */
  async function lastEmails(enrollmentIds: string[]): Promise<Map<string, { sentAt: string; openedAt: string | null }>> {
    const out = new Map<string, { sentAt: string; openedAt: string | null }>();
    if (!enrollmentIds.length) return out;
    const { rows } = await query(
      `select distinct on (enrollment_id) enrollment_id, sent_at, opened_at from sequence_emails
        where enrollment_id = any($1::uuid[]) and status = 'sent' order by enrollment_id, sent_at desc`,
      [enrollmentIds],
    );
    for (const r of rows) out.set(r.enrollment_id, { sentAt: iso(r.sent_at), openedAt: isoOrNull(r.opened_at) });
    return out;
  }

  return {
    source,
    effects,
    rowToSequence,
    rowToEnrollment,
    listSequences,
    listActiveSequences,
    getSequence,
    createSequence,
    updateSequence,
    enroll,
    unenroll,
    priorEnrollments,
    listEnrollments,
    suppress,
    suppressedSet,
    nodeStats,
    deliverDue,
    markOpened,
    lastEmails,
    logEvent,
  };
}

export type SqlSequenceStore<C extends BaseCondition, X extends object, T> = ReturnType<typeof createSqlSequenceStore<C, X, T>>;
