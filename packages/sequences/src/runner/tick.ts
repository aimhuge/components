/**
 * One cron tick: find every enrollment that's due, claim it, and walk it as far
 * as it goes. The app supplies a `TickSource` (how to read its tables) and the
 * `RunnerEffects` (how to write them); this file owns the control flow.
 *
 * Claiming should be a compare-and-swap on `next_run_at` — `update … set
 * next_run_at = now + 10min where id = ? and next_run_at = <the value read>` —
 * so a crash mid-walk self-heals: the row is due again ten minutes later. The
 * one thing that must never happen, two emails for one step, should also be
 * guarded by a unique index on pending outbox rows per enrollment.
 *
 * Everything is loaded in batches before the loop; the loop only writes. One
 * enrollment's failure never ends the tick — each is caught, counted, logged.
 */
import type { PendingStatus, PlanConfig } from "../plan.js";
import type { BaseSignals } from "../types.js";
import { advanceEnrollment } from "./apply.js";
import { emptyCounters, type AnyEnrollment, type AnySequence, type RunnerEffects, type TickCounters } from "./effects.js";

/** Enrollments per tick. */
export const MAX_PER_TICK = 100;
/** How long a claim holds the row before it becomes due again (crash recovery). */
export const CLAIM_MS = 10 * 60 * 1000;

export interface TickSource<Seq extends AnySequence, Enr extends AnyEnrollment, Sig extends BaseSignals, Env> {
  /** Active enrollments with next_run_at <= now, oldest first, at most `limit`. */
  loadDue(now: Date, limit: number): Promise<Enr[]>;
  /** CAS-claim one enrollment until `until`; false = another tick has it. */
  claim(enrollment: Enr, until: Date): Promise<boolean>;
  loadSequences(ids: string[]): Promise<Map<string, Seq>>;
  /** Outbox rows behind `pendingScheduledId`, keyed by row id. */
  loadPendings(ids: string[]): Promise<Map<string, { status: PendingStatus; sendAt: string }>>;
  /** Signals for these enrollments, keyed by enrollment id. */
  loadSignals(due: Enr[], sequences: Map<string, Seq>): Promise<Map<string, Sig>>;
  /** Per-org context handed to exit rules. */
  loadEnv?(orgId: string): Promise<Env>;
}

export async function runSequencesTick<
  Seq extends AnySequence,
  Enr extends AnyEnrollment,
  Sig extends BaseSignals,
  Env,
  R extends string,
>(
  source: TickSource<Seq, Enr, Sig, Env>,
  effects: RunnerEffects<Seq, Enr, R>,
  config: PlanConfig<Sig, Seq["settings"], Env, R>,
  now: Date = new Date(),
  opts: { limit?: number; claimMs?: number; log?: (msg: string, err: unknown) => void } = {},
): Promise<TickCounters> {
  const counters = emptyCounters();
  const due = await source.loadDue(now, opts.limit ?? MAX_PER_TICK);
  if (due.length === 0) return counters;

  const sequences = await source.loadSequences([...new Set(due.map((e) => e.sequenceId))]);
  const pendings = await source.loadPendings(due.map((e) => e.pendingScheduledId).filter((v): v is string => !!v));
  const signals = await source.loadSignals(due, sequences);
  const envByOrg = new Map<string, Env>();
  if (source.loadEnv) {
    for (const orgId of new Set(due.map((e) => e.orgId))) envByOrg.set(orgId, await source.loadEnv(orgId));
  }
  const log = opts.log ?? ((msg, err) => console.error(msg, err));

  for (const enrollment of due) {
    const sequence = sequences.get(enrollment.sequenceId);
    if (!sequence) {
      counters.skipped++;
      continue;
    }
    if (!(await source.claim(enrollment, new Date(now.getTime() + (opts.claimMs ?? CLAIM_MS))))) {
      counters.skipped++;
      continue;
    }
    counters.processed++;
    const sig = signals.get(enrollment.id);
    if (!sig) {
      counters.skipped++;
      continue;
    }
    try {
      await advanceEnrollment(
        effects,
        config,
        {
          enrollment,
          sequence,
          pending: enrollment.pendingScheduledId ? (pendings.get(enrollment.pendingScheduledId) ?? null) : null,
          signals: sig,
          env: envByOrg.get(enrollment.orgId),
        },
        counters,
        now,
      );
    } catch (e) {
      counters.failed++;
      log(`[sequences] enrollment ${enrollment.id} failed`, e);
    }
  }
  return counters;
}
