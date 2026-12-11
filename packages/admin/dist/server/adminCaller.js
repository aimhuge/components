import { isSuperAdmin } from "@aimhuge/teams/super-admin";
/** API and proxy callers can check access without importing Next page navigation. */
export function isAdminCaller(caller) {
    return isSuperAdmin(caller.email);
}
