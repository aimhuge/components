import { advanceEnrollment } from "./apply.js";
import { emptyCounters } from "./effects.js";
/** Enrollments per tick. */
export const MAX_PER_TICK = 100;
/** How long a claim holds the row before it becomes due again (crash recovery). */
export const CLAIM_MS = 10 * 60 * 1000;
export async function runSequencesTick(source, effects, config, now = new Date(), opts = {}) {
    const counters = emptyCounters();
    const due = await source.loadDue(now, opts.limit ?? MAX_PER_TICK);
    if (due.length === 0)
        return counters;
    const sequences = await source.loadSequences([...new Set(due.map((e) => e.sequenceId))]);
    const pendings = await source.loadPendings(due.map((e) => e.pendingScheduledId).filter((v) => !!v));
    const signals = await source.loadSignals(due, sequences);
    const envByOrg = new Map();
    if (source.loadEnv) {
        for (const orgId of new Set(due.map((e) => e.orgId)))
            envByOrg.set(orgId, await source.loadEnv(orgId));
    }
    const log = opts.log ?? ((msg, err) => console.error(msg, err));
    for (const enrollment of due) {
        const sequence = sequences.get(enrollment.sequenceId);
        if (!sequence) {
            counters.skipped++;
            continue;
        }
        if (!(await source.claim(enrollment, new Date(now.getTime() + (opts.claimMs ?? CLAIM_MS))))) {
            counters.skipped++;
            continue;
        }
        counters.processed++;
        const sig = signals.get(enrollment.id);
        if (!sig) {
            counters.skipped++;
            continue;
        }
        try {
            await advanceEnrollment(effects, config, {
                enrollment,
                sequence,
                pending: enrollment.pendingScheduledId ? (pendings.get(enrollment.pendingScheduledId) ?? null) : null,
                signals: sig,
                env: envByOrg.get(enrollment.orgId),
            }, counters, now);
        }
        catch (e) {
            counters.failed++;
            log(`[sequences] enrollment ${enrollment.id} failed`, e);
        }
    }
    return counters;
}
