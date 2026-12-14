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
export declare const spectrum: (i: number, n: number) => string;
/** An ordered list of stages coloured red → green, from `[id, label, rule]` rows. */
export declare function stageList<Id extends string>(defs: readonly (readonly [Id, string, string])[]): Stage<Id>[];
/**
 * A long-term retention funnel: the furthest milestone a user reached, never going backward. Prepend the app's
 * own early steps (first visit, first use) with `stageList` when it logs them.
 */
export declare const RETENTION_FUNNEL: Stage<"signed_up" | "active_day" | "returned" | "week_1" | "month_1" | "month_3" | "month_6" | "year_1">[];
/** Where a user is now. Moves both ways. */
export declare const ACTIVITY: readonly [{
    readonly id: "new";
    readonly label: "New";
    readonly rule: "Joined in the last 7 days.";
    readonly color: "hsl(205 85% 60%)";
}, {
    readonly id: "active";
    readonly label: "Active";
    readonly rule: "Active in the last 7 days.";
    readonly color: "hsl(140 65% 50%)";
}, {
    readonly id: "resurrected";
    readonly label: "Resurrected";
    readonly rule: "Active this week after 30+ days away.";
    readonly color: "hsl(275 75% 68%)";
}, {
    readonly id: "lapsing";
    readonly label: "Lapsing";
    readonly rule: "Last active 8–30 days ago.";
    readonly color: "hsl(38 90% 55%)";
}, {
    readonly id: "dormant";
    readonly label: "Dormant";
    readonly rule: "Nothing for 30+ days, or never active.";
    readonly color: "hsl(0 70% 55%)";
}];
export type Activity = (typeof ACTIVITY)[number]["id"];
/** Every definition in a list, the current one marked ▸ and reached ones ✓: the hover text for a cell. */
export declare const definitions: (list: readonly Stage[], current: string | null, reached?: ReadonlySet<string>) => string;
/** An enum's ids as a SQL array literal, in order, for ranking it in a sort. Ids must be the app's own constants. */
export declare const sqlIds: (list: readonly {
    id: string;
}[]) => string;
/**
 * SQL for a user's Activity (see `ACTIVITY`) from three date expressions of the app's query: when they joined
 * (timestamp), their last active day, and their first active day in the last 7 that followed a gap (both date).
 * Example: `activitySql({ joined: "u.created_at", lastDay: "p.last_day", beforeWeek: "p.before_week", firstThisWeek: "p.first_this_week" })`.
 */
export declare function activitySql(e: {
    joined: string;
    lastDay: string;
    beforeWeek: string;
    firstThisWeek: string;
}): string;
/** A day on the 7-day retention strip, oldest first. */
export type DayState = "before" | "missed" | "played";
/**
 * The last 7 days for a user, oldest first, given the days (YYYY-MM-DD, in their own time zone) they were
 * active, the day they joined, and today, all in the same time zone.
 */
export declare function lastSevenDays(active: ReadonlySet<string>, joinedDay: string, today: string): DayState[];
/** What an admin keeps on a user. */
export interface UserMarks {
    starred?: boolean;
    tags?: string[];
    note?: string;
}
export declare const MAX_TAGS = 20;
export declare const MAX_NOTE = 2000;
/** Clean tags: lower case, single spaces, at most 32 characters each and 20 in all, no repeats. */
export declare const cleanTags: (tags: readonly unknown[]) => string[];
/** Validate a marks change from a request body; null when it holds nothing valid. */
export declare function parseMarks(body: unknown): UserMarks | null;
/**
 * Save a marks change into `admin_user_marks` (sql/0001): only the fields given change. Params: $1 user id,
 * $2 note | null, $3 starred | null, $4 tags | null, $5 the admin's id. Returns the stored marks. Run `MARKS_PRUNE`
 * after it, with $1, to drop a row left with nothing in it.
 */
export declare const MARKS_UPSERT = "insert into admin_user_marks (user_id, note, starred, tags, updated_by)\n  select id, coalesce($2, ''), coalesce($3, false), coalesce($4::text[], '{}'), $5 from auth.users where id = $1\n  on conflict (user_id) do update set note = coalesce($2, admin_user_marks.note),\n    starred = coalesce($3, admin_user_marks.starred), tags = coalesce($4::text[], admin_user_marks.tags),\n    updated_by = $5, updated_at = now()\n  returning starred, tags, note";
export declare const MARKS_PRUNE = "delete from admin_user_marks where user_id = $1 and note = '' and not starred and tags = '{}'";
/** The params for `MARKS_UPSERT`. */
export declare const marksParams: (userId: string, m: UserMarks, adminId: string) => (string | boolean | string[] | null)[];
