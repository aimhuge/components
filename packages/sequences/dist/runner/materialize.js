import { nextSendSlot } from "../send-window.js";
import { PENDING_GRACE_MS, RETRY_AFTER_MS, } from "./effects.js";
/**
 * `action.sendAt` is the sequence's OWN window. When `sendInLeadTz` is on and
 * the contact's zone is known, recompute the slot in THEIR zone, using the same
 * `now`. An unrecognised zone falls back to UTC inside `nextSendSlot`.
 */
function effectiveSendAt(sequence, signals, action, now) {
    if (!sequence.settings.sendInLeadTz || !signals.leadTz)
        return action.sendAt;
    return nextSendSlot(now, { ...sequence.settings.sendWindow, tz: signals.leadTz });
}
export async function materialize(effects, ctx, action, counters, now) {
    const { enrollment, sequence } = ctx;
    const step = sequence.graph.nodes[action.stepId];
    const retryAt = new Date(now.getTime() + RETRY_AFTER_MS).toISOString();
    const sendAt = effectiveSendAt(sequence, ctx.signals, action, now);
    if (!step || step.kind !== "email") {
        await effects.updateEnrollment(enrollment.id, {
            status: "failed",
            exit_reason: "graph_invalid",
            error: `Missing step ${action.stepId}`,
            exited_at: now.toISOString(),
        });
        counters.failed++;
        return;
    }
    const gate = effects.canSend ? await effects.canSend(sequence) : { ok: true };
    if (!gate.ok) {
        if (gate.fatal) {
            await effects.updateEnrollment(enrollment.id, {
                status: "failed",
                exit_reason: "send_failed",
                error: gate.error,
                exited_at: now.toISOString(),
            });
            await effects.logEvent({
                orgId: enrollment.orgId,
                leadEmail: enrollment.leadEmail,
                kind: "sequence_exited",
                payload: { sequenceId: sequence.id, sequenceName: sequence.name, reason: "send_failed" },
            });
            counters.failed++;
        }
        else {
            await effects.updateEnrollment(enrollment.id, { next_run_at: retryAt });
            counters.held++;
        }
        return;
    }
    const history = await effects.sentHistory(enrollment.id);
    const rendered = await effects.render({
        enrollment,
        sequence,
        step,
        emailsSentSoFar: history.count,
        priorSubjects: history.subjects,
    });
    if (!rendered.ok) {
        await effects.updateEnrollment(enrollment.id, {
            attempts: enrollment.attempts + 1,
            error: rendered.error,
            next_run_at: retryAt,
        });
        counters.failed++;
        return;
    }
    const scheduledId = await effects.queueEmail({
        enrollment,
        sequence,
        stepId: action.stepId,
        subject: rendered.subject,
        body: rendered.body,
        sendAt,
    });
    if (!scheduledId) {
        await effects.updateEnrollment(enrollment.id, {
            attempts: enrollment.attempts + 1,
            error: "Could not queue the email",
            next_run_at: retryAt,
        });
        counters.failed++;
        return;
    }
    await effects.updateEnrollment(enrollment.id, {
        pending_scheduled_id: scheduledId,
        next_run_at: new Date(sendAt.getTime() + PENDING_GRACE_MS).toISOString(),
        attempts: 0,
        error: null,
    });
    counters.materialized++;
}
