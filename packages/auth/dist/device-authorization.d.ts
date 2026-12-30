/** Platform-neutral public OAuth device-flow client (RFC 8628). No UI, storage or logs. */
export declare const DEVICE_CODE_GRANT_TYPE = "urn:ietf:params:oauth:grant-type:device_code";
export type DeviceAuthorizationMetadata = {
    issuer: string;
    deviceAuthorizationEndpoint: string;
    tokenEndpoint: string;
};
/** The device's private in-memory request. Show only userCode and verification URLs to the human. */
export type DeviceAuthorizationRequest = {
    issuer: string;
    clientId: string;
    resource?: string;
    deviceCode: string;
    userCode: string;
    verificationUri: string;
    verificationUriComplete?: string;
    expiresAt: number;
    intervalSeconds: number;
};
/** Private credentials: the caller is responsible for secure use and any credential storage. */
export type DeviceAuthorizationTokens = {
    accessToken: string;
    tokenType: "Bearer";
    refreshToken?: string;
    expiresIn?: number;
    scope?: string;
};
export type DeviceAuthorizationErrorCode = "invalid_metadata" | "invalid_response" | "invalid_request" | "invalid_client" | "invalid_scope" | "invalid_grant" | "unauthorized_client" | "unsupported_grant_type" | "access_denied" | "expired_token" | "authorization_pending" | "slow_down" | "server_error" | "network_error" | "aborted";
/** Error messages use only a small fixed vocabulary, never remote bodies/URLs or secrets. */
export declare class DeviceAuthorizationError extends Error {
    readonly code: DeviceAuthorizationErrorCode;
    constructor(code: DeviceAuthorizationErrorCode);
}
type ClientOptions = {
    fetch?: typeof fetch;
    signal?: AbortSignal;
};
export type DeviceAuthorizationStartOptions = ClientOptions & {
    clientId: string;
    scope?: string;
    resource?: string;
};
/**
 * Discover RFC 8414 OAuth metadata from an explicitly trusted HTTPS issuer.
 * Intentionally restricts device, token and verification endpoints to that
 * issuer's origin (no third-party URLs or redirects). Callers must choose a
 * trusted issuer, never one taken from an arbitrary unverified message.
 */
export declare function discoverDeviceAuthorization(issuer: string, options?: ClientOptions): Promise<DeviceAuthorizationMetadata>;
/** Begin a request for a registered public client. No client secret, browser redirect or approval. */
export declare function startDeviceAuthorization(metadata: DeviceAuthorizationMetadata, options: DeviceAuthorizationStartOptions): Promise<DeviceAuthorizationRequest>;
/**
 * Wait for explicit human approval. Wait the requested interval before every
 * token request, permanently add five seconds on each `slow_down`, and back
 * off on connection errors. Stop on expiry, denial or other terminal errors.
 * A caller must not start concurrent pollers for the same request.
 */
export declare function pollDeviceAuthorization(metadata: DeviceAuthorizationMetadata, request: DeviceAuthorizationRequest, options?: ClientOptions): Promise<DeviceAuthorizationTokens>;
export {};
