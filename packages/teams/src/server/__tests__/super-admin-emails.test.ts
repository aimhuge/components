import { afterEach, describe, it, expect, vi } from "vitest";
import { isSuperAdmin } from "../super-admin-emails.js";

afterEach(() => vi.unstubAllEnvs());

describe("isSuperAdmin", () => {
  it("is false for null, undefined and empty addresses", () => {
    for (const email of [null, undefined, ""]) expect(isSuperAdmin(email)).toBe(false);
  });
  it("normalizes both sides and consults the current allowlist", () => {
    vi.stubEnv("SUPER_ADMIN_EMAILS", " founder@EXAMPLE.com , other@example.com");
    expect(isSuperAdmin(" Founder@example.com ")).toBe(true);
    vi.stubEnv("SUPER_ADMIN_EMAILS", "");
    expect(isSuperAdmin("founder@example.com")).toBe(false);
  });
});
