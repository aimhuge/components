import { type AdminCaller } from "./adminCaller.js";
/** Return the session email if available, or throw a 404 when the actor lacks access. */
export declare function requireSuperAdmin(caller: AdminCaller): string;
