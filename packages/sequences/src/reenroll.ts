/**
 * Pure: can a NEW auto-enrol trigger enrol this person in this sequence right
 * now, given every prior enrollment (any status) they've had in it?
 *   - no prior enrollment at all → yes, always.
 *   - `reenrollAfterDays` is null → no, once per person ever (the default).
 *   - an ACTIVE prior enrollment → no, they're already walking it.
 *   - otherwise → yes once the latest prior `enteredAt` is at least
 *     `reenrollAfterDays` days in the past.
 */
export function mayReenroll(
  prior: { enteredAt: string; status: string }[],
  reenrollAfterDays: number | null,
  now: Date,
): boolean {
  if (prior.length === 0) return true;
  if (reenrollAfterDays == null) return false;
  if (prior.some((p) => p.status === "active")) return false;
  const times = prior.map((p) => Date.parse(p.enteredAt)).filter((t) => Number.isFinite(t));
  if (times.length === 0) return true;
  const latest = Math.max(...times);
  return now.getTime() - latest >= reenrollAfterDays * 24 * 60 * 60 * 1000;
}
