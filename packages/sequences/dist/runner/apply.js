/**
 * Applying the plan: the loop that walks ONE enrollment as far as it can go
 * this tick, turning each `planNextStep` decision into writes.
 *
 * `planNextStep` is pure and answers one question at a time; this file is the
 * other half — it owns the in-memory enrollment state between decisions (so a
 * branch can be taken and the email it leads to materialized in the SAME tick,
 * rather than one node per 15 minutes) and it owns the side effects.
 *
 * Side effects go through the injected `RunnerEffects` (effects.ts): this is
 * the file where a mistake sends a duplicate email, so it has to be testable
 * without a database.
 *
 * The loop is bounded by node count + 2. A cycle is impossible (validate.ts
 * forbids one) but a bound that doesn't depend on the data is cheaper than
 * trusting that.
 */
import { describeCondition } from "../conditions.js";
import { planNextStep } from "../plan.js";
import { materialize } from "./materialize.js";
/**
 * Walk one enrollment. Mutates `counters`; never throws for a data problem
 * (the enrollment ends `failed` instead), only for an effects-layer error the
 * caller is expected to catch per enrollment.
 */
export async function advanceEnrollment(effects, config, ctx, counters, now) {
    const { sequence } = ctx;
    // Local, mutable copies: the loop's whole point is that a decision made here
    // is visible to the NEXT planNextStep call without a round trip.
    const enrollment = { ...ctx.enrollment };
    const signals = { ...ctx.signals };
    let pending = ctx.pending;
    const seqRef = { sequenceId: sequence.id, sequenceName: sequence.name };
    const nowIso = now.toISOString();
    const limit = Object.keys(sequence.graph.nodes).length + 2;
    for (let i = 0; i < limit; i++) {
        const action = planNextStep({
            enrollment: {
                currentStepId: enrollment.currentStepId,
                pendingScheduledId: enrollment.pendingScheduledId,
                attempts: enrollment.attempts,
                enteredAt: enrollment.enteredAt,
                nextRunAt: enrollment.nextRunAt,
            },
            sequence: { status: sequence.status, graph: sequence.graph, settings: sequence.settings },
            pending,
            signals,
            env: ctx.env,
        }, now, config);
        switch (action.type) {
            case "exit": {
                if (enrollment.pendingScheduledId)
                    await effects.cancelPending(enrollment.pendingScheduledId);
                await effects.updateEnrollment(enrollment.id, {
                    status: "exited",
                    exit_reason: action.reason,
                    exited_at: nowIso,
                    pending_scheduled_id: null,
                });
                await effects.logEvent({
                    orgId: enrollment.orgId,
                    leadEmail: enrollment.leadEmail,
                    kind: "sequence_exited",
                    payload: { ...seqRef, reason: action.reason },
                });
                effects.notify?.({
                    orgId: enrollment.orgId,
                    leadEmail: enrollment.leadEmail,
                    sequenceName: seqRef.sequenceName,
                    event: "exited",
                    reason: action.reason,
                });
                counters.exited++;
                return;
            }
            case "hold": {
                await effects.updateEnrollment(enrollment.id, { next_run_at: action.until.toISOString() });
                counters.held++;
                return;
            }
            case "complete": {
                await finishCompleted(effects, enrollment, seqRef, nowIso, counters);
                return;
            }
            case "fail": {
                if (enrollment.pendingScheduledId)
                    await effects.cancelPending(enrollment.pendingScheduledId);
                await effects.updateEnrollment(enrollment.id, {
                    status: "failed",
                    exit_reason: action.reason,
                    error: action.error,
                    exited_at: nowIso,
                    pending_scheduled_id: null,
                });
                await effects.logEvent({
                    orgId: enrollment.orgId,
                    leadEmail: enrollment.leadEmail,
                    kind: "sequence_exited",
                    payload: { ...seqRef, reason: action.reason },
                });
                counters.failed++;
                return;
            }
            case "advance": {
                const patch = {
                    current_step_id: action.toStepId,
                    next_run_at: action.at.toISOString(),
                    pending_scheduled_id: null,
                    attempts: 0,
                };
                if (action.emailSentAt)
                    patch.last_email_sent_at = action.emailSentAt.toISOString();
                await effects.updateEnrollment(enrollment.id, patch);
                enrollment.currentStepId = action.toStepId;
                enrollment.nextRunAt = action.at.toISOString();
                enrollment.pendingScheduledId = null;
                enrollment.attempts = 0;
                pending = null;
                if (action.emailSentAt) {
                    const sentAt = action.emailSentAt.toISOString();
                    enrollment.lastEmailSentAt = sentAt;
                    // A just-sent email can't have been opened yet; only move the anchor
                    // forward, never clobber a newer known open.
                    if (!signals.lastEmail || Date.parse(signals.lastEmail.sentAt) < action.emailSentAt.getTime()) {
                        signals.lastEmail = { sentAt, openedAt: null };
                    }
                }
                counters.advanced++;
                if (action.at.getTime() > now.getTime())
                    return;
                continue;
            }
            case "branch": {
                const step = sequence.graph.nodes[action.stepId];
                await effects.logEvent({
                    orgId: enrollment.orgId,
                    leadEmail: enrollment.leadEmail,
                    kind: "sequence_branch",
                    payload: {
                        ...seqRef,
                        stepId: action.stepId,
                        label: step && step.kind === "branch" ? describeCondition(config.conditions, step.condition) : "Branch",
                        result: action.result,
                    },
                });
                counters.branched++;
                if (!action.toStepId) {
                    await finishCompleted(effects, enrollment, seqRef, nowIso, counters);
                    return;
                }
                await effects.updateEnrollment(enrollment.id, {
                    current_step_id: action.toStepId,
                    next_run_at: nowIso,
                    attempts: 0,
                });
                enrollment.currentStepId = action.toStepId;
                enrollment.nextRunAt = nowIso;
                enrollment.attempts = 0;
                continue;
            }
            case "task": {
                const step = sequence.graph.nodes[action.stepId];
                const title = (step && step.kind === "task" ? step.title : "")?.trim() || "Task";
                const note = (step && step.kind === "task" ? step.note : null)?.trim() || null;
                await effects.logEvent({
                    orgId: enrollment.orgId,
                    leadEmail: enrollment.leadEmail,
                    kind: "sequence_task",
                    payload: { ...seqRef, stepId: action.stepId, title, note, leadEmail: enrollment.leadEmail },
                });
                effects.notifyTask?.({
                    orgId: enrollment.orgId,
                    leadEmail: enrollment.leadEmail,
                    sequenceName: seqRef.sequenceName,
                    title,
                    note,
                });
                counters.tasked++;
                if (!action.toStepId) {
                    await finishCompleted(effects, enrollment, seqRef, nowIso, counters);
                    return;
                }
                // Due immediately: a task costs the enrollment no time, so the very
                // next planNextStep sees the following node as already due and (if it's
                // a Wait) anchors the wait on now rather than on some stale timestamp.
                await effects.updateEnrollment(enrollment.id, {
                    current_step_id: action.toStepId,
                    next_run_at: nowIso,
                    attempts: 0,
                });
                enrollment.currentStepId = action.toStepId;
                enrollment.nextRunAt = nowIso;
                enrollment.attempts = 0;
                continue;
            }
            case "materialize": {
                // signals in scope, so materialize() can recompute the send slot in
                // the lead's own timezone when settings.sendInLeadTz is on.
                await materialize(effects, { enrollment, sequence, signals }, action, counters, now);
                return;
            }
        }
    }
}
async function finishCompleted(effects, enrollment, seqRef, nowIso, counters) {
    await effects.updateEnrollment(enrollment.id, {
        status: "completed",
        exited_at: nowIso,
        pending_scheduled_id: null,
    });
    await effects.logEvent({
        orgId: enrollment.orgId,
        leadEmail: enrollment.leadEmail,
        kind: "sequence_completed",
        payload: seqRef,
    });
    effects.notify?.({
        orgId: enrollment.orgId,
        leadEmail: enrollment.leadEmail,
        sequenceName: seqRef.sequenceName,
        event: "completed",
    });
    counters.completed++;
}
