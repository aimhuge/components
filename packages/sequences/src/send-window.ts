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
import { addDays, safeTimeZone, zonedParts, zonedToUtc } from "./zoned.js";

export { isValidTimeZone, safeTimeZone, zonedParts, zonedToUtc, type ZonedParts } from "./zoned.js";

export function nextSendSlot(earliest: Date, window: SendWindow): Date {
  const tz = safeTimeZone(window.tz);
  // A degenerate window (start ≥ end) means "no window": send as soon as due.
  const hasHours = window.startHour < window.endHour;
  const start = Math.min(23, Math.max(0, window.startHour));
  const end = Math.min(24, Math.max(1, window.endHour));

  let p = zonedParts(earliest, tz);
  let dayOffset = 0;
  let atOpening = false;

  if (hasHours) {
    if (p.hour < start) {
      atOpening = true;
    } else if (p.hour >= end) {
      dayOffset = 1;
      atOpening = true;
    }
  }

  if (window.weekdaysOnly) {
    // Weekday of the candidate day (0 Sun … 6 Sat); roll forward past weekends.
    let wd = (p.weekday + dayOffset) % 7;
    while (wd === 0 || wd === 6) {
      dayOffset++;
      atOpening = true;
      wd = (wd + 1) % 7;
    }
  }

  if (!atOpening && dayOffset === 0) return earliest;

  const day = addDays(p, dayOffset);
  p = { ...p, ...day };
  return zonedToUtc({ ...day, hour: hasHours ? start : 0 }, tz);
}

/** "Mon–Fri 9:00–17:00 (Asia/Bangkok)" — for the Start node summary. */
export function describeSendWindow(w: SendWindow): string {
  const days = w.weekdaysOnly ? "Mon–Fri" : "Every day";
  const hours = w.startHour < w.endHour ? ` ${pad(w.startHour)}–${pad(w.endHour)}` : "";
  return `${days}${hours} (${w.tz})`;
}

function pad(h: number): string {
  return `${String(h).padStart(2, "0")}:00`;
}
