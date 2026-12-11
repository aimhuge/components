// Server-side entry point. The page guard lives here; client components are
// re-exported from the package root for symmetry with `@aimhuge/teams`.
export {
  requireSuperAdmin,
  isAdminCaller,
  type AdminCaller,
} from "./requireSuperAdmin.js";
export {
  createUserView, USER_VIEW_COOKIE, userViewAllowsMethod,
  type UserView, type UserViewActor, type UserViewAuditEvent,
} from "./userView.js";
