import { type AdminCaller } from "./adminCaller.js";
/**
 * Throw a 404 unless the caller is on `SUPER_ADMIN_EMAILS`. The Next.js
 * `notFound()` helper short-circuits the request to the closest `not-found.tsx`.
 *
 * Returns the normalized email on success so the page can read it back without
 * a second call.
 */
export declare function requireSuperAdmin(caller: AdminCaller): string;
