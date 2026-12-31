import { createHash, createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { DEVICE_CODE_GRANT_TYPE } from "../device-authorization.js";

export const DEVICE_AUTH_TTL_SECONDS = 600;
export const DEVICE_AUTH_INTERVAL_SECONDS = 5;
export const DEVICE_AUTH_OFFLINE_SCOPE = "offline_access";
const alphabet = "0123456789ABCDEFGHJKMNPQRSTVWXYZ";
const hashPattern = /^[a-f0-9]{64}$/;
const deviceCodePattern = /^[a-f0-9]{64}$/;
const genericClientPattern = /^[A-Za-z0-9._~-]{1,200}$/;
const scopePattern = /^[\x21\x23-\x5B\x5D-\x7E]+$/;

export function hashDeviceCredential(value: string): string {
  return createHash("sha256").update(value).digest("hex");
}
export function normalizeDeviceUserCode(value: unknown): string | null {
  if (typeof value !== "string" || value.length > 32) return null;
  const normalized = value.toUpperCase().replace(/[\s-]/g, "");
  return /^[0-9ABCDEFGHJKMNPQRSTVWXYZ]{10}$/.test(normalized) ? normalized : null;
}
export function formatDeviceUserCode(normalized: string): string {
  if (!normalizeDeviceUserCode(normalized)) throw new Error("Invalid user code");
  const code = normalizeDeviceUserCode(normalized)!;
  return `${code.slice(0, 5)}-${code.slice(5)}`;
}
/** Private machine entropy: 256 bits. Separate 50-bit human code. Hash before storage. */
export function makeDeviceAuthorizationCredentials() {
  const deviceCode = randomBytes(32).toString("hex");
  const normalized = Array.from(randomBytes(10), (v) => alphabet[v & 31]).join("");
  return { deviceCode, userCode: formatDeviceUserCode(normalized), deviceHash: hashDeviceCredential(deviceCode), userHash: hashDeviceCredential(normalized) };
}

export type DeviceAuthorizationServerConfig = {
  /** Fixed canonical HTTPS identity; never build these URLs from an untrusted Host header. */
  issuer: string;
  resource: string;
  verificationUri: string;
  scopes: readonly string[];
  defaultScopes: readonly string[];
  enabled: () => boolean;
  refreshEnabled?: () => boolean;
  /** Owner/pilot policy: no device route may bypass passkey enrollment. */
  blockedOwnerId?: () => string | null;
  validateClientId?: (id: string) => boolean;
  accessTokenPrefix?: string;
  refreshTokenPrefix?: string;
  accessSeconds?: number;
  renewableAccessSeconds?: number;
  /** App-specific trusted edge identity; missing identity shares a bucket. Never trust arbitrary client forwarding headers. */
  rateIdentity: (request: Request) => string | null;
  rates?: Partial<Record<DeviceRateName, number>>;
};
export type DeviceRateName = "register" | "registerGlobal" | "issue" | "issueGlobal" | "issueClient" | "review" | "reviewGlobal" | "decide" | "decideGlobal" | "poll" | "pollGlobal";
const defaultRates: Record<DeviceRateName, number> = {
  register: 20, registerGlobal: 300, issue: 20, issueGlobal: 300, issueClient: 10,
  review: 15, reviewGlobal: 300, decide: 15, decideGlobal: 300, poll: 600, pollGlobal: 5000,
};
export type DeviceClient = { id: string; name: string; deviceGrantEnabled: boolean };
export type DeviceRequestStatus = "pending" | "approved" | "denied" | "consumed";
export type DeviceRequestRecord = {
  deviceHash: string;
  userHash: string;
  clientId: string;
  resource: string;
  /** Canonical space-joined base scopes, excluding offline_access. */
  scope: string;
  offline: boolean;
  status: DeviceRequestStatus;
  expiresAt: string;
  approvedUserId: string | null;
};
export type DeviceRequestInsert = Omit<DeviceRequestRecord, "status" | "approvedUserId"> & {
  pollIntervalSeconds: number;
  nextPollAt: string;
};
export type DeviceRequestDecision = {
  deviceHash: string;
  userHash: string;
  clientId: string;
  resource: string;
  scope: string;
  offline: boolean;
  userId: string;
  approve: boolean;
};
export type DevicePollFailure = "invalid_grant" | "expired_token" | "access_denied" | "authorization_pending" | "slow_down";
export type DevicePollOutcome = { outcome: DevicePollFailure } | {
  outcome: "ok";
  accessSeconds: number;
  offlineGranted: boolean;
  scope: string;
};
export type DevicePollInput = {
  deviceHash: string;
  clientId: string;
  resource: string;
  accessHash: string;
  grantHash: string;
  refreshHash: string;
  refreshEnabled: boolean;
  blockedOwnerId: string | null;
  supportedScopes: readonly string[];
  accessSeconds: number;
  renewableAccessSeconds: number;
};
export type DeviceStore = {
  /** Service-role only, atomic counters shared across all instances. */
  throttle(key: string, limit: number, windowSeconds: number): Promise<boolean>;
  findClient(clientId: string): Promise<DeviceClient | null>;
  /** Optional device-only public-client registration. Must create a unique client, never attach to existing credentials. */
  registerClient?(client: DeviceClient): Promise<void>;
  /** Persist no plaintext machine or human code. Collision must fail rather than replace an existing request. */
  insertRequest(request: DeviceRequestInsert): Promise<void>;
  findRequestByUserHash(userHash: string): Promise<DeviceRequestRecord | null>;
  /** Atomic CAS: bind both hashes, user, exact client/resource/scope/offline, pending+unexpired. Check client still enabled. */
  decideRequest(decision: DeviceRequestDecision): Promise<boolean>;
  /** Atomic row lock, expiry, owner policy, interval, client/scope/audience checks; mint hashes and consume together. */
  pollAndConsume(input: DevicePollInput): Promise<DevicePollOutcome>;
  /** Optional bounded cleanup, never a full scan. */
  pruneExpired?(before: string, limit: number): Promise<void>;
};
export type VerifiedDeviceSession = {
  userId: string;
  /** The independently verified JWT subject; must match userId. */
  claimsSubject: string;
  anonymous: boolean;
  aal: "aal1" | "aal2";
  /** App MFA policy, including its enrollment requirement; false means deny all consent. */
  mfaSatisfied: boolean;
  accountLabel?: string;
};
export type DeviceAuthorizationServerDeps = {
  store: DeviceStore;
  /** Re-read the verified session from cookies/claims on every review AND decision. Never decode an unverified JWT. */
  readSession(request?: Request): Promise<VerifiedDeviceSession | null>;
  /** Required fail-closed decision gate. Verify exact origin/CSRF or framework-protected immutable bound server action. */
  verifyDecisionCsrf(request?: Request): Promise<boolean>;
};
export type DeviceReviewedRequest = {
  deviceHash: string;
  userHash: string;
  clientId: string;
  resource: string;
  scope: string;
  offline: boolean;
  expiresAt: string;
  viewerId: string;
};
export type DeviceReviewResult =
  | { status: "pending"; reviewed: DeviceReviewedRequest; userCode: string; clientName: string; accountLabel?: string }
  | { status: "approved" | "consumed"; userCode: string }
  | { status: "sign_in_required"; userCode: string }
  | { status: "error"; code: DeviceReviewError; message: string };
export type DeviceReviewError = "unavailable" | "invalid_code" | "mfa_required" | "passkey_required" | "rate_limited" | "renewable_requires_aal2" | "client_unavailable";
export type DeviceServerDecision = {status:"approved"|"denied"|"expired"} | {status:"error";message:string};
export type DeviceDecisionInput = {
  userCode: string;
  decision: "approve" | "deny";
  codeMatched: boolean;
  /** One of: immutable server-bound review or signed proof from an ordinary POST form. */
  reviewed?: DeviceReviewedRequest;
  reviewProof?: string;
  verifyReviewProof?: (reviewed: DeviceReviewedRequest, proof: string) => boolean;
};

function canonicalUrl(value: string): string {
  const url = new URL(value);
  if (url.protocol !== "https:" || url.username || url.password || url.hash || url.search) throw new Error("Device authorization requires canonical HTTPS URLs");
  return url.href;
}
function sortedScopes(scopes: readonly string[]): string[] { return [...new Set(scopes)].sort(); }
function validScope(value: string) { return scopePattern.test(value) && value !== DEVICE_AUTH_OFFLINE_SCOPE; }
function scopeString(value: string, allowed: readonly string[]): string | null {
  if (!value || value.length > 2048) return null;
  const tokens = value.split(" ");
  if (!tokens.length || new Set(tokens).size !== tokens.length || tokens.some(s => !allowed.includes(s))) return null;
  return sortedScopes(tokens).join(" ");
}
function prefix(value: string): string {
  if (!/^[a-zA-Z0-9_-]{0,32}$/.test(value)) throw new Error("Invalid token prefix");
  return value;
}
function response(body: object, status = 200): Response {
  return Response.json(body, { status, headers: { "Cache-Control": "no-store", Pragma: "no-cache" } });
}
function error(code: string, status = 400) { return response({ error: code }, status); }
async function readBody(request: Request, expectedType: string): Promise<string | null> {
  if (request.method !== "POST" || request.headers.get("content-type")?.split(";")[0]?.trim().toLowerCase() !== expectedType) return null;
  // Bound streamed bodies before decoding; Content-Length is advisory only.
  if (Number(request.headers.get("content-length")) > 4096 || !request.body) return null;
  const reader = request.body.getReader();
  const decoder = new TextDecoder("utf-8", {fatal:true});
  let size = 0, text = "";
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) return text + decoder.decode();
      size += value.byteLength;
      if (size > 4096) { await reader.cancel(); return null; }
      text += decoder.decode(value, { stream:true });
    }
  } catch { return null; }
  finally { reader.releaseLock(); }
}
function unique(params: URLSearchParams, key: string, required = true): string | null | undefined {
  const values = params.getAll(key);
  if (values.length === 0 && !required) return undefined;
  if (values.length !== 1 || !values[0]) return null;
  return values[0];
}
function verified(session: VerifiedDeviceSession | null): session is VerifiedDeviceSession {
  return !!session && !!session.userId && session.claimsSubject === session.userId && session.anonymous === false && (session.aal === "aal1" || session.aal === "aal2");
}
function sameReview(a: DeviceReviewedRequest, b: DeviceReviewedRequest): boolean {
  return a.deviceHash === b.deviceHash && a.userHash === b.userHash && a.clientId === b.clientId && a.resource === b.resource &&
    a.scope === b.scope && a.offline === b.offline && a.viewerId === b.viewerId && a.expiresAt === b.expiresAt;
}
/** No browser-visible machine hash or request details required: the signature binds the complete server-resolved review. */
export function createDeviceReviewProof(secret: string | Uint8Array) {
  if ((typeof secret === "string" ? Buffer.byteLength(secret) : secret.byteLength) < 32) throw new Error("Device review signing secret requires at least 32 bytes");
  const sign = (reviewed: DeviceReviewedRequest) => createHmac("sha256",secret)
    .update(JSON.stringify(["aimhuge-device-review-v1",reviewed.deviceHash,reviewed.userHash,reviewed.clientId,reviewed.resource,reviewed.scope,reviewed.offline,reviewed.expiresAt,reviewed.viewerId]))
    .digest("hex");
  return {
    sign,
    verify(reviewed: DeviceReviewedRequest, proof: string) {
      return hashPattern.test(proof) && timingSafeEqual(Buffer.from(proof,"hex"),Buffer.from(sign(reviewed),"hex"));
    },
  };
}
/** Exact-origin check for plain native POST forms. Pair with a server-bound review or signed proof. */
export function verifyDevicePostOrigin(request: Request | undefined, issuer: string): boolean {
  if (!request || request.method !== "POST") return false;
  try { return request.headers.get("origin") === new URL(canonicalUrl(issuer)).origin && new URL(request.url).origin === new URL(issuer).origin; }
  catch { return false; }
}
/** Restrict an already-verified device token to its canonical audience. Applications must also enforce scope and credential-mint restrictions. */
export function matchesDeviceTokenResource(deviceResource: string | null | undefined, expectedResource: string | null | undefined): boolean {
  return !deviceResource || (!!expectedResource && deviceResource === expectedResource);
}

/** Framework-neutral server, with app-owned authentication and transactional storage. */
export function createDeviceAuthorizationServer(config: DeviceAuthorizationServerConfig, deps: DeviceAuthorizationServerDeps) {
  const issuer = canonicalUrl(config.issuer), resource = canonicalUrl(config.resource), verification = canonicalUrl(config.verificationUri);
  if (new URL(issuer).origin !== new URL(resource).origin || new URL(issuer).origin !== new URL(verification).origin) throw new Error("Device endpoints must use the canonical issuer origin");
  const scopes = sortedScopes(config.scopes), defaults = sortedScopes(config.defaultScopes);
  if (!scopes.length || !defaults.length || scopes.some(s => !validScope(s)) || defaults.some(s=>!scopes.includes(s))) throw new Error("Invalid device scope policy");
  const rates = {...defaultRates,...config.rates};
  if (Object.values(rates).some(n => !Number.isInteger(n) || n < 1 || n > 10000)) throw new Error("Invalid device rate limits");
  const accessSeconds = config.accessSeconds ?? 2592000, renewableAccessSeconds = config.renewableAccessSeconds ?? 3600;
  if (![accessSeconds,renewableAccessSeconds].every(n=>Number.isInteger(n)&&n>0&&n<=2592000)) throw new Error("Invalid access lifetime");
  const accessPrefix = prefix(config.accessTokenPrefix ?? ""), refreshPrefix = prefix(config.refreshTokenPrefix ?? "refresh_");
  const refreshEnabled = () => config.refreshEnabled?.() === true;
  const blockedOwner = () => config.blockedOwnerId?.() ?? null;
  const clientValid = (id: string) => genericClientPattern.test(id) && (config.validateClientId?.(id) ?? true);
  const throttle = async (key: string, limit: DeviceRateName) => (await deps.store.throttle(key,rates[limit],600)) === true;
  const ipKey = (request: Request, action: string) => action+":"+hashDeviceCredential((config.rateIdentity(request) ?? "unknown").slice(0,128));
  const exactResource = (params: URLSearchParams) => {
    const value = unique(params,"resource",false);
    return value === undefined || value === resource ? resource : null;
  };
  const reviewError = (code: DeviceReviewError, message: string): DeviceReviewResult => ({status:"error",code,message});
  const fail = (message:string):DeviceServerDecision => ({status:"error",message});

  function requestedScope(params: URLSearchParams) {
    const raw = unique(params,"scope",false);
    if (raw === null) return null;
    const tokens = (raw ?? defaults.join(" ")).split(" ");
    const offline = tokens.includes(DEVICE_AUTH_OFFLINE_SCOPE);
    if (new Set(tokens).size !== tokens.length || (offline && !refreshEnabled())) return null;
    const scope = scopeString(tokens.filter(s=>s!==DEVICE_AUTH_OFFLINE_SCOPE).join(" "),scopes);
    return scope ? {scope,offline} : null;
  }
  function reviewedRecord(row:DeviceRequestRecord,viewerId:string):DeviceReviewedRequest {
    return {deviceHash:row.deviceHash,userHash:row.userHash,clientId:row.clientId,resource:row.resource,scope:row.scope,offline:row.offline,expiresAt:row.expiresAt,viewerId};
  }
  function rowValid(row: DeviceRequestRecord) {
    return hashPattern.test(row.deviceHash) && hashPattern.test(row.userHash) && clientValid(row.clientId) && row.resource === resource && scopeString(row.scope,scopes) === row.scope && typeof row.offline === "boolean" && Number.isFinite(Date.parse(row.expiresAt));
  }

  async function issue(request:Request):Promise<Response> {
    if (config.enabled() !== true) return error("unsupported_grant_type");
    try {
      const body = await readBody(request,"application/x-www-form-urlencoded");
      if (body === null) return error("invalid_request");
      if (!await throttle(ipKey(request,"issue"),"issue") || !await throttle("issue:global","issueGlobal")) return error("temporarily_unavailable",429);
      const params = new URLSearchParams(body), clientId = unique(params,"client_id"), target = exactResource(params), requested = requestedScope(params);
      if (!clientId || !clientValid(clientId) || !target || !requested || params.has("client_secret")) return error("invalid_request");
      const client = await deps.store.findClient(clientId);
      if (client?.deviceGrantEnabled !== true || client.id !== clientId) return error("invalid_client");
      if (!await throttle("issue:client:"+hashDeviceCredential(clientId),"issueClient")) return error("temporarily_unavailable",429);
      if (deps.store.pruneExpired) await deps.store.pruneExpired(new Date(Date.now()-86400000).toISOString(),50);
      const codes = makeDeviceAuthorizationCredentials(), now = Date.now();
      await deps.store.insertRequest({deviceHash:codes.deviceHash,userHash:codes.userHash,clientId,resource:target,scope:requested.scope,offline:requested.offline,
        expiresAt:new Date(now+DEVICE_AUTH_TTL_SECONDS*1000).toISOString(),pollIntervalSeconds:DEVICE_AUTH_INTERVAL_SECONDS,nextPollAt:new Date(now+DEVICE_AUTH_INTERVAL_SECONDS*1000).toISOString()});
      const complete=new URL(verification);complete.searchParams.set("user_code",codes.userCode);
      return response({device_code:codes.deviceCode,user_code:codes.userCode,verification_uri:verification,verification_uri_complete:complete.href,expires_in:DEVICE_AUTH_TTL_SECONDS,interval:DEVICE_AUTH_INTERVAL_SECONDS});
    } catch { return error("server_error",500); }
  }

  async function registerDeviceClient(request:Request):Promise<Response> {
    if (config.enabled() !== true || !deps.store.registerClient) return error("invalid_client_metadata");
    try {
      const body = await readBody(request,"application/json");
      if (body === null) return error("invalid_request");
      if (!await throttle(ipKey(request,"register"),"register") || !await throttle("register:global","registerGlobal")) return error("temporarily_unavailable",429);
      let parsed: unknown; try { parsed=JSON.parse(body); } catch { return error("invalid_request"); }
      if (typeof parsed !== "object" || !parsed || Array.isArray(parsed)) return error("invalid_client_metadata");
      const obj = parsed as Record<string,unknown>;
      if (!Array.isArray(obj.grant_types) || obj.grant_types.length!==1 || obj.grant_types[0] !== DEVICE_CODE_GRANT_TYPE ||
        (obj.redirect_uris!==undefined && (!Array.isArray(obj.redirect_uris) || obj.redirect_uris.length!==0)) ||
        (obj.token_endpoint_auth_method!==undefined && obj.token_endpoint_auth_method!=="none") || obj.client_secret!==undefined ||
        (obj.response_types!==undefined && (!Array.isArray(obj.response_types) || obj.response_types.length!==0)) ||
        (obj.client_name!==undefined && typeof obj.client_name!=="string")) return error("invalid_client_metadata");
      const name=(typeof obj.client_name==="string"?obj.client_name.trim().slice(0,120):"") || "Unnamed device client";
      // Existing MCP clients use this random public id format; configurable validators may narrow it.
      const id="mcp_"+randomBytes(16).toString("hex");
      if (!clientValid(id)) return error("server_error",500);
      await deps.store.registerClient({id,name,deviceGrantEnabled:true});
      return response({client_id:id,client_name:name,redirect_uris:[],token_endpoint_auth_method:"none",grant_types:[DEVICE_CODE_GRANT_TYPE],response_types:[]},201);
    } catch { return error("server_error",500); }
  }
  /** For an app's existing mixed DCR route; call before creating a device-enabled client. */
  async function allowDeviceRegistration(request:Request) {
    return config.enabled() === true && await throttle(ipKey(request,"register"),"register") && await throttle("register:global","registerGlobal");
  }

  async function exchangeParams(request:Request, params:URLSearchParams, bodyRequest:boolean):Promise<Response> {
    if (config.enabled() !== true) return error("unsupported_grant_type");
    try {
      if (!bodyRequest || request.method!=="POST" || request.headers.get("content-type")?.split(";")[0]?.trim().toLowerCase()!=="application/x-www-form-urlencoded" || params.toString().length>4096 || unique(params,"grant_type")!==DEVICE_CODE_GRANT_TYPE) return error("invalid_request");
      if (!await throttle(ipKey(request,"poll"),"poll") || !await throttle("poll:global","pollGlobal")) return error("slow_down");
      const clientId=unique(params,"client_id"), deviceCode=unique(params,"device_code"), target=exactResource(params);
      if (!clientId || !clientValid(clientId) || !deviceCode || !deviceCodePattern.test(deviceCode) || params.has("scope") || params.has("client_secret")) return error("invalid_request");
      if (!target) return error("invalid_target");
      const accessToken=accessPrefix+randomBytes(32).toString("hex"), refreshToken=refreshPrefix+randomBytes(32).toString("hex");
      const allowRefresh=refreshEnabled();
      const row=await deps.store.pollAndConsume({deviceHash:hashDeviceCredential(deviceCode),clientId,resource:target,
        accessHash:hashDeviceCredential(accessToken),grantHash:randomBytes(32).toString("hex"),refreshHash:hashDeviceCredential(refreshToken),
        refreshEnabled:allowRefresh,blockedOwnerId:blockedOwner(),supportedScopes:scopes,accessSeconds,renewableAccessSeconds});
      if (row.outcome !== "ok") return ["invalid_grant","expired_token","access_denied","authorization_pending","slow_down"].includes(row.outcome) ? error(row.outcome) : error("server_error",500);
      if (scopeString(row.scope,scopes)!==row.scope || typeof row.offlineGranted!=="boolean" || (row.offlineGranted&&!allowRefresh) || row.accessSeconds!==(row.offlineGranted?renewableAccessSeconds:accessSeconds)) return error("server_error",500);
      return response({access_token:accessToken,token_type:"Bearer",expires_in:row.accessSeconds,scope:row.scope+(row.offlineGranted?" "+DEVICE_AUTH_OFFLINE_SCOPE:""),...(row.offlineGranted?{refresh_token:refreshToken}:{})});
    } catch { return error("server_error",500); }
  }
  async function exchange(request:Request):Promise<Response> {
    if (config.enabled() !== true) return error("unsupported_grant_type");
    const body=await readBody(request,"application/x-www-form-urlencoded");
    return body===null ? error("invalid_request") : exchangeParams(request,new URLSearchParams(body),true);
  }

  async function review(userCode:unknown,request?:Request):Promise<DeviceReviewResult> {
    if (config.enabled() !== true) return reviewError("unavailable","Device authorization is unavailable.");
    const code=normalizeDeviceUserCode(userCode);
    if (!code) return reviewError("invalid_code","Check the code and try again.");
    try {
      const session=await deps.readSession(request);
      if (!verified(session)) return {status:"sign_in_required",userCode:formatDeviceUserCode(code)};
      if (session.mfaSatisfied !== true) return reviewError("mfa_required","Complete two-factor authentication, then reopen the approval page.");
      if (blockedOwner()===session.userId) return reviewError("passkey_required","This account requires passkey approval. Use your normal connector sign-in.");
      if (!await throttle("review:"+hashDeviceCredential(session.userId),"review") || !await throttle("review:global","reviewGlobal")) return reviewError("rate_limited","Too many attempts. Wait and try again.");
      const row=await deps.store.findRequestByUserHash(hashDeviceCredential(code));
      const invalid=()=>reviewError("invalid_code","That code is invalid, expired or already used. Ask your agent for a new code.");
      if (!row || !rowValid(row) || row.userHash!==hashDeviceCredential(code)) return invalid();
      // Durable outcome only for the actual approved account, not another signed-in reviewer.
      if ((row.status==="consumed" || (row.status==="approved" && Date.parse(row.expiresAt)>Date.now())) && row.approvedUserId===session.userId) return {status:row.status,userCode:formatDeviceUserCode(code)};
      if (row.status!=="pending" || Date.parse(row.expiresAt)<=Date.now() || row.approvedUserId!==null) return invalid();
      if (row.offline && (!refreshEnabled() || session.aal!=="aal2")) return reviewError("renewable_requires_aal2","Renewable access requires verified two-factor authentication. Ask your agent for non-renewing access or use your two-factor session.");
      const client=await deps.store.findClient(row.clientId);
      if (client?.deviceGrantEnabled !== true || client.id!==row.clientId || !client.name.trim()) return reviewError("client_unavailable","The client is no longer available.");
      return {status:"pending",reviewed:reviewedRecord(row,session.userId),userCode:formatDeviceUserCode(code),clientName:client.name,accountLabel:session.accountLabel};
    } catch { return reviewError("unavailable","Could not verify your code. Please try again."); }
  }

  async function decide(input:DeviceDecisionInput,request?:Request):Promise<DeviceServerDecision> {
    if (config.enabled() !== true) return fail("Device authorization is unavailable.");
    if (!input || (input.decision!=="approve" && input.decision!=="deny") || (input.decision==="approve" && input.codeMatched!==true)) return fail("Match the code, then choose Approve or Deny.");
    const code=normalizeDeviceUserCode(input.userCode);
    if (!code) return fail("Invalid request. Reopen the approval page.");
    try {
      if ((await deps.verifyDecisionCsrf(request)) !== true) return fail("Could not verify this form. Reopen the approval page.");
      const session=await deps.readSession(request);
      if (!verified(session)) return fail("Your account changed. Sign in again and review the request.");
      if (session.mfaSatisfied !== true) return fail("Complete two-factor authentication, then reopen the approval page.");
      if (blockedOwner()===session.userId) return fail("This account requires passkey approval. Use your normal connector sign-in.");
      if (!await throttle("decide:"+hashDeviceCredential(session.userId),"decide") || !await throttle("decide:global","decideGlobal")) return fail("Too many attempts. Wait and try again.");
      const row=await deps.store.findRequestByUserHash(hashDeviceCredential(code));
      if (!row || !rowValid(row) || row.userHash!==hashDeviceCredential(code)) return {status:"expired"};
      const actual=reviewedRecord(row,session.userId);
      // Authenticated Next bound action OR native form proof. A caller-supplied plain JSON object alone is not a trusted review: the app's CSRF/binding adapter is responsible for making it immutable.
      const bound=request===undefined && !!input.reviewed && sameReview(input.reviewed,actual);
      const proof=typeof input.reviewProof==="string" && input.reviewProof.length<=128 && !!input.verifyReviewProof && input.verifyReviewProof(actual,input.reviewProof) === true;
      if (!bound && !proof) return fail("The request or account changed. Reopen the approval page.");
      if (row.status!=="pending" || Date.parse(row.expiresAt)<=Date.now() || row.approvedUserId!==null) return {status:"expired"};
      if (row.offline && input.decision==="approve" && (!refreshEnabled() || session.aal!=="aal2")) return fail("Renewable access requires verified two-factor authentication.");
      const client=await deps.store.findClient(row.clientId);
      if (client?.deviceGrantEnabled !== true || client.id!==row.clientId) return fail("The client is no longer available.");
      const ok=await deps.store.decideRequest({deviceHash:row.deviceHash,userHash:row.userHash,clientId:row.clientId,resource:row.resource,scope:row.scope,offline:row.offline,userId:session.userId,approve:input.decision==="approve"});
      return ok === true ? {status:input.decision==="approve"?"approved":"denied"} : {status:"expired"};
    } catch { return fail("Could not verify or save your decision. Reopen the page and try again."); }
  }
  function discoveryMetadata(deviceEndpoint:string) {
    if (config.enabled() !== true) return {grant_types_supported:[] as string[],scopes_supported:[] as string[]};
    const endpoint=canonicalUrl(deviceEndpoint);
    if (new URL(endpoint).origin!==new URL(issuer).origin) throw new Error("Device endpoint must use the canonical issuer");
    return {device_authorization_endpoint:endpoint,grant_types_supported:[DEVICE_CODE_GRANT_TYPE],scopes_supported:[...scopes,...(refreshEnabled()?[DEVICE_AUTH_OFFLINE_SCOPE]:[])]};
  }
  return {issue,registerDeviceClient,allowDeviceRegistration,exchange,exchangeParams,review,decide,discoveryMetadata};
}
