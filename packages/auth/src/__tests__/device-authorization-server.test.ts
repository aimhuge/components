import { afterEach, describe, expect, it, vi } from "vitest";
import {
  createDeviceAuthorizationServer, createDeviceReviewProof, verifyDevicePostOrigin, hashDeviceCredential,
  makeDeviceAuthorizationCredentials, normalizeDeviceUserCode, matchesDeviceTokenResource,
  type DeviceStore, type DeviceAuthorizationServerConfig, type DeviceRequestRecord, type DevicePollOutcome,
  type VerifiedDeviceSession,
} from "../server/device-authorization.js";
import { DEVICE_CODE_GRANT_TYPE } from "../device-authorization.js";

const issuer="https://app.example.test", resource=issuer+"/api/mcp", verification=issuer+"/device", clientId="mcp_"+"a".repeat(32);
const user="owner-one";
const config:DeviceAuthorizationServerConfig={issuer,resource,verificationUri:verification,scopes:["app:read","app:write"],defaultScopes:["app:read"],enabled:()=>true,
  refreshEnabled:()=>true,blockedOwnerId:()=>null,rateIdentity:()=>null,validateClientId:(id)=>/^mcp_[a-f0-9]{32}$/.test(id),refreshTokenPrefix:"rt_"};
const session:VerifiedDeviceSession={userId:user,claimsSubject:user,anonymous:false,aal:"aal2",mfaSatisfied:true,accountLabel:"owner@example.test"};
const okClient={id:clientId,name:"Test agent",deviceGrantEnabled:true};
const codes=makeDeviceAuthorizationCredentials();
const row=(extra:Partial<DeviceRequestRecord>={}):DeviceRequestRecord=>({deviceHash:codes.deviceHash,userHash:codes.userHash,clientId,resource,scope:"app:read",offline:false,status:"pending",expiresAt:new Date(Date.now()+600000).toISOString(),approvedUserId:null,...extra});
const req=(params:Record<string,string>,url=issuer+"/api/oauth/device")=>new Request(url,{method:"POST",headers:{"content-type":"application/x-www-form-urlencoded"},body:new URLSearchParams(params)});
const tokenReq=(extra:Record<string,string>={})=>req({grant_type:DEVICE_CODE_GRANT_TYPE,client_id:clientId,device_code:codes.deviceCode,resource,...extra},issuer+"/api/oauth/token");
const post=new Request(verification,{method:"POST",headers:{origin:issuer}});
function setup(overrides:Partial<DeviceAuthorizationServerConfig>={}, record:DeviceRequestRecord|null=row()) {
  const db=record;
  const store: DeviceStore={
    throttle:vi.fn().mockResolvedValue(true),findClient:vi.fn().mockResolvedValue(okClient),registerClient:vi.fn().mockResolvedValue(undefined),
    insertRequest:vi.fn().mockResolvedValue(undefined),findRequestByUserHash:vi.fn().mockResolvedValue(db),decideRequest:vi.fn().mockResolvedValue(true),
    pollAndConsume:vi.fn().mockResolvedValue({outcome:"authorization_pending"} satisfies DevicePollOutcome),
  };
  const readSession=vi.fn().mockResolvedValue(session),verifyDecisionCsrf=vi.fn().mockImplementation(async request=>request===undefined||verifyDevicePostOrigin(request,issuer));
  return {server:createDeviceAuthorizationServer({...config,...overrides},{store,readSession,verifyDecisionCsrf}),store,readSession,verifyDecisionCsrf};
}
afterEach(()=>vi.restoreAllMocks());

describe("device authorization server",()=>{
  it("creates independent credentials stored only as hashes",()=>{
    const next=makeDeviceAuthorizationCredentials();
    expect(next.deviceCode).toMatch(/^[a-f0-9]{64}$/);expect(next.userCode).toMatch(/^[0-9A-Z]{5}-[0-9A-Z]{5}$/);
    expect(hashDeviceCredential(next.deviceCode)).toBe(next.deviceHash);expect(hashDeviceCredential(normalizeDeviceUserCode(next.userCode)!)).toBe(next.userHash);
    expect(next.deviceCode).not.toBe(codes.deviceCode);expect(normalizeDeviceUserCode("O".repeat(10))).toBeNull();
  });
  it("registers only public device clients, bounded and rate limited",async()=>{
    const {server,store}=setup();
    const register=(body:object)=>server.registerDeviceClient(new Request(issuer+"/api/oauth/register",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify(body)}));
    const result=await register({client_name:"Reader",grant_types:[DEVICE_CODE_GRANT_TYPE],redirect_uris:[]});
    expect(result.status).toBe(201);const body=await result.json();expect(body.client_id).toMatch(/^mcp_/);expect(body.token_endpoint_auth_method).toBe("none");
    expect(store.registerClient).toHaveBeenCalledExactlyOnceWith({id:body.client_id,name:"Reader",deviceGrantEnabled:true});
    expect((await register({grant_types:[DEVICE_CODE_GRANT_TYPE],redirect_uris:["https://other.test"]})).status).toBe(400);
    expect((await register({grant_types:[DEVICE_CODE_GRANT_TYPE],token_endpoint_auth_method:"client_secret_post"})).status).toBe(400);
  });
  it("issues separate codes, canonical base scopes and no plaintext database data",async()=>{
    const {server,store}=setup();
    const result=await server.issue(req({client_id:clientId,scope:"app:write offline_access app:read",resource}));
    expect(result.status).toBe(200);expect(result.headers.get("cache-control")).toBe("no-store");const body=await result.json();
    expect(body.verification_uri).toBe(verification);expect(body.verification_uri_complete).toBe(verification+"?user_code="+body.user_code);
    expect(body.expires_in).toBe(600);expect(body.interval).toBe(5);
    expect(store.insertRequest).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({deviceHash:hashDeviceCredential(body.device_code),userHash:hashDeviceCredential(normalizeDeviceUserCode(body.user_code)!),scope:"app:read app:write",offline:true,resource,clientId}));
    expect(JSON.stringify(vi.mocked(store.insertRequest).mock.calls)).not.toContain(body.device_code);
  });
  it("fails closed on unsupported resource, duplicate scopes/ids, disabled offline/client, streamed-size cap, throttle",async()=>{
    const {server,store}=setup({refreshEnabled:()=>false});
    for(const input of <Record<string,string>[]>[{client_id:clientId,scope:"bad:scope"},{client_id:clientId,scope:"app:read app:read"},{client_id:clientId,scope:"app:read offline_access"},{client_id:clientId,resource:"https://other.test"}])expect((await server.issue(req(input))).status).toBe(400);
    const duplicate=new Request(issuer+"/device",{method:"POST",headers:{"content-type":"application/x-www-form-urlencoded"},body:`client_id=${clientId}&client_id=${clientId}`});
    expect((await server.issue(duplicate)).status).toBe(400);
    const large=new Request(issuer+"/device",{method:"POST",headers:{"content-type":"application/x-www-form-urlencoded"},body:"a".repeat(4097)});
    expect((await server.issue(large)).status).toBe(400);
    vi.mocked(store.findClient).mockResolvedValueOnce({...okClient,deviceGrantEnabled:false});expect((await server.issue(req({client_id:clientId}))).status).toBe(400);
    vi.mocked(store.throttle).mockResolvedValueOnce(false);expect((await server.issue(req({client_id:clientId}))).status).toBe(429);
    expect(store.insertRequest).not.toHaveBeenCalled();
  });
  it("requires current verified non-anonymous matching session, MFA and passkey-owner policy",async()=>{
    const {server,store,readSession}=setup({blockedOwnerId:()=>user});
    expect((await server.review(codes.userCode)).status).toBe("error");
    vi.mocked(readSession).mockResolvedValueOnce({...session,anonymous:true});expect((await server.review(codes.userCode)).status).toBe("sign_in_required");
    vi.mocked(readSession).mockResolvedValueOnce({...session,claimsSubject:"other"});expect((await server.review(codes.userCode)).status).toBe("sign_in_required");
    vi.mocked(readSession).mockResolvedValueOnce({...session,mfaSatisfied:false});expect(await server.review(codes.userCode)).toMatchObject({status:"error",code:"mfa_required"});
    expect(store.findRequestByUserHash).not.toHaveBeenCalled();
  });
  it("returns a pending review only with stored exact canonical policy and renewable AAL2",async()=>{
    const {server,store,readSession}=setup({},row({scope:"app:read app:write",offline:true}));
    vi.mocked(readSession).mockResolvedValueOnce({...session,aal:"aal1"});expect(await server.review(codes.userCode)).toMatchObject({status:"error",code:"renewable_requires_aal2"});
    const review=await server.review(codes.userCode);expect(review).toMatchObject({status:"pending",reviewed:{deviceHash:codes.deviceHash,userHash:codes.userHash,scope:"app:read app:write",viewerId:user}});
    vi.mocked(store.findRequestByUserHash).mockResolvedValueOnce(row({resource:"https://other.test/mcp"}));expect((await server.review(codes.userCode)).status).toBe("error");
  });
  it("native POST requires same origin, review proof, exact match and fresh session; bound object alone cannot authorize",async()=>{
    const {server,store,readSession}=setup();const review=await server.review(codes.userCode);if(review.status!=="pending")throw new Error("fixture");
    const proof=createDeviceReviewProof("a".repeat(32));const sign=proof.sign(review.reviewed);
    const input={userCode:codes.userCode,decision:"approve" as const,codeMatched:true,reviewProof:sign,verifyReviewProof:proof.verify};
    expect((await server.decide({...input,codeMatched:false},post)).status).toBe("error");
    expect((await server.decide({...input,reviewProof:undefined,reviewed:review.reviewed},post)).status).toBe("error");
    expect((await server.decide(input,new Request(verification,{method:"POST",headers:{origin:"https://evil.test"}}))).status).toBe("error");
    vi.mocked(readSession).mockResolvedValueOnce({...session,userId:"other",claimsSubject:"other"});expect((await server.decide(input,post)).status).toBe("error");
    vi.mocked(store.findRequestByUserHash).mockResolvedValueOnce(row({scope:"app:write"}));expect((await server.decide(input,post)).status).toBe("error");
    expect(store.decideRequest).not.toHaveBeenCalled();
    expect(await server.decide(input,post)).toEqual({status:"approved"});expect(store.decideRequest).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({userId:user,scope:"app:read",approve:true,deviceHash:codes.deviceHash,userHash:codes.userHash}));
  });
  it("denial need not attest; server-bound action still revalidates and CAS failure is expired",async()=>{
    const {server,store}=setup();const review=await server.review(codes.userCode);if(review.status!=="pending")throw new Error("fixture");
    const input={userCode:codes.userCode,decision:"deny" as const,codeMatched:false,reviewed:review.reviewed};
    expect(await server.decide(input)).toEqual({status:"denied"});
    vi.mocked(store.decideRequest).mockResolvedValueOnce(false);expect(await server.decide(input)).toEqual({status:"expired"});
  });
  it("durable consumed/approved status is visible only to the same approved account",async()=>{
    const {server,readSession,store}=setup({},row({status:"consumed",approvedUserId:user}));
    expect(await server.review(codes.userCode)).toEqual({status:"consumed",userCode:codes.userCode});
    vi.mocked(readSession).mockResolvedValueOnce({...session,userId:"other",claimsSubject:"other"});expect((await server.review(codes.userCode)).status).toBe("error");
    vi.mocked(store.findRequestByUserHash).mockResolvedValueOnce(row({status:"approved",approvedUserId:user,expiresAt:new Date(Date.now()-1).toISOString()}));expect((await server.review(codes.userCode)).status).toBe("error");
  });
  it("poll forwards only hashes and returns only an atomic successful mint",async()=>{
    const {server,store}=setup();
    expect(await (await server.exchange(tokenReq())).json()).toEqual({error:"authorization_pending"});
    for(const outcome of ["slow_down","expired_token","access_denied","invalid_grant"] as const){vi.mocked(store.pollAndConsume).mockResolvedValueOnce({outcome});expect(await (await server.exchange(tokenReq())).json()).toEqual({error:outcome});}
    vi.mocked(store.pollAndConsume).mockResolvedValueOnce({outcome:"ok",accessSeconds:3600,offlineGranted:true,scope:"app:read"});
    const result=await server.exchange(tokenReq());const body=await result.json();expect(result.status).toBe(200);expect(body.scope).toBe("app:read offline_access");expect(body.refresh_token).toMatch(/^rt_/);
    const last=vi.mocked(store.pollAndConsume).mock.calls.at(-1)?.[0];expect(last).toMatchObject({deviceHash:hashDeviceCredential(codes.deviceCode),resource,clientId,accessHash:hashDeviceCredential(body.access_token),refreshHash:hashDeviceCredential(body.refresh_token),supportedScopes:["app:read","app:write"]});
    expect(JSON.stringify(last)).not.toContain(body.access_token);expect(JSON.stringify(last)).not.toContain(body.refresh_token);
    vi.mocked(store.pollAndConsume).mockResolvedValueOnce({outcome:"ok",accessSeconds:10,offlineGranted:false,scope:"app:read"});expect((await server.exchange(tokenReq())).status).toBe(500);
  });
  it("rejects wrong resource, malformed body, scope changes and no-store on all token outcomes",async()=>{
    const {server,store}=setup();for(const input of <Record<string,string>[]>[{resource:"https://evil.test"},{scope:"app:write"},{device_code:"abc"}]){const result=await server.exchange(tokenReq(input));expect(result.status).toBe(400);expect(result.headers.get("cache-control")).toBe("no-store");}
    expect(store.pollAndConsume).not.toHaveBeenCalled();
  });
  it("does not expose raw errors, and disabled service performs no DB calls",async()=>{
    const {server,store}=setup();vi.mocked(store.pollAndConsume).mockRejectedValueOnce(new Error("PRIVATE"));expect(await (await server.exchange(tokenReq())).json()).toEqual({error:"server_error"});
    const off=setup({enabled:()=>false});expect((await off.server.issue(req({client_id:clientId}))).status).toBe(400);expect(off.store.throttle).not.toHaveBeenCalled();
    expect(off.server.discoveryMetadata(issuer+"/api/device")).not.toHaveProperty("device_authorization_endpoint");
  });
  it("requires exact audience for device tokens (legacy non-device tokens still handled by app)",()=>{
    expect(matchesDeviceTokenResource(resource,resource)).toBe(true);expect(matchesDeviceTokenResource(resource,undefined)).toBe(false);expect(matchesDeviceTokenResource(resource,"https://evil.test")).toBe(false);
    expect(matchesDeviceTokenResource(null,undefined)).toBe(true);
  });
});
