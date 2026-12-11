import { isSuperAdmin } from "@aimhuge/teams/super-admin";

export interface AdminCaller {
  email: string | null | undefined;
}

/** API and proxy callers can check access without importing Next page navigation. */
export function isAdminCaller(caller: AdminCaller): boolean {
  return isSuperAdmin(caller.email);
}
