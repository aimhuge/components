/**
 * The users kit, pure half: lifecycle stages with their definitions and colours, the marks (star, tags, note)
 * an admin keeps on a user, and SQL helpers for the users query. Client-safe, no I/O. The cells that draw
 * these are in `@aimhuge/admin/users/client`; the marks table is `sql/0001_admin_user_marks.sql`.
 */

/** One value of a lifecycle enum: its definition is the hover text. */
export interface Stage<Id extends string = string> {
  id: Id;
  label: string;
  /** What it means, in a line. */
  rule: string;
  color: string;
}

/** Red at the first of `n`, through orange and yellow, to green at the last. */
export const spectrum = (i: number, n: number) => `hsl(${Math.round((i / Math.max(n - 1, 1)) * 130)} 75% 52%)`;

/** An ordered list of stages coloured red → green, from `[id, label, rule]` rows. */
export function stageList<Id extends string>(defs: readonly (readonly [Id, string, string])[]): Stage<Id>[] {
  return defs.map(([id, label, rule], i) => ({ id, label, rule, color: spectrum(i, defs.length) }));
}

/**
 * A long-term retention funnel: the furthest milestone a user reached, never going backward. Prepend the app's
 * own early steps (first visit, first use) with `stageList` when it logs them.
 */
export const RETENTION_FUNNEL = stageList([
  ["signed_up", "Signed up", "They made an account."],
  ["active_day", "First real day", "A day of real use (the app's own bar: minutes, actions)."],
  ["returned", "Returned", "They came back on a second, different day."],
  ["week_1", "Week 1", "Still active 7+ days after joining."],
  ["month_1", "Month 1", "Still active 30+ days after joining."],
  ["month_3", "Month 3", "Active 90+ days after joining."],
  ["month_6", "Month 6", "Active 180+ days after joining."],
  ["year_1", "Year 1", "Active a year or more after joining."],
] as const);

/** Where a user is now. Moves both ways. */
export const ACTIVITY = [
  { id: "new", label: "New", rule: "Joined in the last 7 days.", color: "hsl(205 85% 60%)" },
  { id: "active", label: "Active", rule: "Active in the last 7 days.", color: "hsl(140 65% 50%)" },
  { id: "resurrected", label: "Resurrected", rule: "Active this week after 30+ days away.", color: "hsl(275 75% 68%)" },
  { id: "lapsing", label: "Lapsing", rule: "Last active 8–30 days ago.", color: "hsl(38 90% 55%)" },
  { id: "dormant", label: "Dormant", rule: "Nothing for 30+ days, or never active.", color: "hsl(0 70% 55%)" },
] as const satisfies readonly Stage[];
export type Activity = (typeof ACTIVITY)[number]["id"];

/** Every definition in a list, the current one marked ▸ and reached ones ✓: the hover text for a cell. */
export const definitions = (list: readonly Stage[], current: string | null, reached?: ReadonlySet<string>) =>
  list.map((s) => `${s.id === current ? "▸" : reached?.has(s.id) ? "✓" : "  "} ${s.label}: ${s.rule}`).join("\n");

/** An enum's ids as a SQL array literal, in order, for ranking it in a sort. Ids must be the app's own constants. */
export const sqlIds = (list: readonly { id: string }[]) => {
  if (list.some((s) => !/^[a-z0-9_]+$/i.test(s.id))) throw new Error("Stage ids must be [a-z0-9_]");
  return `array[${list.map((s) => `'${s.id}'`).join(",")}]`;
};

/**
 * SQL for a user's Activity (see `ACTIVITY`) from three date expressions of the app's query: when they joined
 * (timestamp), their last active day, and their first active day in the last 7 that followed a gap (both date).
 * Example: `activitySql({ joined: "u.created_at", lastDay: "p.last_day", beforeWeek: "p.before_week", firstThisWeek: "p.first_this_week" })`.
 */
export function activitySql(e: { joined: string; lastDay: string; beforeWeek: string; firstThisWeek: string }) {
  return `case
    when ${e.firstThisWeek} is not null and ${e.beforeWeek} is not null and ${e.firstThisWeek} - ${e.beforeWeek} > 30 then 'resurrected'
    when ${e.joined} > now() - interval '7 days' then 'new'
    when ${e.lastDay} >= current_date - 7 then 'active'
    when ${e.lastDay} >= current_date - 30 then 'lapsing'
    else 'dormant' end`;
}

/** A day on the 7-day retention strip, oldest first. */
export type DayState = "before" | "missed" | "played";

/**
 * The last 7 days for a user, oldest first, given the days (YYYY-MM-DD, in their own time zone) they were
 * active, the day they joined, and today, all in the same time zone.
 */
export function lastSevenDays(active: ReadonlySet<string>, joinedDay: string, today: string): DayState[] {
  const base = new Date(`${today}T00:00:00Z`).getTime();
  return Array.from({ length: 7 }, (_, i) => {
    const day = new Date(base - (6 - i) * 86_400_000).toISOString().slice(0, 10);
    return day < joinedDay ? "before" : active.has(day) ? "played" : "missed";
  });
}

/** What an admin keeps on a user. */
export interface UserMarks {
  starred?: boolean;
  tags?: string[];
  note?: string;
}

export const MAX_TAGS = 20;
export const MAX_NOTE = 2000;

/** Clean tags: lower case, single spaces, at most 32 characters each and 20 in all, no repeats. */
export const cleanTags = (tags: readonly unknown[]) =>
  [...new Set(tags.filter((t): t is string => typeof t === "string")
    .map((t) => t.toLowerCase().replace(/\s+/g, " ").trim().slice(0, 32)).filter(Boolean))].slice(0, MAX_TAGS);

/** Validate a marks change from a request body; null when it holds nothing valid. */
export function parseMarks(body: unknown): UserMarks | null {
  if (!body || typeof body !== "object") return null;
  const b = body as Record<string, unknown>;
  const out: UserMarks = {};
  if (typeof b.starred === "boolean") out.starred = b.starred;
  if (Array.isArray(b.tags)) out.tags = cleanTags(b.tags);
  if (typeof b.note === "string") out.note = b.note.trim().slice(0, MAX_NOTE);
  return Object.keys(out).length ? out : null;
}

/**
 * Save a marks change into `admin_user_marks` (sql/0001): only the fields given change. Params: $1 user id,
 * $2 note | null, $3 starred | null, $4 tags | null, $5 the admin's id. Returns the stored marks. Run `MARKS_PRUNE`
 * after it, with $1, to drop a row left with nothing in it.
 */
export const MARKS_UPSERT = `insert into admin_user_marks (user_id, note, starred, tags, updated_by)
  select id, coalesce($2, ''), coalesce($3, false), coalesce($4::text[], '{}'), $5 from auth.users where id = $1
  on conflict (user_id) do update set note = coalesce($2, admin_user_marks.note),
    starred = coalesce($3, admin_user_marks.starred), tags = coalesce($4::text[], admin_user_marks.tags),
    updated_by = $5, updated_at = now()
  returning starred, tags, note`;

export const MARKS_PRUNE = `delete from admin_user_marks where user_id = $1 and note = '' and not starred and tags = '{}'`;

/** The params for `MARKS_UPSERT`. */
export const marksParams = (userId: string, m: UserMarks, adminId: string) =>
  [userId, m.note ?? null, m.starred ?? null, m.tags ?? null, adminId];
