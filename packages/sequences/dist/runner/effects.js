/** How long to sit out after a render failure or a send-cap hit. */
export const RETRY_AFTER_MS = 60 * 60 * 1000;
/** Grace after a queued email's send_at before we look at the outbox again. */
export const PENDING_GRACE_MS = 15 * 60 * 1000;
export function emptyCounters() {
    return { processed: 0, materialized: 0, advanced: 0, branched: 0, tasked: 0, exited: 0, completed: 0, failed: 0, held: 0, skipped: 0 };
}
