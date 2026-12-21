-- @aimhuge/sequences — tables for the SQL store (createSqlSequenceStore).
-- Copy into the app's migrations under a new timestamp. Idempotent, RLS on with
-- no policies: only the service role / a direct server connection reaches them.
--
-- `org_id` has no foreign key on purpose: apps with an orgs table can add one;
-- single-tenant apps use one fixed uuid. Emails are stored lower-cased.
-- deckcp predates this file and keeps its own schema (scheduled_lead_emails as
-- the outbox, lead_events as the event log, lead_suppressions); the first two
-- tables here are column-compatible with its follow_up_sequences and
-- sequence_enrollments.

create table if not exists follow_up_sequences (
  id            uuid primary key default gen_random_uuid(),
  org_id        uuid not null,
  name          text not null,
  status        text not null default 'draft',            -- draft | active | paused | archived
  from_email    text,                                     -- null = the app's fixed sender
  settings      jsonb not null default '{}'::jsonb,
  graph         jsonb not null default '{"root":null,"nodes":{}}'::jsonb,
  trigger       jsonb,                                    -- app-defined auto-enrol rule; null = manual only
  graph_version int not null default 1,
  created_by    uuid,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);
create index if not exists idx_follow_up_sequences_org on follow_up_sequences (org_id, status);
alter table follow_up_sequences enable row level security;

create table if not exists sequence_emails (
  id             uuid primary key default gen_random_uuid(),
  org_id         uuid not null,
  enrollment_id  uuid,                                    -- fk added below (circular with enrollments)
  sequence_id    uuid references follow_up_sequences(id) on delete set null,
  step_id        text,
  lead_email     text not null,
  from_email     text,
  subject        text not null,
  body           text not null,
  send_at        timestamptz not null,
  status         text not null default 'scheduled',      -- scheduled | sending | sent | failed | canceled
  attempts       int not null default 0,
  error          text,
  sent_at        timestamptz,
  opened_at      timestamptz,
  provider_id    text,                                    -- the sender's message id
  created_at     timestamptz not null default now()
);
create index if not exists idx_sequence_emails_due on sequence_emails (send_at) where status = 'scheduled';
create index if not exists idx_sequence_emails_enrollment on sequence_emails (enrollment_id);
alter table sequence_emails enable row level security;

create table if not exists sequence_enrollments (
  id                    uuid primary key default gen_random_uuid(),
  sequence_id           uuid not null references follow_up_sequences(id) on delete cascade,
  org_id                uuid not null,
  lead_email            text not null,
  status                text not null default 'active',  -- active | completed | exited | failed
  current_step_id       text,
  next_run_at           timestamptz not null default now(),
  pending_scheduled_id  uuid references sequence_emails(id) on delete set null,
  last_email_sent_at    timestamptz,
  attempts              int not null default 0,
  entered_at            timestamptz not null default now(),
  exited_at             timestamptz,
  exit_reason           text,
  error                 text,
  enrolled_by           uuid,
  source                text not null default 'manual',  -- manual | trigger | mcp
  context               jsonb not null default '{}'::jsonb,
  graph_version         int,
  created_at            timestamptz not null default now()
);
-- Two concurrent drips to one person is always a mistake.
create unique index if not exists uq_sequence_enrollments_active_lead
  on sequence_enrollments (org_id, lead_email) where status = 'active';
create index if not exists idx_sequence_enrollments_due on sequence_enrollments (next_run_at) where status = 'active';
create index if not exists idx_sequence_enrollments_seq on sequence_enrollments (sequence_id, status);
alter table sequence_enrollments enable row level security;

do $$ begin
  alter table sequence_emails
    add constraint sequence_emails_enrollment_fk
    foreign key (enrollment_id) references sequence_enrollments(id) on delete set null;
exception when duplicate_object then null; end $$;

-- A double-materialize is a constraint error, never a duplicate email.
create unique index if not exists uq_sequence_emails_pending_enrollment
  on sequence_emails (enrollment_id)
  where enrollment_id is not null and status in ('scheduled', 'sending');

create table if not exists sequence_suppressions (
  id          uuid primary key default gen_random_uuid(),
  org_id      uuid not null,
  email       text not null,
  reason      text not null,                              -- unsubscribe | manual | bounce
  source      text not null,                              -- link | one_click | manual | system
  created_at  timestamptz not null default now(),
  unique (org_id, email)
);
alter table sequence_suppressions enable row level security;

create table if not exists sequence_events (
  id          bigint generated always as identity primary key,
  org_id      uuid not null,
  lead_email  text not null,
  sequence_id uuid references follow_up_sequences(id) on delete cascade,
  kind        text not null,                              -- sequence_enrolled | _branch | _task | _exited | _completed
  payload     jsonb not null default '{}'::jsonb,
  created_at  timestamptz not null default now()
);
create index if not exists idx_sequence_events_lead on sequence_events (org_id, lead_email, created_at desc);
create index if not exists idx_sequence_events_seq on sequence_events (sequence_id, kind);
alter table sequence_events enable row level security;
