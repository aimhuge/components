/**
 * Signed unsubscribe tokens. Stateless (HMAC over the payload) so the link
 * works forever without a table lookup — an unsubscribe link that expires is a
 * compliance bug, not a feature. The app passes its secret; there is no
 * fallback here, because two apps must never verify each other's links.
 */
import { createHmac, timingSafeEqual } from "node:crypto";

export interface UnsubscribePayload {
  orgId: string;
  email: string;
  sequenceId: string | null;
}

function b64url(buf: Buffer): string {
  return buf.toString("base64").replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function sign(secret: string, data: string): string {
  return b64url(createHmac("sha256", secret).update(data).digest());
}

export function signUnsubscribeToken(secret: string, p: UnsubscribePayload): string {
  if (!secret) throw new Error("signUnsubscribeToken: empty secret");
  const data = b64url(Buffer.from(JSON.stringify({ o: p.orgId, e: p.email.trim().toLowerCase(), s: p.sequenceId }), "utf8"));
  return `${data}.${sign(secret, data)}`;
}

export function verifyUnsubscribeToken(secret: string, token: string): UnsubscribePayload | null {
  if (!secret) return null;
  const dot = token.indexOf(".");
  if (dot <= 0) return null;
  const data = token.slice(0, dot);
  const a = Buffer.from(token.slice(dot + 1));
  const b = Buffer.from(sign(secret, data));
  if (a.length !== b.length || !timingSafeEqual(a, b)) return null;
  try {
    const json = JSON.parse(Buffer.from(data.replace(/-/g, "+").replace(/_/g, "/"), "base64").toString("utf8"));
    if (typeof json.o !== "string" || typeof json.e !== "string") return null;
    return { orgId: json.o, email: json.e, sequenceId: typeof json.s === "string" ? json.s : null };
  } catch {
    return null;
  }
}

/** RFC 8058 one-click headers for a sequence email. */
export function unsubscribeHeaders(url: string): Record<string, string> {
  return { "List-Unsubscribe": `<${url}>`, "List-Unsubscribe-Post": "List-Unsubscribe=One-Click" };
}
