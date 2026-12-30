import { afterEach, describe, expect, it, vi } from "vitest";
import {
  DEVICE_CODE_GRANT_TYPE,
  discoverDeviceAuthorization,
  startDeviceAuthorization,
  pollDeviceAuthorization,
  type DeviceAuthorizationMetadata,
  type DeviceAuthorizationRequest,
} from "../device-authorization.js";

const issuer = "https://auth.example.test";
const metadata: DeviceAuthorizationMetadata = {
  issuer,
  deviceAuthorizationEndpoint: `${issuer}/device`,
  tokenEndpoint: `${issuer}/token`,
};
const response = (value: unknown, status = 200) => new Response(JSON.stringify(value), { status, headers: { "Content-Type": "application/json" } });
const discovery = () => ({ issuer, device_authorization_endpoint: metadata.deviceAuthorizationEndpoint, token_endpoint: metadata.tokenEndpoint, grant_types_supported: [DEVICE_CODE_GRANT_TYPE] });
const start = () => ({ device_code: "private-test-code", user_code: "TEST-CODE", verification_uri: `${issuer}/verify`, verification_uri_complete: `${issuer}/verify?user_code=TEST-CODE`, expires_in: 600 });
const request = (override: Partial<DeviceAuthorizationRequest> = {}): DeviceAuthorizationRequest => ({
  issuer, clientId: "public-cli", resource: `${issuer}/mcp`, deviceCode: "private-test-code", userCode: "TEST-CODE",
  verificationUri: `${issuer}/verify`, expiresAt: Date.now() + 60_000, intervalSeconds: 5, ...override,
});

afterEach(() => vi.useRealTimers());

describe("device authorization client", () => {
  it("discovers endpoints from the expected issuer without cookies, caching or redirects", async () => {
    const fetch = vi.fn().mockResolvedValue(response(discovery()));
    expect(await discoverDeviceAuthorization(issuer, { fetch })).toEqual(metadata);
    expect(fetch).toHaveBeenCalledExactlyOnceWith(`${issuer}/.well-known/oauth-authorization-server`, expect.objectContaining({ credentials: "omit", cache: "no-store", redirect: "error" }));
  });

  it("rejects metadata with a different issuer, external or unencrypted endpoints, or a contradictory grant list", async () => {
    for (const bad of [
      { ...discovery(), issuer: "https://other.test" },
      { ...discovery(), device_authorization_endpoint: "https://other.test/device" },
      { ...discovery(), token_endpoint: "http://auth.example.test/token" },
      { ...discovery(), grant_types_supported: ["authorization_code"] },
    ]) {
      const fetch = vi.fn().mockResolvedValue(response(bad));
      await expect(discoverDeviceAuthorization(issuer, { fetch })).rejects.toMatchObject({ code: "invalid_metadata" });
    }
  });

  it("starts without any secret, validates response, and uses the standard five-second default", async () => {
    vi.useFakeTimers();
    const fetch = vi.fn().mockResolvedValue(response(start()));
    const before = Date.now();
    const result = await startDeviceAuthorization(metadata, { clientId: "public-cli", scope: "app:read", resource: `${issuer}/mcp`, fetch });
    expect(result).toMatchObject({ issuer, userCode: "TEST-CODE", deviceCode: "private-test-code", intervalSeconds: 5, clientId: "public-cli", expiresAt: before + 600_000 });
    expect(fetch).toHaveBeenCalledExactlyOnceWith(metadata.deviceAuthorizationEndpoint, expect.objectContaining({ method: "POST", body: new URLSearchParams({ client_id: "public-cli", scope: "app:read", resource: `${issuer}/mcp` }) }));
  });

  it("refuses a verification link to another origin", async () => {
    const fetch = vi.fn().mockResolvedValue(response({ ...start(), verification_uri_complete: "https://other.test/login" }));
    await expect(startDeviceAuthorization(metadata, { clientId: "public-cli", fetch })).rejects.toMatchObject({ code: "invalid_metadata" });
  });

  it("waits before first poll, honors pending and repeated slow_down (including HTTP 429), and returns credentials only to caller", async () => {
    vi.useFakeTimers();
    const fetch = vi.fn()
      .mockResolvedValueOnce(response({ error: "authorization_pending" }, 400))
      .mockResolvedValueOnce(response({ error: "slow_down" }, 429))
      .mockResolvedValueOnce(response({ error: "slow_down" }, 400))
      .mockResolvedValueOnce(response({ access_token: "test-access", refresh_token: "test-refresh", token_type: "bearer", expires_in: 3600, scope: "app:read" }));
    const promise = pollDeviceAuthorization(metadata, request(), { fetch });
    await vi.advanceTimersByTimeAsync(4999);
    expect(fetch).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(1);
    expect(fetch).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(4999);
    expect(fetch).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(1);
    expect(fetch).toHaveBeenCalledTimes(2);
    await vi.advanceTimersByTimeAsync(9999);
    expect(fetch).toHaveBeenCalledTimes(2);
    await vi.advanceTimersByTimeAsync(1);
    expect(fetch).toHaveBeenCalledTimes(3);
    await vi.advanceTimersByTimeAsync(14999);
    expect(fetch).toHaveBeenCalledTimes(3);
    await vi.advanceTimersByTimeAsync(1);
    expect(await promise).toEqual({ accessToken: "test-access", refreshToken: "test-refresh", tokenType: "Bearer", expiresIn: 3600, scope: "app:read" });
    expect(fetch).toHaveBeenCalledTimes(4);
    expect(fetch).toHaveBeenNthCalledWith(1, metadata.tokenEndpoint, expect.objectContaining({ body: new URLSearchParams({ grant_type: DEVICE_CODE_GRANT_TYPE, client_id: "public-cli", device_code: "private-test-code", resource: `${issuer}/mcp` }), redirect: "error" }));
  });

  it("backs off on network failure", async () => {
    vi.useFakeTimers();
    const fetch = vi.fn().mockRejectedValueOnce(new Error("private content"))
      .mockResolvedValueOnce(response({ access_token: "test-access", token_type: "Bearer" }));
    const promise = pollDeviceAuthorization(metadata, request(), { fetch });
    await vi.advanceTimersByTimeAsync(5000);
    expect(fetch).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(9999);
    expect(fetch).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(1);
    expect(await promise).toMatchObject({ accessToken: "test-access" });
    expect(fetch).toHaveBeenCalledTimes(2);
  });

  it("stops on denial or other terminal OAuth errors, suppressing secret descriptions", async () => {
    vi.useFakeTimers();
    const fetch = vi.fn().mockResolvedValue(response({ error: "access_denied", error_description: "private code" }, 400));
    const promise = pollDeviceAuthorization(metadata, request(), { fetch });
    const expected = expect(promise).rejects.toMatchObject({ code: "access_denied", message: "Device authorization: access_denied" });
    await vi.advanceTimersByTimeAsync(5000);
    await expected;
    await vi.advanceTimersByTimeAsync(50000);
    expect(fetch).toHaveBeenCalledTimes(1);
  });

  it("does not poll if the local request expires before the next interval", async () => {
    vi.useFakeTimers();
    const fetch = vi.fn();
    const promise = pollDeviceAuthorization(metadata, request({ expiresAt: Date.now() + 2000 }), { fetch });
    const expected = expect(promise).rejects.toMatchObject({ code: "expired_token" });
    await vi.advanceTimersByTimeAsync(2000);
    await expected;
    expect(fetch).not.toHaveBeenCalled();
  });

  it("allows the initiating client to cancel before a token request", async () => {
    vi.useFakeTimers();
    const fetch = vi.fn();
    const controller = new AbortController();
    const promise = pollDeviceAuthorization(metadata, request(), { fetch, signal: controller.signal });
    const expected = expect(promise).rejects.toMatchObject({ code: "aborted" });
    controller.abort("private reason");
    await expected;
    await vi.advanceTimersByTimeAsync(60000);
    expect(fetch).not.toHaveBeenCalled();
  });
});
