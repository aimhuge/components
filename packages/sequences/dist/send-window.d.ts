/**
 * Send-window arithmetic for sequences: `nextSendSlot` answers "the earliest
 * moment at or after `earliest` that falls inside the window" — inside it
 * already → unchanged; before it opens → today at the opening hour; after it
 * closes (or on a weekend when weekdaysOnly) → the next allowed day at the
 * opening hour.
 *
 * The zone arithmetic lives in zoned.ts and is re-exported here.
 */
import type { SendWindow } from "./types.js";
export { isValidTimeZone, safeTimeZone, zonedParts, zonedToUtc, type ZonedParts } from "./zoned.js";
export declare function nextSendSlot(earliest: Date, window: SendWindow): Date;
/** "Mon–Fri 9:00–17:00 (Asia/Bangkok)" — for the Start node summary. */
export declare function describeSendWindow(w: SendWindow): string;
