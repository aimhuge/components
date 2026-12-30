/** Platform-neutral public OAuth device-flow client (RFC 8628). No UI, storage or logs. */
export const DEVICE_CODE_GRANT_TYPE = "urn:ietf:params:oauth:grant-type:device_code";
/** Error messages use only a small fixed vocabulary, never remote bodies/URLs or secrets. */
export class DeviceAuthorizationError extends Error {
    code;
    constructor(code) {
        super(`Device authorization: ${code}`);
        this.code = code;
        this.name = "DeviceAuthorizationError";
    }
}
function object(value) {
    if (typeof value !== "object" || value === null || Array.isArray(value))
        throw new DeviceAuthorizationError("invalid_response");
    return value;
}
function string(value) {
    if (typeof value !== "string" || !value.trim())
        throw new DeviceAuthorizationError("invalid_response");
    return value;
}
function positiveInteger(value) {
    if (typeof value !== "number" || !Number.isSafeInteger(value) || value <= 0 || value > Number.MAX_SAFE_INTEGER / 1000) {
        throw new DeviceAuthorizationError("invalid_response");
    }
    return value;
}
function secureUrl(value, expectedOrigin) {
    let url;
    try {
        url = new URL(string(value));
    }
    catch {
        throw new DeviceAuthorizationError("invalid_metadata");
    }
    if (url.protocol !== "https:" || url.username || url.password || url.hash || (expectedOrigin && url.origin !== expectedOrigin)) {
        throw new DeviceAuthorizationError("invalid_metadata");
    }
    return url;
}
function issuerUrl(issuer) {
    const url = secureUrl(issuer);
    if (url.search)
        throw new DeviceAuthorizationError("invalid_metadata");
    return url;
}
function validateMetadata(metadata) {
    const issuer = issuerUrl(metadata.issuer);
    secureUrl(metadata.deviceAuthorizationEndpoint, issuer.origin);
    secureUrl(metadata.tokenEndpoint, issuer.origin);
    return issuer;
}
function oauthError(body) {
    switch (body.error) {
        case "invalid_request":
        case "invalid_client":
        case "invalid_scope":
        case "invalid_grant":
        case "unauthorized_client":
        case "unsupported_grant_type":
        case "access_denied":
        case "expired_token":
        case "authorization_pending":
        case "slow_down":
            return new DeviceAuthorizationError(body.error);
        default: return new DeviceAuthorizationError("server_error");
    }
}
function checkAbort(signal) {
    if (signal?.aborted)
        throw new DeviceAuthorizationError("aborted");
}
/** Fetch with no ambient credentials, no redirects, no cache and a bounded connection/response timeout. */
async function jsonRequest(url, body, options, timeoutMs = 10_000) {
    checkAbort(options.signal);
    const controller = new AbortController();
    const onAbort = () => controller.abort();
    options.signal?.addEventListener("abort", onAbort, { once: true });
    const timer = setTimeout(onAbort, timeoutMs);
    try {
        const response = await (options.fetch ?? fetch)(url, {
            method: body ? "POST" : "GET",
            headers: body
                ? { Accept: "application/json", "Content-Type": "application/x-www-form-urlencoded" }
                : { Accept: "application/json" },
            body,
            signal: controller.signal,
            cache: "no-store",
            credentials: "omit",
            redirect: "error",
        });
        let value;
        try {
            value = object(await response.json());
        }
        catch (error) {
            if (response.status >= 500 || response.status === 429)
                throw new DeviceAuthorizationError("network_error");
            throw error;
        }
        if ((response.status >= 500 || response.status === 429) && value.error === undefined) {
            throw new DeviceAuthorizationError("network_error");
        }
        return { ok: response.ok, value };
    }
    catch (error) {
        checkAbort(options.signal);
        if (error instanceof DeviceAuthorizationError)
            throw error;
        if (error instanceof SyntaxError)
            throw new DeviceAuthorizationError("invalid_response");
        throw new DeviceAuthorizationError("network_error");
    }
    finally {
        clearTimeout(timer);
        options.signal?.removeEventListener("abort", onAbort);
    }
}
/**
 * Discover RFC 8414 OAuth metadata from an explicitly trusted HTTPS issuer.
 * Intentionally restricts device, token and verification endpoints to that
 * issuer's origin (no third-party URLs or redirects). Callers must choose a
 * trusted issuer, never one taken from an arbitrary unverified message.
 */
export async function discoverDeviceAuthorization(issuer, options = {}) {
    const expected = issuerUrl(issuer);
    const discovery = new URL(`/.well-known/oauth-authorization-server${expected.pathname === "/" ? "" : expected.pathname}`, expected.origin);
    const { ok, value } = await jsonRequest(discovery.href, undefined, options);
    if (!ok || issuerUrl(string(value.issuer)).href !== expected.href)
        throw new DeviceAuthorizationError("invalid_metadata");
    const metadata = {
        issuer,
        deviceAuthorizationEndpoint: secureUrl(value.device_authorization_endpoint, expected.origin).href,
        tokenEndpoint: secureUrl(value.token_endpoint, expected.origin).href,
    };
    validateMetadata(metadata);
    if (Array.isArray(value.grant_types_supported) && !value.grant_types_supported.includes(DEVICE_CODE_GRANT_TYPE)) {
        throw new DeviceAuthorizationError("invalid_metadata");
    }
    return metadata;
}
/** Begin a request for a registered public client. No client secret, browser redirect or approval. */
export async function startDeviceAuthorization(metadata, options) {
    const issuer = validateMetadata(metadata);
    if (!options.clientId.trim())
        throw new DeviceAuthorizationError("invalid_client");
    const body = new URLSearchParams({ client_id: options.clientId });
    if (options.scope)
        body.set("scope", options.scope);
    if (options.resource)
        body.set("resource", options.resource);
    const startedAt = Date.now();
    const { ok, value } = await jsonRequest(metadata.deviceAuthorizationEndpoint, body, options);
    if (!ok)
        throw oauthError(value);
    const expiresIn = positiveInteger(value.expires_in);
    const expiresAt = startedAt + expiresIn * 1000;
    if (!Number.isSafeInteger(expiresAt))
        throw new DeviceAuthorizationError("invalid_response");
    const verificationUri = secureUrl(value.verification_uri, issuer.origin).href;
    const verificationUriComplete = value.verification_uri_complete === undefined
        ? undefined
        : secureUrl(value.verification_uri_complete, issuer.origin).href;
    return {
        issuer: metadata.issuer,
        clientId: options.clientId,
        resource: options.resource,
        deviceCode: string(value.device_code),
        userCode: string(value.user_code),
        verificationUri,
        verificationUriComplete,
        expiresAt,
        intervalSeconds: value.interval === undefined ? 5 : positiveInteger(value.interval),
    };
}
function sleep(ms, signal) {
    checkAbort(signal);
    return new Promise((resolve, reject) => {
        const cleanup = () => signal?.removeEventListener("abort", onAbort);
        const timer = setTimeout(() => { cleanup(); resolve(); }, ms);
        const onAbort = () => { clearTimeout(timer); cleanup(); reject(new DeviceAuthorizationError("aborted")); };
        signal?.addEventListener("abort", onAbort, { once: true });
    });
}
/**
 * Wait for explicit human approval. Wait the requested interval before every
 * token request, permanently add five seconds on each `slow_down`, and back
 * off on connection errors. Stop on expiry, denial or other terminal errors.
 * A caller must not start concurrent pollers for the same request.
 */
export async function pollDeviceAuthorization(metadata, request, options = {}) {
    const issuer = validateMetadata(metadata);
    if (issuerUrl(request.issuer).href !== issuer.href || !request.clientId.trim() || !request.deviceCode.trim() ||
        !Number.isSafeInteger(request.expiresAt))
        throw new DeviceAuthorizationError("invalid_request");
    let intervalMs = positiveInteger(request.intervalSeconds) * 1000;
    const body = new URLSearchParams({ grant_type: DEVICE_CODE_GRANT_TYPE, client_id: request.clientId, device_code: request.deviceCode });
    if (request.resource)
        body.set("resource", request.resource);
    while (true) {
        checkAbort(options.signal);
        const remaining = request.expiresAt - Date.now();
        if (remaining <= 0)
            throw new DeviceAuthorizationError("expired_token");
        // Avoid overflowing platform timer limits, even for malformed huge intervals.
        if (Math.min(intervalMs, remaining) > 2_147_483_647)
            throw new DeviceAuthorizationError("invalid_response");
        await sleep(Math.min(intervalMs, remaining), options.signal);
        const timeLeft = request.expiresAt - Date.now();
        if (timeLeft <= 0)
            throw new DeviceAuthorizationError("expired_token");
        try {
            const { ok, value } = await jsonRequest(metadata.tokenEndpoint, body, options, Math.min(10_000, timeLeft));
            if (!ok || value.error !== undefined)
                throw oauthError(value);
            if (string(value.token_type).toLowerCase() !== "bearer")
                throw new DeviceAuthorizationError("invalid_response");
            return {
                accessToken: string(value.access_token),
                tokenType: "Bearer",
                refreshToken: value.refresh_token === undefined ? undefined : string(value.refresh_token),
                expiresIn: value.expires_in === undefined ? undefined : positiveInteger(value.expires_in),
                scope: value.scope === undefined ? undefined : string(value.scope),
            };
        }
        catch (error) {
            if (!(error instanceof DeviceAuthorizationError))
                throw new DeviceAuthorizationError("network_error");
            if (error.code === "authorization_pending")
                continue;
            if (error.code === "slow_down") {
                intervalMs += 5000;
                continue;
            }
            if (error.code === "network_error") {
                intervalMs = Math.max(intervalMs, Math.min(intervalMs * 2, 60_000));
                continue;
            }
            throw error;
        }
    }
}
