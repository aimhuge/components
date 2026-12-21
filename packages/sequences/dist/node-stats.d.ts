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
    perEmailStep: Record<string, {
        sent: number;
        failed: number;
    }>;
    perBranchStep: Record<string, {
        yes: number;
        no: number;
    }>;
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
    payload: {
        stepId?: string;
        result?: boolean;
    } | null;
}
export declare function aggregateNodeStats(enrollments: EnrollmentCountRow[], outbox: OutboxCountRow[], branchEvents: BranchEventRow[]): SequenceNodeStats;
