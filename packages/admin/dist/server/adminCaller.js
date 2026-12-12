import { isSuperAdmin } from "@aimhuge/teams/super-admin";
/** API and proxy callers can check access without importing Next page navigation. */
export function isAdminCaller(caller) {
    if ("isSuperAdmin" in caller) {
        return Object.hasOwn(caller, "isSuperAdmin") && caller.isSuperAdmin === true;
    }
    return isSuperAdmin(caller.email);
}
