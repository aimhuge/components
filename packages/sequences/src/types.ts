/**
 * Sequence types — the authored flow (a TREE of steps), a contact's enrollment
 * walking it, and the shape every app's branch conditions must share.
 *
 * The graph is a tree, not a DAG: every node is referenced exactly once from
 * its parent's `next` / `yes` / `no` slot, branches never rejoin, and there are
 * no cycles (validate.ts enforces all three). That keeps the auto-layout
 * trivial (layout.ts), the runner loop bounded by node count, and the editor's
 * insert/remove operations local.
 *
 * Generic over the app's CONDITION union (`C`), its SETTINGS extension (`X`)
 * and its TRIGGER union (`T`). Apps bind these once in their own types module:
 *
 *   export type SequenceGraph = Core.SequenceGraph<Condition>;
 *
 * Pure types only — safe in a client bundle.
 */

export type EmailMode = "template" | "ai";
export type AiTone = "warm" | "direct" | "casual" | "formal";

export interface EmailStep {
  id: string;
  kind: "email";
  mode: EmailMode;
  /** Template mode: subject/body with {{merge_fields}}. */
  subject?: string;
  body?: string;
  /** AI mode: what this touch should achieve, rendered per contact at send time. */
  aiInstructions?: string;
  aiTone?: AiTone;
  next: string | null;
}

export interface WaitStep {
  id: string;
  kind: "wait";
  days: number;
  hours: number;
  next: string | null;
}

/**
 * A to-do for the TEAM — never an email, never a pause. The runner logs it,
 * hands it to `notifyTask`, and continues to `next` in the same tick. A
 * blocking task needs a completion surface (queue, done-write, reminders) and
 * is deliberately not this.
 */
export interface TaskStep {
  id: string;
  kind: "task";
  /** Imperative, one line: "Call them about pricing". Required. */
  title: string;
  note?: string;
  next: string | null;
}

/** Every app condition is a tagged object; the registry (conditions.ts) gives it meaning. */
export interface BaseCondition {
  kind: string;
}

/** Conditions measured from enrollment or from the last sequence email. */
export type SinceAnchor = "enrollment" | "last_email";

export interface BranchStep<C extends BaseCondition = BaseCondition> {
  id: string;
  kind: "branch";
  condition: C;
  yes: string | null;
  no: string | null;
}

export type SequenceStep<C extends BaseCondition = BaseCondition> = EmailStep | WaitStep | TaskStep | BranchStep<C>;
export type StepKind = SequenceStep["kind"];

/** Which child slot of a parent a node hangs off. */
export type Slot = "next" | "yes" | "no";

export interface SequenceGraph<C extends BaseCondition = BaseCondition> {
  root: string | null;
  nodes: Record<string, SequenceStep<C>>;
}

export interface SendWindow {
  weekdaysOnly: boolean;
  /** Local hour (0–23) the window opens. */
  startHour: number;
  /** Local hour (1–24) the window closes (exclusive). */
  endHour: number;
  /** IANA zone, e.g. "Asia/Bangkok". */
  tz: string;
}

/** The settings the engine itself reads. Apps add their own (exit rules, goals). */
export interface CoreSettings {
  sendWindow: SendWindow;
  /** Compute the send window in the CONTACT's zone when signals know it. */
  sendInLeadTz: boolean;
  /** Later emails thread onto the enrollment's first send (Re: + In-Reply-To). */
  threadEmails: boolean;
  /** Auto-enrol triggers may re-enrol this many days after the last enrollment
   *  ended; null = once per person, ever. */
  reenrollAfterDays: number | null;
}

// eslint-disable-next-line @typescript-eslint/no-empty-object-type
export type SequenceSettings<X extends object = {}> = CoreSettings & X;

export type SequenceStatus = "draft" | "active" | "paused" | "archived";

export interface FollowUpSequence<
  C extends BaseCondition = BaseCondition,
  // eslint-disable-next-line @typescript-eslint/no-empty-object-type
  X extends object = {},
  T = unknown,
> {
  id: string;
  orgId: string;
  name: string;
  status: SequenceStatus;
  /** Sending identity. Apps with one fixed sender may leave it null. */
  fromEmail: string | null;
  settings: SequenceSettings<X>;
  graph: SequenceGraph<C>;
  trigger: T | null;
  createdBy: string | null;
  createdAt: string;
  updatedAt: string;
}

export type EnrollmentStatus = "active" | "completed" | "exited" | "failed";

/** Reasons the engine itself produces. Apps widen this with their own (replied, booked, stage…). */
export type CoreExitReason =
  | "bounced"
  | "suppressed"
  | "manual"
  | "sequence_archived"
  | "send_failed"
  | "render_failed"
  | "graph_invalid"
  | "merged";

export type ExitReason<R extends string = never> = CoreExitReason | R;

export type EnrollmentSource = "manual" | "trigger" | "mcp";

export interface SequenceEnrollment<R extends string = string, Ctx extends object = Record<string, unknown>> {
  id: string;
  sequenceId: string;
  orgId: string;
  /** The contact being walked. Named "lead" for history; any email address. */
  leadEmail: string;
  status: EnrollmentStatus;
  currentStepId: string | null;
  nextRunAt: string;
  pendingScheduledId: string | null;
  lastEmailSentAt: string | null;
  attempts: number;
  enteredAt: string;
  exitedAt: string | null;
  exitReason: ExitReason<R> | null;
  error: string | null;
  enrolledBy: string | null;
  source: EnrollmentSource;
  context: Ctx;
}

/** What a contact view / MCP sees about an active enrollment. Client-safe. */
export interface LeadSequenceSummary {
  enrollmentId: string;
  sequenceId: string;
  sequenceName: string;
  status: EnrollmentStatus;
  /** Human label of the cursor node, e.g. "Email 2" / "Wait 3d" / "Branch". */
  currentStepLabel: string;
  emailsSent: number;
  emailsTotal: number;
  nextSendAt: string | null;
  enteredAt: string;
}

/**
 * The signals every app must load per contact. Apps extend with whatever
 * their conditions read (deck views, practice minutes, stages…).
 */
export interface BaseSignals {
  suppressed: boolean;
  enteredAt: string;
  /** The most recent email this sequence sent the contact. */
  lastEmail: { sentAt: string; openedAt: string | null } | null;
  /** The contact's IANA zone when known, for `sendInLeadTz`. */
  leadTz?: string | null;
}

export const DEFAULT_SEND_WINDOW: SendWindow = {
  weekdaysOnly: true,
  startHour: 9,
  endHour: 17,
  tz: "UTC",
};

export const DEFAULT_CORE_SETTINGS: CoreSettings = {
  sendWindow: DEFAULT_SEND_WINDOW,
  sendInLeadTz: true,
  threadEmails: true,
  reenrollAfterDays: null,
};

export const DEFAULT_WAIT: Pick<WaitStep, "days" | "hours"> = { days: 2, hours: 0 };
