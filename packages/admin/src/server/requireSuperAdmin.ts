import { notFound } from "next/navigation.js";
import { isAdminCaller, type AdminCaller } from "./adminCaller.js";

/** Return the session email if available, or throw a 404 when the actor lacks access. */
export function requireSuperAdmin(caller: AdminCaller): string {
  if (!isAdminCaller(caller)) {
    notFound();
  }
  return caller.email ?? "";
}
