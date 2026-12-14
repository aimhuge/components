// app/api/admin/marks/route.ts: star, tags and note (sql/0001_admin_user_marks.sql).
import { MARKS_PRUNE, MARKS_UPSERT, marksParams, parseMarks } from "@aimhuge/admin/users";
import { requireAdmin } from "@/lib/admin"; // your guard; returns the admin
import { db } from "@/lib/db";

export async function POST(request: Request) {
  const admin = await requireAdmin();
  const body = await request.json().catch(() => null) as { id?: unknown } | null;
  const marks = parseMarks(body);
  if (typeof body?.id !== "string" || !marks) return new Response(null, { status: 400 });
  const { rows } = await db().query(MARKS_UPSERT, marksParams(body.id, marks, admin.id));
  if (!rows.length) return new Response(null, { status: 404 });
  await db().query(MARKS_PRUNE, [body.id]);
  return Response.json(rows[0]);
}
