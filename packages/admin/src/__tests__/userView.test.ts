import { afterEach, describe, expect, it, vi } from "vitest";
import { createUserView, userViewAllowsMethod, type UserViewAuditEvent } from "../server/userView.js";

// Route handlers and Proxy have no page navigation context. A shared import of
// next/navigation.js caused Next 16.5 to fail while collecting route data.
vi.mock("next/navigation.js", () => { throw new Error("Page navigation loaded in a route"); });

const actor = { id: "support-1", email: "support@example.com" };
const target = "drummer-2";
const secret = "A".repeat(32);

function setup() {
  vi.stubEnv("SUPER_ADMIN_EMAILS", actor.email);
  const active = new Set<string>();
  const events: UserViewAuditEvent[] = [];
  const audit = vi.fn(async (event: UserViewAuditEvent) => {
    events.push(event);
    if (event.action === "start") active.add(event.viewId);
    else active.delete(event.viewId);
  });
  const views = createUserView({ secret, audit, isActive: async id => active.has(id) });
  return { views, events, audit };
}

afterEach(() => { vi.unstubAllEnvs(); vi.useRealTimers(); });

describe("user view", () => {
  it("binds the view to a verified administrator and audits explicit exit", async () => {
    const { views, events } = setup();
    const cookie = await views.start(actor, target);
    expect(cookie).toMatchObject({ httpOnly: true, secure: true, sameSite: "strict", path: "/", maxAge: 900 });
    const { view, effectiveUserId } = await views.resolve(actor, cookie.value);
    expect(effectiveUserId).toBe(target);
    expect(events[0]).toEqual({ ...view, action: "start", at: view?.startedAt });
    for (const method of ["GET", "HEAD", "OPTIONS"]) expect(userViewAllowsMethod(view, method)).toBe(true);
    for (const method of ["POST", "PUT", "PATCH", "DELETE", "CONNECT"]) expect(userViewAllowsMethod(view, method)).toBe(false);
    expect(userViewAllowsMethod(true, "PATCH")).toBe(false);
    expect(userViewAllowsMethod(false, "PATCH")).toBe(true);
    await views.end(actor, cookie.value);
    expect(events[1]).toEqual({ ...view, action: "end", at: expect.any(String) });
    expect(await views.resolve(actor, cookie.value)).toEqual({ effectiveUserId: actor.id, view: null });
    await views.end(actor, cookie.value);
    expect(events).toHaveLength(2);
  });

  it("ignores tampering, other sessions, expiry, and removed administrators", async () => {
    const { views } = setup();
    const { value } = await views.start(actor, target);
    for (const token of [undefined, "bad", value + ".", "x" + value]) {
      expect((await views.resolve(actor, token)).view).toBeNull();
    }
    expect((await views.resolve(null, value)).effectiveUserId).toBeNull();
    expect((await views.resolve({ ...actor, id: "different-admin" }, value)).view).toBeNull();
    vi.stubEnv("SUPER_ADMIN_EMAILS", "");
    expect((await views.resolve(actor, value)).view).toBeNull();
    vi.stubEnv("SUPER_ADMIN_EMAILS", actor.email);
    vi.useFakeTimers();
    vi.setSystemTime(Date.now() + 900_000);
    expect((await views.resolve(actor, value)).view).toBeNull();
  });

  it("rechecks the trusted actor role even when their email remains allowlisted", async () => {
    const { views, events } = setup();
    vi.stubEnv("SUPER_ADMIN_EMAILS", "");
    const { value } = await views.start({ id: actor.id, isSuperAdmin: true }, target);
    expect((await views.resolve({ ...actor, isSuperAdmin: true }, value)).effectiveUserId).toBe(target);
    vi.stubEnv("SUPER_ADMIN_EMAILS", actor.email);
    for (const isSuperAdmin of [false, undefined]) {
      const revoked = { ...actor, isSuperAdmin };
      expect(await views.resolve(revoked, value)).toEqual({ effectiveUserId: actor.id, view: null });
      await expect(views.start(revoked, target)).rejects.toThrow();
    }
    expect(events).toHaveLength(1);
  });

  it("requires authority, a different target, a strong key and a durable audit", async () => {
    const { views, audit } = setup();
    await expect(views.start({ ...actor, email: "other@example.com" }, target)).rejects.toThrow();
    await expect(views.start(actor, actor.id)).rejects.toThrow();
    expect(() => createUserView({ secret: "", audit, isActive: async () => true })).toThrow();
    expect(audit).not.toHaveBeenCalled();
    audit.mockRejectedValueOnce(new Error("database unavailable"));
    await expect(views.start(actor, target)).rejects.toThrow("database unavailable");
  });
});
