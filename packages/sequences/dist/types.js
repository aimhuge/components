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
export const DEFAULT_SEND_WINDOW = {
    weekdaysOnly: true,
    startHour: 9,
    endHour: 17,
    tz: "UTC",
};
export const DEFAULT_CORE_SETTINGS = {
    sendWindow: DEFAULT_SEND_WINDOW,
    sendInLeadTz: true,
    threadEmails: true,
    reenrollAfterDays: null,
};
export const DEFAULT_WAIT = { days: 2, hours: 0 };
