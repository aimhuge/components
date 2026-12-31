-- Optional Supabase adapter migration. Requires app-owned public.mcp_clients
-- (client_id text PK, client_name, redirect_uris) and public.mcp_access_tokens
-- (token_hash, client_id, user_id, scope, expires_at) plus auth.users(id uuid).
-- For renewable grants, the app must implement the existing transactional
-- start_mcp_oauth_grant(grant_hash,access_hash,refresh_hash,client_id,user_id,
-- scope,resource) contract with 3600s access, rotating hash-only refresh
-- credentials and revocation. Leave refresh disabled until that is verified.
-- This file is additive; it does not relax an existing app's scope constraint.
-- Copy to an app migration with a new timestamp and test against its schema.

alter table public.mcp_clients add column if not exists device_grant_enabled boolean not null default false;
alter table public.mcp_access_tokens add column if not exists device_resource text;

create table if not exists public.mcp_device_requests (
  device_hash text primary key check (device_hash ~ '^[0-9a-f]{64}$'),
  user_hash text not null unique check (user_hash ~ '^[0-9a-f]{64}$'),
  client_id text not null references public.mcp_clients(client_id) on delete cascade,
  resource text not null,
  scope text not null check (length(scope) between 1 and 2048),
  offline boolean not null default false,
  status text not null default 'pending' check (status in ('pending','approved','denied','consumed')),
  approved_user_id uuid references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default (now() + interval '10 minutes'),
  poll_interval integer not null default 5 check (poll_interval >= 5),
  next_poll_at timestamptz not null default (now() + interval '5 seconds'),
  decided_at timestamptz,
  consumed_at timestamptz,
  check ((status in ('approved','consumed')) = (approved_user_id is not null)),
  check ((status = 'consumed') = (consumed_at is not null))
);
create index if not exists mcp_device_requests_expiry on public.mcp_device_requests(expires_at);
alter table public.mcp_device_requests enable row level security;
revoke all on public.mcp_device_requests from public, anon, authenticated;
grant select, insert, update, delete on public.mcp_device_requests to service_role;

create table if not exists public.mcp_device_rates (
  rate_key text not null,
  bucket bigint not null,
  bucket_end timestamptz not null,
  hits integer not null,
  primary key (rate_key, bucket)
);
create index if not exists mcp_device_rates_expiry on public.mcp_device_rates(bucket_end);
alter table public.mcp_device_rates enable row level security;
revoke all on public.mcp_device_rates from public, anon, authenticated;
grant select, insert, update, delete on public.mcp_device_rates to service_role;

create or replace function public.mcp_device_throttle(p_key text, p_limit integer, p_window integer)
returns boolean language plpgsql set search_path = '' as $$
declare
  v_bucket bigint;
  v_hits integer;
begin
  if p_key is null or length(p_key) > 150 or p_limit is null or p_limit not between 1 and 10000 or p_window is null or p_window not between 10 and 3600 then return false; end if;
  v_bucket := floor(extract(epoch from clock_timestamp()) / p_window)::bigint;
  insert into public.mcp_device_rates (rate_key, bucket, bucket_end, hits)
  values (p_key, v_bucket, to_timestamp((v_bucket+1)*p_window), 1)
  on conflict (rate_key, bucket) do update
    set hits = least(public.mcp_device_rates.hits + 1, p_limit+1)
  returning hits into v_hits;
  delete from public.mcp_device_rates r where (r.rate_key, r.bucket) in
    (select z.rate_key,z.bucket from public.mcp_device_rates z
      where z.bucket_end < clock_timestamp() - interval '1 hour'
      order by z.bucket_end limit 50 for update skip locked);
  return v_hits <= p_limit;
end;
$$;

-- V2 explicitly binds the exact reviewed scope and enabled client. Consistent
-- lock order (request first, then client) for decision and poll.
create or replace function public.mcp_decide_device_request_v2(p_device text, p_user_hash text,
  p_user uuid, p_approve boolean, p_client text, p_resource text, p_offline boolean, p_scope text)
returns boolean language plpgsql set search_path = '' as $$
declare r public.mcp_device_requests%rowtype; affected integer;
begin
  if p_user is null or p_approve is null then return false; end if;
  select * into r from public.mcp_device_requests where device_hash=p_device for update;
  if not found or r.user_hash is distinct from p_user_hash or r.client_id is distinct from p_client
    or r.resource is distinct from p_resource or r.scope is distinct from p_scope or r.offline is distinct from p_offline
    or r.status <> 'pending' or r.expires_at <= clock_timestamp() then return false; end if;
  perform 1 from public.mcp_clients where client_id=r.client_id and device_grant_enabled for share;
  if not found then return false; end if;
  update public.mcp_device_requests set status=case when p_approve then 'approved' else 'denied' end,
    approved_user_id=case when p_approve then p_user else null end, decided_at=clock_timestamp()
    where device_hash=p_device and status='pending' and expires_at>clock_timestamp();
  get diagnostics affected=row_count;
  return affected=1;
end;
$$;

-- Scope policy is supplied by the service-role caller, not the OAuth client.
-- Transaction consumes only when the actual hash-only token insert/rotation
-- family creation succeeds. The returned scope is the persisted scope.
create or replace function public.mcp_poll_device_request_v2(
  p_device text, p_client text, p_resource text, p_access_hash text,
  p_grant_hash text, p_refresh_hash text, p_refresh_enabled boolean, p_blocked_owner uuid,
  p_supported_scopes text[], p_access_seconds integer, p_renewable_seconds integer
) returns table (outcome text, access_seconds integer, offline_granted boolean, issued_scope text)
language plpgsql set search_path = '' as $$
declare
  r public.mcp_device_requests%rowtype;
  tick timestamptz;
  delay_seconds integer;
begin
  if p_access_hash is null or p_access_hash !~ '^[0-9a-f]{64}$' or p_grant_hash is null or p_grant_hash !~ '^[0-9a-f]{64}$'
     or p_refresh_hash is null or p_refresh_hash !~ '^[0-9a-f]{64}$' or p_access_seconds is null or p_access_seconds not between 1 and 2592000
     or p_renewable_seconds is null or p_renewable_seconds <> 3600 or p_supported_scopes is null or cardinality(p_supported_scopes)<1 then
    return query select 'invalid_grant'::text,null::integer,false,null::text; return;
  end if;
  select * into r from public.mcp_device_requests where device_hash=p_device for update;
  if not found or r.client_id is distinct from p_client or r.resource is distinct from p_resource or r.status='consumed' then
    return query select 'invalid_grant'::text,null::integer,false,null::text; return;
  end if;
  perform 1 from public.mcp_clients where client_id=r.client_id and device_grant_enabled for share;
  if not found then return query select 'invalid_grant'::text,null::integer,false,null::text; return; end if;
  tick:=clock_timestamp();
  if r.expires_at<=tick then return query select 'expired_token'::text,null::integer,false,null::text; return; end if;
  if r.status='denied' then return query select 'access_denied'::text,null::integer,false,null::text; return; end if;
  if (r.approved_user_id is not null and r.approved_user_id=p_blocked_owner)
     or (r.offline and not coalesce(p_refresh_enabled,false))
     or not (string_to_array(r.scope,' ') <@ p_supported_scopes) then
    update public.mcp_device_requests set status='denied',approved_user_id=null,decided_at=tick where device_hash=p_device;
    return query select 'access_denied'::text,null::integer,false,null::text; return;
  end if;
  if tick<r.next_poll_at then
    delay_seconds:=least(r.poll_interval+5,600);
    update public.mcp_device_requests set poll_interval=delay_seconds,next_poll_at=tick+make_interval(secs=>delay_seconds) where device_hash=p_device;
    return query select 'slow_down'::text,null::integer,false,null::text; return;
  end if;
  if r.status='pending' then
    update public.mcp_device_requests set next_poll_at=tick+make_interval(secs=>r.poll_interval) where device_hash=p_device;
    return query select 'authorization_pending'::text,null::integer,false,null::text; return;
  end if;
  if r.status<>'approved' or r.approved_user_id is null then return query select 'invalid_grant'::text,null::integer,false,null::text; return; end if;
  if r.offline then
    -- App-owned function must atomically create the audience-bound renewable
    -- family using supplied hashes and enforce refresh rotation/reuse/revocation.
    perform public.start_mcp_oauth_grant(p_grant_hash,p_access_hash,p_refresh_hash,r.client_id,r.approved_user_id,r.scope,r.resource);
  else
    insert into public.mcp_access_tokens(token_hash,client_id,user_id,scope,expires_at,device_resource)
      values(p_access_hash,r.client_id,r.approved_user_id,r.scope,tick+make_interval(secs=>p_access_seconds),r.resource);
  end if;
  update public.mcp_device_requests set status='consumed',consumed_at=tick where device_hash=p_device;
  return query select 'ok'::text,case when r.offline then p_renewable_seconds else p_access_seconds end,r.offline,r.scope;
end;
$$;

revoke all on function public.mcp_device_throttle(text,integer,integer) from public, anon, authenticated;
revoke all on function public.mcp_decide_device_request_v2(text,text,uuid,boolean,text,text,boolean,text) from public, anon, authenticated;
revoke all on function public.mcp_poll_device_request_v2(text,text,text,text,text,text,boolean,uuid,text[],integer,integer) from public, anon, authenticated;
grant execute on function public.mcp_device_throttle(text,integer,integer) to service_role;
grant execute on function public.mcp_decide_device_request_v2(text,text,uuid,boolean,text,text,boolean,text) to service_role;
grant execute on function public.mcp_poll_device_request_v2(text,text,text,text,text,text,boolean,uuid,text[],integer,integer) to service_role;
