/**
 * The one action that talks to a person: rendering a due Email step and putting
 * it in the outbox.
 *
 * Each precondition backs off differently: a fatal send gate (no sending
 * account) ends the enrollment, a cap or a bad render is a one-hour retry, a
 * rejected queue insert means a row is already queued and the next tick should
 * observe it rather than try again.
 */
import type { PlanAction } from "../plan.js";
import type { BaseSignals } from "../types.js";
import { type AnyEnrollment, type AnySequence, type RunnerEffects, type TickCounters } from "./effects.js";
export declare function materialize<Seq extends AnySequence, Enr extends AnyEnrollment, R extends string>(effects: RunnerEffects<Seq, Enr, R>, ctx: {
    enrollment: Enr;
    sequence: Seq;
    signals: BaseSignals;
}, action: Extract<PlanAction, {
    type: "materialize";
}>, counters: TickCounters, now: Date): Promise<void>;
