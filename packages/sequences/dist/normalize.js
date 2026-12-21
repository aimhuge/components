import { DEFAULT_CORE_SETTINGS, DEFAULT_SEND_WINDOW } from "./types.js";
export function clampInt(v, min, max, dflt) {
    if (typeof v !== "number" || !Number.isFinite(v))
        return dflt;
    return Math.min(max, Math.max(min, Math.round(v)));
}
export function normalizeSendWindow(raw) {
    const w = (raw && typeof raw === "object" ? raw : {});
    return {
        weekdaysOnly: typeof w.weekdaysOnly === "boolean" ? w.weekdaysOnly : DEFAULT_SEND_WINDOW.weekdaysOnly,
        startHour: clampInt(w.startHour, 0, 23, DEFAULT_SEND_WINDOW.startHour),
        endHour: clampInt(w.endHour, 1, 24, DEFAULT_SEND_WINDOW.endHour),
        tz: typeof w.tz === "string" && w.tz ? w.tz : DEFAULT_SEND_WINDOW.tz,
    };
}
export function normalizeCoreSettings(raw, defaults = DEFAULT_CORE_SETTINGS) {
    const r = (raw && typeof raw === "object" ? raw : {});
    return {
        sendWindow: normalizeSendWindow(r.sendWindow),
        sendInLeadTz: typeof r.sendInLeadTz === "boolean" ? r.sendInLeadTz : defaults.sendInLeadTz,
        threadEmails: typeof r.threadEmails === "boolean" ? r.threadEmails : defaults.threadEmails,
        reenrollAfterDays: typeof r.reenrollAfterDays === "number" && Number.isFinite(r.reenrollAfterDays) && r.reenrollAfterDays >= 1
            ? Math.round(r.reenrollAfterDays)
            : defaults.reenrollAfterDays,
    };
}
/** Core settings plus the app's own fields, each hydrated by `extend` from the same raw blob. */
export function normalizeSettings(raw, extend, defaults) {
    const r = (raw && typeof raw === "object" ? raw : {});
    return { ...normalizeCoreSettings(r, defaults), ...extend(r) };
}
/** Hydrate a stored graph blob. Unknown shapes become an empty graph rather
 *  than throwing; validate.ts reports anything structurally wrong. */
export function normalizeGraph(raw) {
    const r = (raw && typeof raw === "object" ? raw : {});
    const nodes = {};
    const src = r.nodes && typeof r.nodes === "object" ? r.nodes : {};
    for (const [id, step] of Object.entries(src)) {
        if (step && typeof step === "object" && step.kind) {
            nodes[id] = { ...step, id };
        }
    }
    return { root: typeof r.root === "string" ? r.root : null, nodes };
}
