import { type SequenceNodeStats } from "../node-stats.js";
import type { BaseCondition, EnrollmentSource, FollowUpSequence, SequenceEnrollment, SequenceGraph, SequenceSettings, SequenceStatus } from "../types.js";
import type { RunnerEffects, SequenceEventKind, SequenceEventPayload } from "../runner/effects.js";
import type { TickSource } from "../runner/tick.js";
type Row = Record<string, any>;
export type QueryFn = (text: string, params?: unknown[]) => Promise<{
    rows: Row[];
    rowCount?: number | null;
}>;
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
export type EnrollResult = {
    ok: true;
    enrollmentId: string;
} | {
    ok: false;
    code: "suppressed" | "already_enrolled" | "not_active" | "not_found" | "invalid_email";
    message: string;
};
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
export type SendOutcome = {
    ok: true;
    providerId?: string | null;
} | {
    ok: false;
    error: string;
    retry?: boolean;
};
export declare function createSqlSequenceStore<C extends BaseCondition, X extends object, T = unknown>(opts: SqlStoreOptions<X, T>): {
    source: Omit<TickSource<SqlSequence<C, X, T>, SqlEnrollment, never, never>, "loadSignals" | "loadEnv">;
    effects: Omit<RunnerEffects<SqlSequence<C, X, T>, SqlEnrollment, string>, "render" | "canSend" | "notify" | "notifyTask">;
    rowToSequence: (r: Row) => SqlSequence<C, X, T>;
    rowToEnrollment: (r: Row) => SqlEnrollment;
    listSequences: (orgId: string) => Promise<SequenceSummary[]>;
    listActiveSequences: (orgId: string) => Promise<SqlSequence<C, X, T>[]>;
    getSequence: (orgId: string, id: string) => Promise<SqlSequence<C, X, T> | null>;
    createSequence: (args: {
        orgId: string;
        name: string;
        graph?: SequenceGraph<C>;
        settings?: SequenceSettings<X>;
        trigger?: T | null;
        fromEmail?: string | null;
        createdBy?: string | null;
    }) => Promise<SqlSequence<C, X, T>>;
    updateSequence: (orgId: string, id: string, patch: Partial<{
        name: string;
        graph: SequenceGraph<C>;
        settings: SequenceSettings<X>;
        trigger: T | null;
        status: SequenceStatus;
        fromEmail: string | null;
    }>) => Promise<SqlSequence<C, X, T> | null>;
    enroll: (args: {
        orgId: string;
        sequenceId: string;
        email: string;
        source?: EnrollmentSource;
        enrolledBy?: string | null;
        context?: Record<string, unknown>;
    }) => Promise<EnrollResult>;
    unenroll: (orgId: string, enrollmentId: string, reason?: string) => Promise<boolean>;
    priorEnrollments: (orgId: string, sequenceId: string, email: string) => Promise<{
        enteredAt: string;
        status: string;
    }[]>;
    listEnrollments: (orgId: string, sequenceId: string, limit?: number) => Promise<EnrollmentListRow[]>;
    suppress: (orgId: string, email: string, reason: "unsubscribe" | "manual" | "bounce", src: "link" | "one_click" | "manual" | "system") => Promise<void>;
    suppressedSet: (orgId: string, emails: string[]) => Promise<Set<string>>;
    nodeStats: (orgId: string, sequenceId: string) => Promise<SequenceNodeStats>;
    deliverDue: (send: (email: OutboxRow) => Promise<SendOutcome>, opts?: {
        now?: Date;
        limit?: number;
    }) => Promise<{
        sent: number;
        failed: number;
        skipped: number;
    }>;
    markOpened: (emailId: string) => Promise<void>;
    lastEmails: (enrollmentIds: string[]) => Promise<Map<string, {
        sentAt: string;
        openedAt: string | null;
    }>>;
    logEvent: (args: {
        orgId: string;
        leadEmail: string;
        kind: SequenceEventKind | "sequence_enrolled";
        payload: SequenceEventPayload | Record<string, unknown>;
    }) => Promise<void>;
};
export type SqlSequenceStore<C extends BaseCondition, X extends object, T> = ReturnType<typeof createSqlSequenceStore<C, X, T>>;
export {};
