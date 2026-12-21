/**
 * Hydrators for stored jsonb. Every normalizer accepts arbitrary junk and
 * returns something the engine can walk: old rows and hand-edited jsonb never
 * crash the runner. Apps hydrate their own settings fields with an `extend`
 * callback on top of the core ones.
 */
import type { BaseCondition, CoreSettings, SendWindow, SequenceGraph, SequenceSettings, SequenceStep } from "./types.js";
import { DEFAULT_CORE_SETTINGS, DEFAULT_SEND_WINDOW } from "./types.js";

export function clampInt(v: unknown, min: number, max: number, dflt: number): number {
  if (typeof v !== "number" || !Number.isFinite(v)) return dflt;
  return Math.min(max, Math.max(min, Math.round(v)));
}

export function normalizeSendWindow(raw: unknown): SendWindow {
  const w = (raw && typeof raw === "object" ? raw : {}) as Partial<SendWindow>;
  return {
    weekdaysOnly: typeof w.weekdaysOnly === "boolean" ? w.weekdaysOnly : DEFAULT_SEND_WINDOW.weekdaysOnly,
    startHour: clampInt(w.startHour, 0, 23, DEFAULT_SEND_WINDOW.startHour),
    endHour: clampInt(w.endHour, 1, 24, DEFAULT_SEND_WINDOW.endHour),
    tz: typeof w.tz === "string" && w.tz ? w.tz : DEFAULT_SEND_WINDOW.tz,
  };
}

export function normalizeCoreSettings(raw: unknown, defaults: CoreSettings = DEFAULT_CORE_SETTINGS): CoreSettings {
  const r = (raw && typeof raw === "object" ? raw : {}) as Partial<CoreSettings>;
  return {
    sendWindow: normalizeSendWindow(r.sendWindow),
    sendInLeadTz: typeof r.sendInLeadTz === "boolean" ? r.sendInLeadTz : defaults.sendInLeadTz,
    threadEmails: typeof r.threadEmails === "boolean" ? r.threadEmails : defaults.threadEmails,
    reenrollAfterDays:
      typeof r.reenrollAfterDays === "number" && Number.isFinite(r.reenrollAfterDays) && r.reenrollAfterDays >= 1
        ? Math.round(r.reenrollAfterDays)
        : defaults.reenrollAfterDays,
  };
}

/** Core settings plus the app's own fields, each hydrated by `extend` from the same raw blob. */
export function normalizeSettings<X extends object>(
  raw: unknown,
  extend: (raw: Record<string, unknown>) => X,
  defaults?: CoreSettings,
): SequenceSettings<X> {
  const r = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  return { ...normalizeCoreSettings(r, defaults), ...extend(r) };
}

/** Hydrate a stored graph blob. Unknown shapes become an empty graph rather
 *  than throwing; validate.ts reports anything structurally wrong. */
export function normalizeGraph<C extends BaseCondition = BaseCondition>(raw: unknown): SequenceGraph<C> {
  const r = (raw && typeof raw === "object" ? raw : {}) as Partial<SequenceGraph<C>>;
  const nodes: Record<string, SequenceStep<C>> = {};
  const src = r.nodes && typeof r.nodes === "object" ? r.nodes : {};
  for (const [id, step] of Object.entries(src)) {
    if (step && typeof step === "object" && (step as SequenceStep<C>).kind) {
      nodes[id] = { ...(step as SequenceStep<C>), id };
    }
  }
  return { root: typeof r.root === "string" ? r.root : null, nodes };
}
