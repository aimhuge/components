# @aimhuge/admin

The shape of a super-admin page: search, sort, paginated table, the
acting-as banner, and the page guard. Apps bring the column defs and the
data fetching.

This package is the chrome — `<AdminTablePage>`, `<SuperAdminBanner>`,
`<SearchControls>`, the `idTailColumn` / `timestampColumn` / sortable
header helpers, and `requireSuperAdmin`. The page's *content* is the
app's job: which columns to show, where the rows come from (trpc,
Prisma, Supabase, anything).

Apps with a staff role supply their server-side decision to `isAdminCaller`,
`requireSuperAdmin`, and user-view helpers. Email-only callers use the
`@aimhuge/teams` allowlist.

## What the package owns, and what the app keeps

| Package | App |
|---|---|
| `createUserView`, `userViewAllowsMethod` | Verifying sessions, target lookup, durable audit storage, request guards and telemetry suppression |
| `requireSuperAdmin`, `isAdminCaller` | Verified staff role or session email from the app |
| `isSuperAdmin` (re-exported from `@aimhuge/teams`) | The `SUPER_ADMIN_EMAILS` env var name is owned by `@aimhuge/teams` |
| `<AdminTablePage>`, `<SearchControls>`, `<SuperAdminBanner>`, `useDebouncedSearch` | The page's title, resource name, the itemsPerPage, the initial sort |
| `idTailColumn`, `timestampColumn`, `<SortableTableHeaderItem>`, `parseSort`, `nextSort` | The columns themselves — what fields, what cell renderers, what business actions live in the rows |
| The "X of Y" / pagination chrome | The route the page mounts at, the parent layout, the `not-found.tsx` |
| No CSS of its own — Tailwind class tokens like `text-admin-text`, `bg-admin-surface` | The app defines those tokens (one block of CSS, copy-paste-able) |

## Wiring an app

1. **Install.** From a git tag, with a path into the workspace:
   ```bash
   pnpm add "@aimhuge/admin@github:aimhuge/components#v0.1.0&path:/packages/admin"
   ```

2. **Choose the source of staff access.** For a database or provider role, pass
   `{ isSuperAdmin: role, email }` to the guard on every request. Only a
   verified server-side value of `true` grants access. Explicit `false` or
   `undefined` denies access, including for an allowlisted email. Always
   include the field when this app uses roles. Never take the decision from
   request data or user-editable metadata. Email-only callers can continue
   passing `{ email }` and configuring the comma-separated `SUPER_ADMIN_EMAILS`
   allowlist.

3. **Add the design tokens.** The components emit a small set of Tailwind
   class tokens. Define them once in your global CSS so the package can
   sit in any design system:
   ```css
   :root {
     --admin-bg: #0b0b0c;
     --admin-surface: #15151a;
     --admin-border: #2a2a32;
     --admin-text: #f3f3f5;
     --admin-muted: #9a9aa6;
     --admin-accent: #7dd3fc;
     --admin-error: #fca5a5;
   }
   .text-admin-text    { color: var(--admin-text); }
   .text-admin-muted   { color: var(--admin-muted); }
   .text-admin-accent  { color: var(--admin-accent); }
   .text-admin-error   { color: var(--admin-error); }
   .bg-admin-bg        { background: var(--admin-bg); }
   .bg-admin-surface   { background: var(--admin-surface); }
   .border-admin-border{ border-color: var(--admin-border); }
   ```

4. **Write the page.** Drop one of these in `app/(admin)/users/page.tsx`:
   ```tsx
   import { AdminTablePage, requireSuperAdmin, idTailColumn, timestampColumn } from "@aimhuge/admin";
   import { type ColumnDef } from "@tanstack/react-table";
   import { trpc } from "~/lib/trpc";

   interface UserRow {
     id: string;
     email: string;
     createdAt: Date;
   }

   export default async function UsersAdmin() {
     const session = await getSession();
     requireSuperAdmin({ email: session?.user?.email });

     const useQuery = (args: { skip: number; take: number; searchTerm: string; sort: string }) => {
       const q = trpc.user.getUserList.useQuery(args);
       return {
         rows: q.data?.users ?? [],
         total: q.data?.totalUsersCount ?? 0,
         isLoading: q.isLoading,
         error: q.error,
       };
     };

     const columns: ColumnDef<UserRow>[] = [
       idTailColumn<UserRow>(),
       { id: "email", accessorKey: "email", header: "Email",
         cell: ({ row }) => <span>{row.original.email}</span> },
       timestampColumn<UserRow>({ field: "createdAt", label: "Created" }),
     ];

     return (
       <AdminTablePage<UserRow>
         title="Users Admin"
         resource="users"
         session={session?.user}
         columns={columns}
         useResourceQuery={useQuery}
       />
     );
   }
   ```

5. **Add a `not-found.tsx`** so an unauthorized visitor sees a 404, not
   a 403 (a 403 leaks the route).

## What this package is NOT

- Not a data layer. It does not import trpc, Prisma, or Supabase. Apps
  pass a `useResourceQuery` hook that already has its own client.
- Not a CSS library. It uses Tailwind class tokens; the app defines them.
- Not a replacement for `@aimhuge/teams`. The super-admin concept lives
  there. This package is the UI that consumes it.
- Not the column definitions for a specific app. fastmonitor's
  `userTableColDefs` is full of `lastLighthousePerformanceScore`,
  `assignAllUrlNotificationsForTeamToUser`, etc. — those stay in
  fastmonitor. The package's column helpers are generic.

## Test plan

```bash
pnpm --filter @aimhuge/admin test         # vitest
pnpm --filter @aimhuge/admin typecheck    # tsc --noEmit
pnpm --filter @aimhuge/admin build        # tsc -p tsconfig.build.json
```

Component tests live in `src/__tests__/*.test.tsx` and run under jsdom;
pure logic tests are `*.test.ts` and run under node.

## Read-only user views

Import `createUserView`, `USER_VIEW_COOKIE` and `userViewAllowsMethod` from
`@aimhuge/admin/server`. Configure the factory with a dedicated random signing
secret of at least 32 bytes, an async `audit(event)` callback and an async
`isActive(viewId)` lookup. Keep the secret separate for each app and environment.

1. In a same-origin POST handler, verify the real session and the selected
   target's existence. Reject a second start during a view. Pass the session's
   verified actor (including `isSuperAdmin` for a role-based app) and the target ID to `await views.start(actor, targetId)`.
   Set the returned cookie on the response. It is host-only, HttpOnly, Secure
   and SameSite=Strict. The independent server-side expiration is 15 minutes.
2. Persist each audit event before acknowledging it. The event carries
   `viewId, actorId, targetId, startedAt, expiresAt, action, at`. A start
   records the scheduled end when a browser closes without explicitly exiting.
   An end records the actual early exit. Key writes by view ID and action so
   retries are idempotent. `isActive` should succeed only for an existing,
   unended view. Let storage errors propagate so failed checks close access.
3. Read the cookie with `(await cookies()).get(USER_VIEW_COOKIE)?.value`.
   Pass the real actor (or null) and the cookie value to
   `await views.resolve(actor, value)`. Its `effectiveUserId` selects read
   data. The returned `view` identifies an active view. The caller's current
   session and role decision or email allowlist are checked on every resolution.
4. While viewing, use `userViewAllowsMethod(view, request.method)` at the
   request boundary. Block side effects in GET handlers too. Suppress
   telemetry and all writes, including billing, even when the real actor
   would normally be allowed. Keep administrative authorization tied to the
   actor. Handle exit as a dedicated same-origin POST.
5. Render `<SuperAdminBanner actingAs={{name, exit}} />` in the app layout,
   where `name` identifies the target and `exit` is the app's exit form.
   Await `views.end(actor, value)` before deleting the cookie. The active
   lookup invalidates earlier copies as soon as the end has been persisted.

## The grid: `<AdminGridPage>`

Views saves named layouts, filters, search and sort in this browser per resource. Pass
`savedViews={false}` to disable it or a string to reuse a specific storage key.
Column search matches labels and IDs without changing order or visibility.


`<AdminTablePage>` grown into a spreadsheet: inline filters with grouped fields and editable conditions, a searchable Columns menu
(group chips, reorder, show/hide, freeze divider), drag a header to move it, drag the grip on the frozen edge
to pin more or fewer columns, right-click a header for Hide (H) · quick filter (F) · sort (A/D) · move (L/R) ·
freeze (P), ⌘Z / ⇧⌘Z for all of it, and the whole view in the address (`?cols=&hide=&freeze=&f=&sort=&q=`).

```tsx
import "@aimhuge/admin/admin.css"; // once, after Tailwind
import { AdminGridPage } from "@aimhuge/admin/client";

<AdminGridPage title="Users" resource="users" columns={columns} defaultFrozen={2}
  fields={USER_FIELDS} groups={USER_GROUPS} useResourceQuery={useUsers} />
```

- Give each column `meta: { description }`: it's the header's hover and the top of its menu. Say what it shows
  and where the value comes from.
- `useResourceQuery` gets `{ skip, take, searchTerm, sort, filters }`; `filters` is JSON. On the server:
  `filterSql(FIELDS, parseFilters(FIELDS, filters), firstParamIndex)` from `@aimhuge/admin/filters` gives a
  WHERE fragment with every value bound. Only declared fields and operators get through.
- Your own edits can join the undo history: `record({ label, undo, redo })`.

## The users kit

`@aimhuge/admin/users` (pure) and `@aimhuge/admin/users/client` (cells) for a users grid:

| Cell | Shows |
|---|---|
| `StarCell`, `TagsCell`, `NoteCell` | admin marks, saved through your `save(userId, change)`, undoable |
| `PersonCell` + `NotePencil` | name, profile link, email button, note pencil (hover reads, click writes) |
| `Ago` | last seen / joined as "3d ago", full time on hover |
| `StageBadge` + `ACTIVITY` | New · Active · Resurrected · Lapsing · Dormant pill, rules on hover |
| `FunnelStrip` + `RETENTION_FUNNEL` | furthest retention milestone, red → green, definitions on hover |
| `MinutesSparkline` | pass `values` in seconds, oldest first, with null before signup |
| `RetentionStrip` + `lastSevenDays` | last 7 days as a strip and n/7 |
| `MailDialog` | email one user through your `send` |

Marks table: `sql/0001_admin_user_marks.sql`; save with `MARKS_UPSERT` / `MARKS_PRUNE` / `parseMarks`.
SQL for Activity: `activitySql(...)`. **Worked example:** `examples/users-grid/` (the grid, its fields, the
list route and the marks route), the shape of Groove School's `/admin/users`.
