/**
 * The runner's contract with the outside world: the counters a tick reports
 * and the `RunnerEffects` interface every write goes through.
 *
 * The apply loop (apply.ts) is where a mistake sends a duplicate email, so it
 * never touches a database: the app implements these effects (deckcp over its
 * Gmail outbox, the package's own SQL store for new apps) and tests pass a
 * recorder.
 */
import type { BaseCondition, EmailStep, ExitReason, FollowUpSequence, SequenceEnrollment } from "../types.js";
/** How long to sit out after a render failure or a send-cap hit. */
export declare const RETRY_AFTER_MS: number;
/** Grace after a queued email's send_at before we look at the outbox again. */
export declare const PENDING_GRACE_MS: number;
export interface TickCounters {
    /** Enrollments claimed and walked. */
    processed: number;
    materialized: number;
    advanced: number;
    branched: number;
    /** Task steps walked past — logged + notified, never blocking. */
    tasked: number;
    exited: number;
    completed: number;
    /** Ended `failed`, hit a render error, or threw. */
    failed: number;
    /** Rescheduled without moving — paused, waiting on a send, or capped. */
    held: number;
    /** Lost the claim to a concurrent tick, or had no sequence/signals. */
    skipped: number;
}
export declare function emptyCounters(): TickCounters;
export type AnySequence = FollowUpSequence<BaseCondition, any, any>;
export type AnyEnrollment = SequenceEnrollment<string, object>;
export interface RenderRequest<Seq extends AnySequence = AnySequence, Enr extends AnyEnrollment = AnyEnrollment> {
    enrollment: Enr;
    sequence: Seq;
    step: EmailStep;
    emailsSentSoFar: number;
    priorSubjects: string[];
}
export type RenderOutcome = {
    ok: true;
    subject: string;
    body: string;
} | {
    ok: false;
    error: string;
};
export interface QueueEmailRequest<Seq extends AnySequence = AnySequence, Enr extends AnyEnrollment = AnyEnrollment> {
    enrollment: Enr;
    sequence: Seq;
    stepId: string;
    subject: string;
    body: string;
    sendAt: Date;
}
/** Whether this sequence may send right now. `fatal` ends the enrollment; otherwise it retries in an hour. */
export type SendGate = {
    ok: true;
} | {
    ok: false;
    fatal: boolean;
    error: string;
};
export type SequenceEventKind = "sequence_branch" | "sequence_exited" | "sequence_completed" | "sequence_task";
export interface SequenceEventPayload<R extends string = string> {
    sequenceId: string;
    sequenceName: string;
    stepId?: string;
    label?: string;
    result?: boolean;
    reason?: ExitReason<R>;
    title?: string;
    note?: string | null;
    leadEmail?: string;
}
export interface RunnerEffects<Seq extends AnySequence = AnySequence, Enr extends AnyEnrollment = AnyEnrollment, R extends string = string> {
    /** Patch the enrollment row (snake_case columns). */
    updateEnrollment(id: string, patch: Record<string, unknown>): Promise<void>;
    /** Cancel a still-'scheduled' outbox row. */
    cancelPending(scheduledId: string): Promise<void>;
    /** Put the rendered email in the outbox; returns its id, or null on failure
     *  (usually a pending-per-enrollment unique index — never send twice). */
    queueEmail(req: QueueEmailRequest<Seq, Enr>): Promise<string | null>;
    render(req: RenderRequest<Seq, Enr>): Promise<RenderOutcome>;
    /** Sending account present, daily cap not hit… Omit to always allow. */
    canSend?(sequence: Seq): Promise<SendGate>;
    /** What this enrollment has already sent, oldest subject first. */
    sentHistory(enrollmentId: string): Promise<{
        count: number;
        subjects: string[];
    }>;
    logEvent(args: {
        orgId: string;
        leadEmail: string;
        kind: SequenceEventKind;
        payload: SequenceEventPayload<R>;
    }): Promise<void>;
    /** Fire-and-forget lifecycle nudge beside a `logEvent` for the same transition. */
    notify?(args: {
        orgId: string;
        leadEmail: string;
        sequenceName: string;
        event: "completed" | "exited";
        reason?: ExitReason<R> | null;
    }): void;
    /** Fire-and-forget "a task came due" for the team. */
    notifyTask?(args: {
        orgId: string;
        leadEmail: string;
        sequenceName: string;
        title: string;
        note: string | null;
    }): void;
}
