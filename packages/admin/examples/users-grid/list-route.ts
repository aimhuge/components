// app/api/admin/users/route.ts: the rows. Your own super-admin check first; filters arrive as JSON and are
// parsed against the same fields, so only declared fields and operators reach SQL, every value bound.
import { filterSql, parseFilters } from "@aimhuge/admin/filters";
import { requireAdmin } from "@/lib/admin"; // your guard (requireSuperAdmin / isAdminCaller)
import { db } from "@/lib/db";
import { USER_FIELDS } from "./fields";

const SORTABLE = new Set(["joined", "lastSeen", "name", "email", "activeDays", "source", "starred", "activity", "funnel"]);
// enums sort by their order, not alphabetically: expose a rank column for each
const SORT_AS: Record<string, string> = { activity: `"activityRank"`, funnel: `"stageRank"`, lastSeen: `"lastSeen"`, activeDays: `"activeDays"` };

export async function GET(request: Request) {
  await requireAdmin();
  const q = new URL(request.url).searchParams;
  const [col, dir] = (q.get("sort") ?? "joined desc").split(" ");
  const order = SORTABLE.has(col ?? "") ? `${SORT_AS[col!] ?? col} ${dir === "asc" ? "asc" : "desc"} nulls last` : "joined desc";
  const where = filterSql(USER_FIELDS, parseFilters(USER_FIELDS, q.get("filters")), 4);
  const take = Math.min(100, Math.max(1, Number(q.get("take")) || 20));
  const skip = Math.max(0, Number(q.get("skip")) || 0);
  // USERS_SQL: one row per user with the columns USER_FIELDS names (see README, "A users query").
  const { rows } = await db().query(`with m as (select * from (${USERS_SQL}) u where ${where.sql})
    select *, count(*) over() as total from m order by ${order} limit $2 offset $3`,
    [q.get("searchTerm") ?? "", take, skip, ...where.params]);
  return Response.json({ rows, total: Number(rows[0]?.total ?? 0) });
}

declare const USERS_SQL: string;
