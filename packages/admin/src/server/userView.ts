import { createHmac, randomUUID, timingSafeEqual } from "node:crypto";
import { isAdminCaller, type AdminCaller } from "./requireSuperAdmin.js";

/** Host-only so an app on a sibling subdomain cannot set the view cookie. */
export const USER_VIEW_COOKIE = "__Host-aimhuge-user-view";
const lifetimeSeconds = 15 * 60;

export interface UserViewActor extends AdminCaller {
  id: string;
}

export interface UserView {
  viewId: string;
  actorId: string;
  targetId: string;
  startedAt: string;
  expiresAt: string;
}

export interface UserViewAuditEvent extends UserView {
  action: "start" | "end";
  at: string;
}

interface UserViewConfig {
  /** A dedicated, random signing secret per app and environment. */
  secret: string;
  audit: (event: UserViewAuditEvent) => Promise<void>;
  /** Check the app's audit store so a cookie copied before exit stays revoked. */
  isActive: (viewId: string) => Promise<boolean>;
}

export function userViewAllowsMethod(view: boolean | UserView | null, method: string): boolean {
  return !view || ["GET", "HEAD", "OPTIONS"].includes(method.toUpperCase());
}

export function createUserView({ secret, audit, isActive }: UserViewConfig) {
  if (!secret || Buffer.byteLength(secret) < 32) {
    throw new Error("User view requires a signing secret of at least 32 bytes");
  }

  function sign(payload: string) {
    return createHmac("sha256", secret).update("aimhuge:user-view:v1.").update(payload).digest("base64url");
  }

  async function read(actor: UserViewActor | null, value?: string): Promise<UserView | null> {
    if (!value || value.length > 3800 || !actor?.id || !isAdminCaller(actor)) return null;
    const parts = value.split(".");
    const [payload, signature] = parts;
    if (parts.length !== 2 || !payload || !signature) return null;
    const expected = Buffer.from(sign(payload));
    const received = Buffer.from(signature);
    if (received.length !== expected.length || !timingSafeEqual(expected, received)) return null;

    // Only this factory signs these payloads. The session and allowlist can
    // still change while the signed cookie is in the browser.
    const view: UserView = JSON.parse(Buffer.from(payload, "base64url").toString("utf8"));
    if (view.actorId !== actor.id || Date.parse(view.expiresAt) <= Date.now()) return null;
    return (await isActive(view.viewId)) ? view : null;
  }

  return {
    async start(actor: UserViewActor, targetId: string) {
      if (!actor?.id || !isAdminCaller(actor)) throw new Error("User view requires a super-admin");
      if (!targetId || targetId === actor.id) throw new Error("Select a different user");
      const now = Date.now();
      const view: UserView = {
        viewId: randomUUID(),
        actorId: actor.id,
        targetId,
        startedAt: new Date(now).toISOString(),
        expiresAt: new Date(now + lifetimeSeconds * 1000).toISOString(),
      };
      const payload = Buffer.from(JSON.stringify(view)).toString("base64url");
      const value = payload + "." + sign(payload);
      if (value.length > 3800) throw new Error("User view identifiers exceed the cookie limit");
      await audit({ ...view, action: "start", at: view.startedAt });
      return {
        name: USER_VIEW_COOKIE, value, path: "/", sameSite: "strict" as const,
        httpOnly: true, secure: true, maxAge: lifetimeSeconds,
      };
    },
    async resolve(actor: UserViewActor | null, value?: string) {
      const view = await read(actor, value);
      return { effectiveUserId: view?.targetId ?? actor?.id ?? null, view };
    },
    async end(actor: UserViewActor, value?: string) {
      const view = await read(actor, value);
      if (view) await audit({ ...view, action: "end", at: new Date().toISOString() });
    },
  };
}
