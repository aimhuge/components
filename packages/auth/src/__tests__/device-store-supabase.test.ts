import { describe,expect,it,vi } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
import { createSupabaseDeviceStore } from "../server/device-store-supabase.js";
import type { DevicePollInput, DeviceRequestDecision } from "../server/device-authorization.js";

const resource="https://app.test/api/mcp", clientId="client-one", hash="a".repeat(64);
const decision:DeviceRequestDecision={deviceHash:hash,userHash:"b".repeat(64),clientId,resource,scope:"app:read",offline:false,userId:"owner",approve:true};
const poll:DevicePollInput={deviceHash:hash,clientId,resource,accessHash:"c".repeat(64),grantHash:"d".repeat(64),refreshHash:"e".repeat(64),refreshEnabled:true,blockedOwnerId:null,supportedScopes:["app:read"],accessSeconds:2592000,renewableAccessSeconds:3600};
function setup(){
  const table={select:vi.fn(),eq:vi.fn(),maybeSingle:vi.fn(),insert:vi.fn(),lt:vi.fn(),order:vi.fn(),limit:vi.fn(),delete:vi.fn(),in:vi.fn()};
  for(const key of ["select","eq","lt","order","delete"] as const)table[key].mockReturnValue(table);
  const rpc=vi.fn(),from=vi.fn().mockReturnValue(table);
  return {rpc,from,table,service:{rpc,from} as unknown as SupabaseClient};
}
describe("Supabase device store contract",()=>{
  it("maps v2 CAS with exact scope and all bound request fields",async()=>{
    const {service,rpc}=setup();rpc.mockResolvedValue({data:true,error:null});
    expect(await createSupabaseDeviceStore(service).decideRequest(decision)).toBe(true);
    expect(rpc).toHaveBeenCalledExactlyOnceWith("mcp_decide_device_request_v2",{p_device:hash,p_user_hash:decision.userHash,p_user:decision.userId,p_approve:true,p_client:clientId,p_resource:resource,p_offline:false,p_scope:"app:read"});
  });
  it("maps transactional poll hashes, current policy and returned scope",async()=>{
    const {service,rpc}=setup();rpc.mockResolvedValue({data:[{outcome:"ok",access_seconds:2592000,offline_granted:false,issued_scope:"app:read"}],error:null});
    expect(await createSupabaseDeviceStore(service).pollAndConsume(poll)).toEqual({outcome:"ok",scope:"app:read",accessSeconds:2592000,offlineGranted:false});
    expect(rpc).toHaveBeenCalledExactlyOnceWith("mcp_poll_device_request_v2",{p_device:hash,p_client:clientId,p_resource:resource,p_access_hash:poll.accessHash,p_grant_hash:poll.grantHash,p_refresh_hash:poll.refreshHash,p_refresh_enabled:true,p_blocked_owner:null,p_supported_scopes:["app:read"],p_access_seconds:2592000,p_renewable_seconds:3600});
  });
  it("maps legacy fixed scope RPCs safely without sending new parameters",async()=>{
    const {service,rpc,table}=setup();table.maybeSingle.mockResolvedValue({data:{device_grant_enabled:true},error:null});
    const store=createSupabaseDeviceStore(service,{legacyScope:"app:read"});rpc.mockResolvedValueOnce({data:true,error:null}).mockResolvedValueOnce({data:[{outcome:"ok",access_seconds:2592000,offline_granted:false}],error:null});
    expect(await store.decideRequest(decision)).toBe(true);
    expect(rpc.mock.calls[0]?.[0]).toBe("mcp_decide_device_request");expect(rpc.mock.calls[0]?.[1]).not.toHaveProperty("p_scope");
    expect(await store.pollAndConsume(poll)).toMatchObject({outcome:"ok",scope:"app:read"});
    expect(rpc.mock.calls[1]?.[0]).toBe("mcp_poll_device_request");expect(rpc.mock.calls[1]?.[1]).not.toHaveProperty("p_supported_scopes");
    await expect(store.pollAndConsume({...poll,supportedScopes:["app:read","app:write"]})).rejects.toThrow("Device store unavailable");
    expect(await store.decideRequest({...decision,scope:"app:write"})).toBe(false);
  });
  it("fails closed on malformed RPC or sensitive database errors",async()=>{
    const {service,rpc}=setup();rpc.mockResolvedValueOnce({data:"yes",error:null}).mockResolvedValueOnce({data:null,error:{message:"SECRET"}});
    const store=createSupabaseDeviceStore(service);await expect(store.throttle("k",1,600)).rejects.toThrow("Device store unavailable");
    await expect(store.pollAndConsume(poll)).rejects.toThrow("Device store unavailable");
  });
});
