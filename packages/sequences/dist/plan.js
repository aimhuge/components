/**
 * The enrollment state machine — ONE decision per call, zero IO.
 *
 * The runner loads an enrollment with its sequence, the outbox row it's
 * waiting on (if any) and the contact's signals, then calls planNextStep in a
 * loop (bounded by node count), applying each action, until it gets a
 * terminal or waiting action (exit / hold / materialize / complete / fail).
 *
 * Cursor semantics: `currentStepId` is the node to process when `nextRunAt`
 * arrives; null means "not started — begin at the root". Waits are folded into
 * the timestamp (`advance` carries the absolute time the next node becomes
 * due), so the cron only ever wakes at an email, a branch or a task.
 *
 * Exit rules: the engine owns `sequence_archived` and `suppressed`; the app
 * adds its own (stage reached, replied, booked) through `exitRule`, which runs
 * right after them, every tick, before anything else.
 */
import { consumeWaits } from "./graph.js";
import { evaluateCondition } from "./conditions.js";
import { nextSendSlot } from "./send-window.js";
export const HOLD_PAUSED_MS = 60 * 60 * 1000;
export const HOLD_PENDING_MS = 15 * 60 * 1000;
export const MAX_RENDER_ATTEMPTS = 3;
export function planNextStep(input, now, config) {
    const { enrollment, sequence, pending, signals } = input;
    const { graph, settings } = sequence;
    // ── Exit rules: checked before anything else, every tick ──
    if (sequence.status === "archived")
        return { type: "exit", reason: "sequence_archived" };
    if (signals.suppressed)
        return { type: "exit", reason: "suppressed" };
    const appExit = config.exitRule?.({ signals, settings, enrollment, env: input.env });
    if (appExit)
        return { type: "exit", reason: appExit };
    if (sequence.status === "paused")
        return { type: "hold", until: new Date(now.getTime() + HOLD_PAUSED_MS) };
    // ── An email is in flight: wait for the outbox to resolve it ──
    if (enrollment.pendingScheduledId) {
        if (!pending)
            return { type: "fail", reason: "send_failed", error: "Outbox row missing" };
        switch (pending.status) {
            case "scheduled":
            case "sending":
                return { type: "hold", until: new Date(now.getTime() + HOLD_PENDING_MS) };
            case "failed":
                return { type: "fail", reason: "send_failed", error: "Email delivery failed" };
            case "canceled":
                // A cancel that didn't come through unenroll (e.g. the sender's
                // suppression re-check) still means "this contact is off the sequence".
                return { type: "exit", reason: "manual" };
            case "sent": {
                const email = enrollment.currentStepId ? graph.nodes[enrollment.currentStepId] : null;
                if (!email || email.kind !== "email") {
                    return { type: "fail", reason: "graph_invalid", error: "Sent step no longer in graph" };
                }
                const sentAt = new Date(pending.sendAt);
                const { ms, next } = consumeWaits(graph, email.next);
                if (!next)
                    return { type: "complete" };
                if (!graph.nodes[next])
                    return { type: "fail", reason: "graph_invalid", error: `Missing step ${next}` };
                return { type: "advance", toStepId: next, at: new Date(sentAt.getTime() + ms), emailSentAt: sentAt };
            }
        }
    }
    // ── Nothing in flight: process the cursor ──
    const cursorId = enrollment.currentStepId ?? graph.root;
    if (!cursorId)
        return { type: "complete" };
    const step = graph.nodes[cursorId];
    if (!step)
        return { type: "fail", reason: "graph_invalid", error: `Missing step ${cursorId}` };
    const due = new Date(enrollment.nextRunAt);
    if (due.getTime() > now.getTime())
        return { type: "hold", until: due };
    switch (step.kind) {
        case "wait": {
            // Anchor at the moment this wait became the cursor (nextRunAt), not at
            // `now`, so cron lag never stretches a 2-day wait into 2d15m.
            const { ms, next } = consumeWaits(graph, cursorId);
            if (!next)
                return { type: "complete" };
            if (!graph.nodes[next])
                return { type: "fail", reason: "graph_invalid", error: `Missing step ${next}` };
            return { type: "advance", toStepId: next, at: new Date(due.getTime() + ms), emailSentAt: null };
        }
        case "branch": {
            const result = evaluateCondition(config.conditions, step.condition, signals, input.rng);
            const toStepId = result ? step.yes : step.no;
            if (toStepId && !graph.nodes[toStepId]) {
                return { type: "fail", reason: "graph_invalid", error: `Missing step ${toStepId}` };
            }
            return { type: "branch", stepId: cursorId, result, toStepId };
        }
        case "task": {
            const toStepId = step.next;
            if (toStepId && !graph.nodes[toStepId]) {
                return { type: "fail", reason: "graph_invalid", error: `Missing step ${toStepId}` };
            }
            return { type: "task", stepId: cursorId, toStepId };
        }
        case "email": {
            if (enrollment.attempts >= MAX_RENDER_ATTEMPTS) {
                return { type: "fail", reason: "render_failed", error: "Could not render this email" };
            }
            return { type: "materialize", stepId: cursorId, sendAt: nextSendSlot(now, settings.sendWindow) };
        }
    }
}
