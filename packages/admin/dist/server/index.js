// Server-side entry point. The page guard lives here; client components are
// re-exported from the package root for symmetry with `@aimhuge/teams`.
export { requireSuperAdmin } from "./requireSuperAdmin.js";
export { isAdminCaller } from "./adminCaller.js";
export { createUserView, USER_VIEW_COOKIE, userViewAllowsMethod, } from "./userView.js";
