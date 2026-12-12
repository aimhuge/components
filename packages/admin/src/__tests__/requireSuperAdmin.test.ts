import { afterEach, describe, expect, it, vi } from "vitest";
import { isAdminCaller } from "../server/adminCaller.js";
import { requireSuperAdmin } from "../server/requireSuperAdmin.js";

function setAllowlist(value: string | undefined) {
  vi.stubEnv("SUPER_ADMIN_EMAILS", value);
}

afterEach(() => vi.unstubAllEnvs());

describe("requireSuperAdmin", () => {
  it("returns the email when the caller is on the allowlist", () => {
    setAllowlist("founder@example.com,cto@example.com");
    expect(requireSuperAdmin({ email: "founder@example.com" })).toBe(
      "founder@example.com",
    );
  });

  it("is case-insensitive on both sides", () => {
    setAllowlist("founder@example.com,cto@example.com");
    expect(requireSuperAdmin({ email: "cto@EXAMPLE.com" })).toBe(
      "cto@EXAMPLE.com",
    );
  });

  it("throws when the caller is not on the allowlist", () => {
    setAllowlist("founder@example.com");
    expect(() => requireSuperAdmin({ email: "rando@example.com" })).toThrow();
  });

  it("throws when the caller has no email", () => {
    setAllowlist("founder@example.com");
    expect(() => requireSuperAdmin({ email: null })).toThrow();
    expect(() => requireSuperAdmin({ email: undefined })).toThrow();
  });

  it("returns false for everyone when the env var is unset", () => {
    setAllowlist(undefined);
    expect(isAdminCaller({ email: "founder@example.com" })).toBe(false);
  });
});

describe("isAdminCaller", () => {
  it("accepts a trusted admin role without an allowlisted email", () => {
    setAllowlist(undefined);
    expect(isAdminCaller({ isSuperAdmin: true })).toBe(true);
    expect(requireSuperAdmin({ email: "staff@example.com", isSuperAdmin: true })).toBe("staff@example.com");
  });

  it.each([false, undefined])("denies an explicit %s role even for a listed email", (role) => {
    setAllowlist("staff@example.com");
    const caller = { email: "staff@example.com", isSuperAdmin: role };
    expect(isAdminCaller(caller)).toBe(false);
    expect(() => requireSuperAdmin(caller)).toThrow();
  });

  it("requires boolean true on the caller itself", () => {
    setAllowlist("staff@example.com");
    expect(isAdminCaller(JSON.parse('{"email":"staff@example.com","isSuperAdmin":"true"}'))).toBe(false);
    expect(isAdminCaller(Object.create({ isSuperAdmin: true }))).toBe(false);
  });

  it("returns true for an admin", () => {
    setAllowlist("founder@example.com");
    expect(isAdminCaller({ email: "founder@example.com" })).toBe(true);
  });

  it("returns false for a non-admin", () => {
    setAllowlist("founder@example.com");
    expect(isAdminCaller({ email: "rando@example.com" })).toBe(false);
  });

  it("returns false for null/undefined without throwing", () => {
    setAllowlist("founder@example.com");
    expect(isAdminCaller({ email: null })).toBe(false);
    expect(isAdminCaller({ email: undefined })).toBe(false);
  });
});
