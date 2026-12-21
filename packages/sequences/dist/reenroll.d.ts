/**
 * Pure: can a NEW auto-enrol trigger enrol this person in this sequence right
 * now, given every prior enrollment (any status) they've had in it?
 *   - no prior enrollment at all → yes, always.
 *   - `reenrollAfterDays` is null → no, once per person ever (the default).
 *   - an ACTIVE prior enrollment → no, they're already walking it.
 *   - otherwise → yes once the latest prior `enteredAt` is at least
 *     `reenrollAfterDays` days in the past.
 */
export declare function mayReenroll(prior: {
    enteredAt: string;
    status: string;
}[], reenrollAfterDays: number | null, now: Date): boolean;
