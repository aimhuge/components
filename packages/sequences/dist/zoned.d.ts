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
    month: number;
    day: number;
    hour: number;
    minute: number;
    second: number;
    /** 0 = Sunday … 6 = Saturday */
    weekday: number;
}
export declare function isValidTimeZone(tz: string): boolean;
export declare function safeTimeZone(tz: string): string;
/** Wall-clock parts of `date` in `tz`. */
export declare function zonedParts(date: Date, tz: string): ZonedParts;
/** The UTC instant for a wall-clock time in `tz`. Two-pass offset correction
 *  handles DST edges; a nonexistent local time (spring-forward gap) resolves to
 *  the instant after the gap. */
export declare function zonedToUtc(p: {
    year: number;
    month: number;
    day: number;
    hour: number;
    minute?: number;
    second?: number;
}, tz: string): Date;
/** The calendar date `days` after `p`, as wall-clock parts (no zone math). */
export declare function addDays(p: {
    year: number;
    month: number;
    day: number;
}, days: number): {
    year: number;
    month: number;
    day: number;
};
