-- DISPOSABLE TEST DATABASE ONLY; run schema, migration, then these checks.
insert into auth.users values ('00000000-0000-0000-0000-000000000001'),('00000000-0000-0000-0000-000000000002');
insert into public.mcp_clients(client_id,client_name,redirect_uris,device_grant_enabled) values ('client-one','One',array[]::text[],true),('client-two','Two',array[]::text[],true),('disabled','Disabled',array[]::text[],false);
do $$
declare
  s text; a integer; f boolean; issued text; t integer;
  u uuid := '00000000-0000-0000-0000-000000000001';
  target text := 'https://app.example.test/api/mcp';
  allowed text[] := array['app:read','app:write'];
  d text := repeat('a',64); h text := repeat('b',64); at text := repeat('c',64); gt text := repeat('d',64); rt text := repeat('e',64);
begin
  if has_table_privilege('anon','public.mcp_device_requests','select') or has_table_privilege('authenticated','public.mcp_device_rates','select') or has_function_privilege('authenticated','public.mcp_poll_device_request_v2(text,text,text,text,text,text,boolean,uuid,text[],integer,integer)','execute') then raise exception 'public access'; end if;
  if not public.mcp_device_throttle('test',2,600) or not public.mcp_device_throttle('test',2,600) or public.mcp_device_throttle('test',2,600) then raise exception 'throttle exceeded'; end if;
  insert into public.mcp_device_requests(device_hash,user_hash,client_id,resource,scope,next_poll_at) values(d,h,'client-one',target,'app:read app:write',clock_timestamp()-interval '1 second');
  select outcome into s from public.mcp_poll_device_request_v2(d,'client-two',target,at,gt,rt,false,null,allowed,2592000,3600); if s<>'invalid_grant' then raise exception 'wrong client: %',s; end if;
  select outcome into s from public.mcp_poll_device_request_v2(d,'client-one','https://wrong.test',at,gt,rt,false,null,allowed,2592000,3600); if s<>'invalid_grant' then raise exception 'wrong resource: %',s; end if;
  select outcome into s from public.mcp_poll_device_request_v2(d,'client-one',target,at,gt,rt,false,null,allowed,2592000,3600); if s<>'authorization_pending' then raise exception 'pending: %',s; end if;
  select outcome into s from public.mcp_poll_device_request_v2(d,'client-one',target,at,gt,rt,false,null,allowed,2592000,3600);
  select poll_interval into t from public.mcp_device_requests where device_hash=d; if s<>'slow_down' or t<>10 then raise exception 'slowdown: %, %',s,t; end if;
  if public.mcp_decide_device_request_v2(d,h,u,true,'client-one',target,false,'app:read') then raise exception 'scope substitution'; end if;
  if public.mcp_decide_device_request_v2(d,repeat('1',64),u,true,'client-one',target,false,'app:read app:write') then raise exception 'user-code substitution'; end if;
  if not public.mcp_decide_device_request_v2(d,h,u,true,'client-one',target,false,'app:read app:write') then raise exception 'approval failed'; end if;
  if public.mcp_decide_device_request_v2(d,h,'00000000-0000-0000-0000-000000000002',true,'client-one',target,false,'app:read app:write') then raise exception 'decision replay'; end if;
  update public.mcp_device_requests set next_poll_at=clock_timestamp()-interval '1 second' where device_hash=d;
  select outcome,access_seconds,offline_granted,issued_scope into s,a,f,issued from public.mcp_poll_device_request_v2(d,'client-one',target,at,gt,rt,false,null,allowed,2592000,3600);
  if s<>'ok' or a<>2592000 or f or issued<>'app:read app:write' then raise exception 'mint: %, %, %, %',s,a,f,issued; end if;
  if not exists(select 1 from public.mcp_access_tokens where token_hash=at and user_id=u and device_resource=target and scope=issued) then raise exception 'audience/scope binding'; end if;
  select outcome into s from public.mcp_poll_device_request_v2(d,'client-one',target,repeat('1',64),gt,rt,false,null,allowed,2592000,3600); if s<>'invalid_grant' then raise exception 'replay: %',s; end if;
  d:=repeat('2',64);h:=repeat('3',64);
  insert into public.mcp_device_requests(device_hash,user_hash,client_id,resource,scope,next_poll_at) values(d,h,'client-one',target,'app:read',clock_timestamp()-interval '1 second');
  if not public.mcp_decide_device_request_v2(d,h,u,false,'client-one',target,false,'app:read') then raise exception 'deny failed'; end if;
  select outcome into s from public.mcp_poll_device_request_v2(d,'client-one',target,at,gt,rt,false,null,allowed,2592000,3600); if s<>'access_denied' then raise exception 'deny poll: %',s; end if;
  -- Disabled client cannot decide or mint.
  d:=repeat('4',64);h:=repeat('5',64);
  insert into public.mcp_device_requests(device_hash,user_hash,client_id,resource,scope,next_poll_at) values(d,h,'disabled',target,'app:read',clock_timestamp()-interval '1 second');
  if public.mcp_decide_device_request_v2(d,h,u,true,'disabled',target,false,'app:read') then raise exception 'disabled decision'; end if;
  select outcome into s from public.mcp_poll_device_request_v2(d,'disabled',target,at,gt,rt,false,null,allowed,2592000,3600); if s<>'invalid_grant' then raise exception 'disabled poll: %',s; end if;
  d:=repeat('6',64);h:=repeat('7',64);
  insert into public.mcp_device_requests(device_hash,user_hash,client_id,resource,scope,expires_at) values(d,h,'client-one',target,'app:read',clock_timestamp()-interval '1 second');
  if public.mcp_decide_device_request_v2(d,h,u,true,'client-one',target,false,'app:read') then raise exception 'expired decision'; end if;
  select outcome into s from public.mcp_poll_device_request_v2(d,'client-one',target,at,gt,rt,false,null,allowed,2592000,3600); if s<>'expired_token' then raise exception 'expired poll: %',s; end if;
  d:=repeat('8',64);h:=repeat('9',64);
  insert into public.mcp_device_requests(device_hash,user_hash,client_id,resource,scope,offline,next_poll_at) values(d,h,'client-one',target,'app:read',true,clock_timestamp()-interval '1 second');
  if not public.mcp_decide_device_request_v2(d,h,u,true,'client-one',target,true,'app:read') then raise exception 'renew approval'; end if;
  select outcome into s from public.mcp_poll_device_request_v2(d,'client-one',target,at,gt,rt,false,null,allowed,2592000,3600); if s<>'access_denied' then raise exception 'refresh off: %',s; end if;
  select outcome into s from public.mcp_poll_device_request_v2(d,'client-one',target,at,gt,rt,true,null,allowed,2592000,3600); if s<>'access_denied' then raise exception 'denial not terminal: %',s; end if;
  d:=repeat('10',32);h:=repeat('11',32);at:=repeat('12',32);gt:=repeat('13',32);rt:=repeat('14',32);
  insert into public.mcp_device_requests(device_hash,user_hash,client_id,resource,scope,offline,next_poll_at) values(d,h,'client-one',target,'app:read',true,clock_timestamp()-interval '1 second');
  if not public.mcp_decide_device_request_v2(d,h,u,true,'client-one',target,true,'app:read') then raise exception 'pilot approval fixture'; end if;
  select outcome into s from public.mcp_poll_device_request_v2(d,'client-one',target,at,gt,rt,true,u,allowed,2592000,3600); if s<>'access_denied' then raise exception 'pilot bypass: %',s; end if;
  d:=repeat('20',32);h:=repeat('21',32);
  insert into public.mcp_device_requests(device_hash,user_hash,client_id,resource,scope,offline,next_poll_at) values(d,h,'client-one',target,'app:read',true,clock_timestamp()-interval '1 second');
  if not public.mcp_decide_device_request_v2(d,h,u,true,'client-one',target,true,'app:read') then raise exception 'renewable approval'; end if;
  select outcome,access_seconds,offline_granted,issued_scope into s,a,f,issued from public.mcp_poll_device_request_v2(d,'client-one',target,at,gt,rt,true,null,allowed,2592000,3600);
  if s<>'ok' or a<>3600 or not f or issued<>'app:read' or not exists(select 1 from public.test_refresh_family where grant_hash=gt and access_hash=at and refresh_hash=rt and resource=target) then raise exception 'renewable fixture mapping'; end if;
  -- Scope removed after approval is denied; mint failure must not consume.
  d:=repeat('30',32);h:=repeat('31',32);
  insert into public.mcp_device_requests(device_hash,user_hash,client_id,resource,scope,next_poll_at) values(d,h,'client-one',target,'app:write',clock_timestamp()-interval '1 second');
  if not public.mcp_decide_device_request_v2(d,h,u,true,'client-one',target,false,'app:write') then raise exception 'scope removal fixture'; end if;
  select outcome into s from public.mcp_poll_device_request_v2(d,'client-one',target,at,gt,rt,false,null,array['app:read'],2592000,3600); if s<>'access_denied' then raise exception 'removed scope: %',s; end if;
  d:=repeat('40',32);h:=repeat('41',32);
  insert into public.mcp_device_requests(device_hash,user_hash,client_id,resource,scope,next_poll_at) values(d,h,'client-one',target,'app:read',clock_timestamp()-interval '1 second');
  if not public.mcp_decide_device_request_v2(d,h,u,true,'client-one',target,false,'app:read') then raise exception 'mint failure fixture'; end if;
  begin
    perform public.mcp_poll_device_request_v2(d,'client-one',target,at,gt,rt,false,null,allowed,2592000,3600);
    raise exception 'expected duplicate token hash';
  exception when unique_violation then null;
  end;
  if not exists(select 1 from public.mcp_device_requests where device_hash=d and status='approved' and consumed_at is null) then raise exception 'failed mint consumed request'; end if;
end;
$$;
