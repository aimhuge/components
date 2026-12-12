import { isSuperAdmin } from "@aimhuge/teams/super-admin";

export interface AdminCaller {
  email?: string | null | undefined;
  /** The app's verified, server-side role decision. Present-but-undefined denies. */
  isSuperAdmin?: boolean | undefined;
}

/** API and proxy callers can check access without importing Next page navigation. */
export function isAdminCaller(caller: AdminCaller): boolean {
  if ("isSuperAdmin" in caller) {
    return Object.hasOwn(caller, "isSuperAdmin") && caller.isSuperAdmin === true;
  }
  return isSuperAdmin(caller.email);
}
