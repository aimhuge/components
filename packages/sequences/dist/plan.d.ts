import { type AnyConditionRegistry } from "./conditions.js";
import type { BaseCondition, BaseSignals, ExitReason, SequenceGraph, SequenceSettings, SequenceStatus } from "./types.js";
export declare const HOLD_PAUSED_MS: number;
export declare const HOLD_PENDING_MS: number;
export declare const MAX_RENDER_ATTEMPTS = 3;
export type PendingStatus = "scheduled" | "sending" | "sent" | "failed" | "canceled";
export interface PlanEnrollment {
    currentStepId: string | null;
    pendingScheduledId: string | null;
    attempts: number;
    enteredAt: string;
    nextRunAt: string;
}
export interface PlanInput<C extends BaseCondition = BaseCondition, Sig extends BaseSignals = BaseSignals, X extends object = {}, Env = unknown> {
    enrollment: PlanEnrollment;
    sequence: {
        status: SequenceStatus;
        graph: SequenceGraph<C>;
        settings: SequenceSettings<X>;
    };
    /** The outbox row behind pendingScheduledId, or null when there is none. */
    pending: {
        status: PendingStatus;
        sendAt: string;
    } | null;
    signals: Sig;
    /** Per-tick app context (e.g. "replies detectable for this org"), handed to `exitRule`. */
    env?: Env;
    rng?: () => number;
}
export interface ExitRuleArgs<Sig, X extends object, Env> {
    signals: Sig;
    settings: SequenceSettings<X>;
    enrollment: PlanEnrollment;
    env: Env;
}
export interface PlanConfig<Sig extends BaseSignals = BaseSignals, X extends object = {}, Env = unknown, R extends string = string> {
    conditions: AnyConditionRegistry;
    /** App exit rules; return a reason to exit, or null to carry on. */
    exitRule?: (args: ExitRuleArgs<Sig, X, Env>) => R | null;
}
export type PlanAction<R extends string = string> = {
    type: "exit";
    reason: ExitReason<R>;
} | {
    type: "hold";
    until: Date;
}
/** Render the email step and queue it due at `sendAt`. */
 | {
    type: "materialize";
    stepId: string;
    sendAt: Date;
}
/** Move the cursor to `toStepId`, due at `at` (waits already folded in). */
 | {
    type: "advance";
    toStepId: string;
    at: Date;
    emailSentAt: Date | null;
}
/** A branch was evaluated; cursor moves to `toStepId` (null = path ends). */
 | {
    type: "branch";
    stepId: string;
    result: boolean;
    toStepId: string | null;
}
/** A task step came due: tell the team, then move straight on. Never blocks. */
 | {
    type: "task";
    stepId: string;
    toStepId: string | null;
} | {
    type: "complete";
} | {
    type: "fail";
    reason: ExitReason<R>;
    error: string;
};
export declare function planNextStep<C extends BaseCondition, Sig extends BaseSignals, X extends object, Env, R extends string>(input: PlanInput<C, Sig, X, Env>, now: Date, config: PlanConfig<Sig, X, Env, R>): PlanAction<R>;
