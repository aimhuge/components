/**
 * Per-node stats for the canvas — "12 sent · 2 failed" on an Email card,
 * "8 yes · 4 no" on a Branch, "31 enrolled · 6 active · 19 done" on Start.
 * Pure aggregation; the app fetches the three row sets however its tables
 * are laid out.
 *
 * Counts are keyed by the step id current at send/branch time — a deleted
 * node's numbers simply have nowhere to render. Branch counts are all-time
 * across every enrollment, not windowed. `exitedByReason` folds `exited` and
 * `failed` together (both carry an exit_reason).
 */

export interface SequenceNodeStats {
  enrolled: number;
  active: number;
  completed: number;
  exitedByReason: Record<string, number>;
  perEmailStep: Record<string, { sent: number; failed: number }>;
  perBranchStep: Record<string, { yes: number; no: number }>;
}

export interface EnrollmentCountRow {
  status: string;
  exit_reason: string | null;
}

export interface OutboxCountRow {
  step_id: string | null;
  status: string;
}

export interface BranchEventRow {
  payload: { stepId?: string; result?: boolean } | null;
}

export function aggregateNodeStats(
  enrollments: EnrollmentCountRow[],
  outbox: OutboxCountRow[],
  branchEvents: BranchEventRow[],
): SequenceNodeStats {
  const stats: SequenceNodeStats = {
    enrolled: enrollments.length,
    active: 0,
    completed: 0,
    exitedByReason: {},
    perEmailStep: {},
    perBranchStep: {},
  };
  for (const e of enrollments) {
    if (e.status === "active") stats.active++;
    else if (e.status === "completed") stats.completed++;
    if (e.status !== "active" && e.exit_reason) {
      stats.exitedByReason[e.exit_reason] = (stats.exitedByReason[e.exit_reason] ?? 0) + 1;
    }
  }
  for (const row of outbox) {
    if (!row.step_id) continue;
    if (row.status !== "sent" && row.status !== "failed") continue;
    const bucket = stats.perEmailStep[row.step_id] ?? (stats.perEmailStep[row.step_id] = { sent: 0, failed: 0 });
    if (row.status === "sent") bucket.sent++;
    else bucket.failed++;
  }
  for (const ev of branchEvents) {
    const stepId = ev.payload?.stepId;
    if (!stepId) continue;
    const bucket = stats.perBranchStep[stepId] ?? (stats.perBranchStep[stepId] = { yes: 0, no: 0 });
    if (ev.payload?.result) bucket.yes++;
    else bucket.no++;
  }
  return stats;
}
