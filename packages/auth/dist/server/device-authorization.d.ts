export declare const DEVICE_AUTH_TTL_SECONDS = 600;
export declare const DEVICE_AUTH_INTERVAL_SECONDS = 5;
export declare const DEVICE_AUTH_OFFLINE_SCOPE = "offline_access";
export declare function hashDeviceCredential(value: string): string;
export declare function normalizeDeviceUserCode(value: unknown): string | null;
export declare function formatDeviceUserCode(normalized: string): string;
/** Private machine entropy: 256 bits. Separate 50-bit human code. Hash before storage. */
export declare function makeDeviceAuthorizationCredentials(): {
    deviceCode: string;
    userCode: string;
    deviceHash: string;
    userHash: string;
};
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
export type DeviceClient = {
    id: string;
    name: string;
    deviceGrantEnabled: boolean;
};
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
export type DevicePollOutcome = {
    outcome: DevicePollFailure;
} | {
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
export type DeviceReviewResult = {
    status: "pending";
    reviewed: DeviceReviewedRequest;
    userCode: string;
    clientName: string;
    accountLabel?: string;
} | {
    status: "approved" | "consumed";
    userCode: string;
} | {
    status: "sign_in_required";
    userCode: string;
} | {
    status: "error";
    code: DeviceReviewError;
    message: string;
};
export type DeviceReviewError = "unavailable" | "invalid_code" | "mfa_required" | "passkey_required" | "rate_limited" | "renewable_requires_aal2" | "client_unavailable";
export type DeviceServerDecision = {
    status: "approved" | "denied" | "expired";
} | {
    status: "error";
    message: string;
};
export type DeviceDecisionInput = {
    userCode: string;
    decision: "approve" | "deny";
    codeMatched: boolean;
    /** One of: immutable server-bound review or signed proof from an ordinary POST form. */
    reviewed?: DeviceReviewedRequest;
    reviewProof?: string;
    verifyReviewProof?: (reviewed: DeviceReviewedRequest, proof: string) => boolean;
};
/** No browser-visible machine hash or request details required: the signature binds the complete server-resolved review. */
export declare function createDeviceReviewProof(secret: string | Uint8Array): {
    sign: (reviewed: DeviceReviewedRequest) => string;
    verify(reviewed: DeviceReviewedRequest, proof: string): boolean;
};
/** Exact-origin check for plain native POST forms. Pair with a server-bound review or signed proof. */
export declare function verifyDevicePostOrigin(request: Request | undefined, issuer: string): boolean;
/** Restrict an already-verified device token to its canonical audience. Applications must also enforce scope and credential-mint restrictions. */
export declare function matchesDeviceTokenResource(deviceResource: string | null | undefined, expectedResource: string | null | undefined): boolean;
/** Framework-neutral server, with app-owned authentication and transactional storage. */
export declare function createDeviceAuthorizationServer(config: DeviceAuthorizationServerConfig, deps: DeviceAuthorizationServerDeps): {
    issue: (request: Request) => Promise<Response>;
    registerDeviceClient: (request: Request) => Promise<Response>;
    allowDeviceRegistration: (request: Request) => Promise<boolean>;
    exchange: (request: Request) => Promise<Response>;
    exchangeParams: (request: Request, params: URLSearchParams, bodyRequest: boolean) => Promise<Response>;
    review: (userCode: unknown, request?: Request) => Promise<DeviceReviewResult>;
    decide: (input: DeviceDecisionInput, request?: Request) => Promise<DeviceServerDecision>;
    discoveryMetadata: (deviceEndpoint: string) => {
        grant_types_supported: string[];
        scopes_supported: string[];
        device_authorization_endpoint?: undefined;
    } | {
        device_authorization_endpoint: string;
        grant_types_supported: string[];
        scopes_supported: string[];
    };
};
