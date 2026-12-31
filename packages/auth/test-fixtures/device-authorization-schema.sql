-- DISPOSABLE TEST DATABASE ONLY. Minimal app-owned token schema for adapter tests.
create role anon;
create role authenticated;
create role service_role;
create schema auth;
create table auth.users(id uuid primary key);
create table public.mcp_clients(client_id text primary key,client_name text not null,redirect_uris text[] not null);
create table public.mcp_access_tokens(token_hash text primary key,client_id text references public.mcp_clients(client_id),user_id uuid references auth.users(id),scope text,expires_at timestamptz);
create table public.test_refresh_family(grant_hash text primary key,access_hash text,refresh_hash text,client_id text,user_id uuid,scope text,resource text);
-- Fixture-only token mint adapter. Production owns actual rotate/reuse/revoke implementation.
create function public.start_mcp_oauth_grant(p_grant text,p_access text,p_refresh text,p_client text,p_user uuid,p_scope text,p_resource text)
returns void language plpgsql set search_path='' as $$
begin
  insert into public.mcp_access_tokens(token_hash,client_id,user_id,scope,expires_at,device_resource) values(p_access,p_client,p_user,p_scope,clock_timestamp()+interval '1 hour',p_resource);
  insert into public.test_refresh_family values(p_grant,p_access,p_refresh,p_client,p_user,p_scope,p_resource);
end; $$;
