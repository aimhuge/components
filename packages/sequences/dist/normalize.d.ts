/**
 * Hydrators for stored jsonb. Every normalizer accepts arbitrary junk and
 * returns something the engine can walk: old rows and hand-edited jsonb never
 * crash the runner. Apps hydrate their own settings fields with an `extend`
 * callback on top of the core ones.
 */
import type { BaseCondition, CoreSettings, SendWindow, SequenceGraph, SequenceSettings } from "./types.js";
export declare function clampInt(v: unknown, min: number, max: number, dflt: number): number;
export declare function normalizeSendWindow(raw: unknown): SendWindow;
export declare function normalizeCoreSettings(raw: unknown, defaults?: CoreSettings): CoreSettings;
/** Core settings plus the app's own fields, each hydrated by `extend` from the same raw blob. */
export declare function normalizeSettings<X extends object>(raw: unknown, extend: (raw: Record<string, unknown>) => X, defaults?: CoreSettings): SequenceSettings<X>;
/** Hydrate a stored graph blob. Unknown shapes become an empty graph rather
 *  than throwing; validate.ts reports anything structurally wrong. */
export declare function normalizeGraph<C extends BaseCondition = BaseCondition>(raw: unknown): SequenceGraph<C>;
