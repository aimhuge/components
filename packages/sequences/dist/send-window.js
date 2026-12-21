import { addDays, safeTimeZone, zonedParts, zonedToUtc } from "./zoned.js";
export { isValidTimeZone, safeTimeZone, zonedParts, zonedToUtc } from "./zoned.js";
export function nextSendSlot(earliest, window) {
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
        }
        else if (p.hour >= end) {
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
    if (!atOpening && dayOffset === 0)
        return earliest;
    const day = addDays(p, dayOffset);
    p = { ...p, ...day };
    return zonedToUtc({ ...day, hour: hasHours ? start : 0 }, tz);
}
/** "Mon–Fri 9:00–17:00 (Asia/Bangkok)" — for the Start node summary. */
export function describeSendWindow(w) {
    const days = w.weekdaysOnly ? "Mon–Fri" : "Every day";
    const hours = w.startHour < w.endHour ? ` ${pad(w.startHour)}–${pad(w.endHour)}` : "";
    return `${days}${hours} (${w.tz})`;
}
function pad(h) {
    return `${String(h).padStart(2, "0")}:00`;
}
