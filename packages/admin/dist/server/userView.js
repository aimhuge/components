import { createHmac, randomUUID, timingSafeEqual } from "node:crypto";
import { isAdminCaller } from "./requireSuperAdmin.js";
/** Host-only so an app on a sibling subdomain cannot set the view cookie. */
export const USER_VIEW_COOKIE = "__Host-aimhuge-user-view";
const lifetimeSeconds = 15 * 60;
export function userViewAllowsMethod(view, method) {
    return !view || ["GET", "HEAD", "OPTIONS"].includes(method.toUpperCase());
}
export function createUserView({ secret, audit, isActive }) {
    if (!secret || Buffer.byteLength(secret) < 32) {
        throw new Error("User view requires a signing secret of at least 32 bytes");
    }
    function sign(payload) {
        return createHmac("sha256", secret).update("aimhuge:user-view:v1.").update(payload).digest("base64url");
    }
    async function read(actor, value) {
        if (!value || value.length > 3800 || !actor?.id || !isAdminCaller(actor))
            return null;
        const parts = value.split(".");
        const [payload, signature] = parts;
        if (parts.length !== 2 || !payload || !signature)
            return null;
        const expected = Buffer.from(sign(payload));
        const received = Buffer.from(signature);
        if (received.length !== expected.length || !timingSafeEqual(expected, received))
            return null;
        // Only this factory signs these payloads. The session and allowlist can
        // still change while the signed cookie is in the browser.
        const view = JSON.parse(Buffer.from(payload, "base64url").toString("utf8"));
        if (view.actorId !== actor.id || Date.parse(view.expiresAt) <= Date.now())
            return null;
        return (await isActive(view.viewId)) ? view : null;
    }
    return {
        async start(actor, targetId) {
            if (!actor?.id || !isAdminCaller(actor))
                throw new Error("User view requires a super-admin");
            if (!targetId || targetId === actor.id)
                throw new Error("Select a different user");
            const now = Date.now();
            const view = {
                viewId: randomUUID(),
                actorId: actor.id,
                targetId,
                startedAt: new Date(now).toISOString(),
                expiresAt: new Date(now + lifetimeSeconds * 1000).toISOString(),
            };
            const payload = Buffer.from(JSON.stringify(view)).toString("base64url");
            const value = payload + "." + sign(payload);
            if (value.length > 3800)
                throw new Error("User view identifiers exceed the cookie limit");
            await audit({ ...view, action: "start", at: view.startedAt });
            return {
                name: USER_VIEW_COOKIE, value, path: "/", sameSite: "strict",
                httpOnly: true, secure: true, maxAge: lifetimeSeconds,
            };
        },
        async resolve(actor, value) {
            const view = await read(actor, value);
            return { effectiveUserId: view?.targetId ?? actor?.id ?? null, view };
        },
        async end(actor, value) {
            const view = await read(actor, value);
            if (view)
                await audit({ ...view, action: "end", at: new Date().toISOString() });
        },
    };
}
