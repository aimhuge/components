-- @aimhuge/admin users kit: what super-admins keep on a user (star, tags, note).
-- Copy into the app's migrations under a new timestamp. RLS on with no policies: only the service role
-- (the app's admin route, after its own super-admin check) reads or writes it.
create table if not exists admin_user_marks (
  user_id uuid primary key references auth.users(id) on delete cascade,
  starred boolean not null default false,
  tags text[] not null default '{}' check (cardinality(tags) <= 20),
  note text not null default '' check (length(note) <= 2000),
  updated_by uuid references auth.users(id) on delete set null,
  updated_at timestamptz not null default now()
);
create index if not exists admin_user_marks_tags on admin_user_marks using gin (tags);
alter table admin_user_marks enable row level security;
revoke all on admin_user_marks from anon, authenticated;
