/**
 * Wall-clock arithmetic in an IANA time zone, Intl-only (no date library).
 *
 * Lifted out of `sequences/send-window.ts` when publishing's posting queue
 * needed the same primitives: a queue walking weekly slots hits exactly the
 * DST edges a send window does, and two copies of two-pass offset correction
 * is one copy too many.
 *
 * An unknown zone falls back to UTC with a warning rather than throwing: a typo
 * in someone's settings must delay work, never crash a cron.
 */

export interface ZonedParts {
  year: number;
  month: number; // 1–12
  day: number; // 1–31
  hour: number; // 0–23
  minute: number;
  second: number;
  /** 0 = Sunday … 6 = Saturday */
  weekday: number;
}

const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const fmtCache = new Map<string, Intl.DateTimeFormat>();

function formatter(tz: string): Intl.DateTimeFormat {
  let f = fmtCache.get(tz);
  if (!f) {
    f = new Intl.DateTimeFormat("en-US", {
      timeZone: tz,
      hourCycle: "h23",
      year: "numeric",
      month: "numeric",
      day: "numeric",
      hour: "numeric",
      minute: "numeric",
      second: "numeric",
      weekday: "short",
    });
    fmtCache.set(tz, f);
  }
  return f;
}

export function isValidTimeZone(tz: string): boolean {
  try {
    formatter(tz);
    return true;
  } catch {
    return false;
  }
}

export function safeTimeZone(tz: string): string {
  if (isValidTimeZone(tz)) return tz;
  console.warn(`[zoned] unknown time zone "${tz}" — using UTC`);
  return "UTC";
}

/** Wall-clock parts of `date` in `tz`. */
export function zonedParts(date: Date, tz: string): ZonedParts {
  const parts = formatter(tz).formatToParts(date);
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? "0";
  return {
    year: Number(get("year")),
    month: Number(get("month")),
    day: Number(get("day")),
    hour: Number(get("hour")) % 24,
    minute: Number(get("minute")),
    second: Number(get("second")),
    weekday: WEEKDAYS.indexOf(get("weekday")),
  };
}

/** The UTC instant for a wall-clock time in `tz`. Two-pass offset correction
 *  handles DST edges; a nonexistent local time (spring-forward gap) resolves to
 *  the instant after the gap. */
export function zonedToUtc(
  p: { year: number; month: number; day: number; hour: number; minute?: number; second?: number },
  tz: string,
): Date {
  const wall = Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute ?? 0, p.second ?? 0);
  let guess = wall;
  for (let i = 0; i < 2; i++) {
    const z = zonedParts(new Date(guess), tz);
    const asUtc = Date.UTC(z.year, z.month - 1, z.day, z.hour, z.minute, z.second);
    guess += wall - asUtc;
  }
  return new Date(guess);
}

/** The calendar date `days` after `p`, as wall-clock parts (no zone math). */
export function addDays(
  p: { year: number; month: number; day: number },
  days: number,
): { year: number; month: number; day: number } {
  const d = new Date(Date.UTC(p.year, p.month - 1, p.day + days));
  return { year: d.getUTCFullYear(), month: d.getUTCMonth() + 1, day: d.getUTCDate() };
}
