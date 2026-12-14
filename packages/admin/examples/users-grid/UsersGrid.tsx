// app/admin/users/UsersGrid.tsx: the whole grid. Columns carry `meta.description` (header hover + menu).
"use client";

import { useState } from "react";
import type { ColumnDef } from "@tanstack/react-table";
import { AdminGridPage, type GridQueryArgs } from "@aimhuge/admin/client";
import { ACTIVITY, RETENTION_FUNNEL, type DayState, type UserMarks } from "@aimhuge/admin/users";
import { Ago, FunnelStrip, MailDialog, NoteCell, NotePencil, PersonCell, RetentionStrip, StageBadge, StarCell, TagsCell } from "@aimhuge/admin/users/client";
import { USER_FIELDS, USER_GROUPS } from "./fields";
import { useApi } from "./useApi"; // your fetch hook: GET /api/admin/users?skip&take&searchTerm&sort&filters

export interface UserRow {
  id: string; name: string | null; email: string; joined: string; lastSeen: string | null;
  starred: boolean; tags: string[]; note: string; activity: string; funnel: string[]; stage: string | null;
  week: DayState[]; streak: number; activeDays: number; source: string | null;
}

const saveMarks = async (userId: string, change: UserMarks) => {
  const res = await fetch("/api/admin/marks", { method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ id: userId, ...change }) });
  if (!res.ok) throw new Error("Couldn’t save");
  return await res.json() as UserMarks;
};

const who = (u: UserRow) => u.name ?? u.email;

export function UsersGrid() {
  const [mailing, setMailing] = useState<UserRow | null>(null);
  const columns: ColumnDef<UserRow>[] = [
    { accessorKey: "starred", header: "★", meta: { description: "Starred by an admin." },
      cell: ({ row }) => <StarCell key={row.original.id} userId={row.original.id} starred={row.original.starred} save={saveMarks} who={who(row.original)} /> },
    { accessorKey: "name", header: "Name", meta: { description: "Their name, then buttons: profile, email, and the admin note (hover the pencil to read it, click to write)." },
      cell: ({ row }) => <PersonCell name={row.original.name} email={row.original.email}
        profileHref={row.original.name ? `/users/${encodeURIComponent(row.original.name)}` : null} onEmail={() => setMailing(row.original)}>
        <NotePencil key={row.original.id} userId={row.original.id} note={row.original.note} save={saveMarks} who={who(row.original)} />
      </PersonCell> },
    { accessorKey: "email", header: "Email", meta: { description: "Their sign-in address." } },
    { id: "tags", header: "Tags", enableSorting: false, meta: { description: "Free tags admins add (lower case, up to 20)." },
      cell: ({ row }) => <TagsCell key={row.original.id} userId={row.original.id} tags={row.original.tags} save={saveMarks} who={who(row.original)} /> },
    { accessorKey: "joined", header: "Joined", meta: { description: "When they made their account." }, cell: ({ row }) => <Ago at={row.original.joined} /> },
    { accessorKey: "lastSeen", header: "Last seen", meta: { description: "Their latest sign-in or activity." }, cell: ({ row }) => <Ago at={row.original.lastSeen} /> },
    { accessorKey: "activity", header: "Activity", meta: { description: "Where they are now: New, Active, Resurrected, Lapsing or Dormant (hover a pill for each rule)." },
      cell: ({ row }) => <StageBadge list={ACTIVITY} value={row.original.activity} /> },
    { id: "funnel", accessorKey: "stage", header: "Funnel", meta: { description: "The furthest retention milestone they reached; it never goes back." },
      cell: ({ row }) => <FunnelStrip stages={RETENTION_FUNNEL} reached={row.original.funnel} top={row.original.stage} /> },
    { id: "week", header: "7-day retention", enableSorting: false, meta: { description: "The last 7 days on their own calendar: grey before they joined, red missed, green active." },
      cell: ({ row }) => <RetentionStrip days={row.original.week} streak={row.original.streak} /> },
    { accessorKey: "activeDays", header: "Active days", meta: { description: "Days with real use since they joined." } },
    { accessorKey: "source", header: "Source", meta: { description: "utm_source of their first visit, else the referring site." } },
    { id: "note", header: "Note", enableSorting: false, meta: { description: "A private admin note." },
      cell: ({ row }) => <NoteCell key={row.original.id} userId={row.original.id} note={row.original.note} save={saveMarks} who={who(row.original)} /> },
  ];
  return <>
    <AdminGridPage<UserRow> title="Users" resource="users" columns={columns} initialSort="joined desc" defaultFrozen={2}
      fields={USER_FIELDS} groups={USER_GROUPS} columnField={{ funnel: "funnel" }} searchPlaceholder="Search by name or email"
      useResourceQuery={(args: GridQueryArgs) => useApi<UserRow>("/api/admin/users", args)} />
    {mailing && <MailDialog key={mailing.id} name={mailing.name} email={mailing.email} onClose={() => setMailing(null)}
      send={async ({ subject, body }) => {
        const res = await fetch("/api/admin/email", { method: "POST", headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ id: mailing.id, subject, body }) });
        if (!res.ok) throw new Error(((await res.json().catch(() => ({}))) as { error?: string }).error ?? "Couldn’t send");
      }} />}
  </>;
}
