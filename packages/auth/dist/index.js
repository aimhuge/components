// Safe anywhere: no React, no Next, no Supabase client. The UI lives in
// `@aimhuge/auth/client`, the route handlers and session helpers in
// `@aimhuge/auth/server`.
export { safeNextPath } from "./next-path.js";
export { identityFromUser } from "./identity.js";
export { DEVICE_CODE_GRANT_TYPE, DeviceAuthorizationError, discoverDeviceAuthorization, startDeviceAuthorization, pollDeviceAuthorization, } from "./device-authorization.js";
