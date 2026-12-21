import { type PendingStatus, type PlanConfig } from "../plan.js";
import type { BaseSignals } from "../types.js";
import type { AnyEnrollment, AnySequence, RunnerEffects, TickCounters } from "./effects.js";
export interface EnrollmentContext<Seq extends AnySequence, Enr extends AnyEnrollment, Sig extends BaseSignals, Env> {
    enrollment: Enr;
    sequence: Seq;
    pending: {
        status: PendingStatus;
        sendAt: string;
    } | null;
    signals: Sig;
    /** Per-tick app context for exit rules (e.g. reply detection enabled). */
    env?: Env;
}
/**
 * Walk one enrollment. Mutates `counters`; never throws for a data problem
 * (the enrollment ends `failed` instead), only for an effects-layer error the
 * caller is expected to catch per enrollment.
 */
export declare function advanceEnrollment<Seq extends AnySequence, Enr extends AnyEnrollment, Sig extends BaseSignals, Env, R extends string>(effects: RunnerEffects<Seq, Enr, R>, config: PlanConfig<Sig, Seq["settings"], Env, R>, ctx: EnrollmentContext<Seq, Enr, Sig, Env>, counters: TickCounters, now: Date): Promise<void>;
