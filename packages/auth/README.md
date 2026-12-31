# @aimhuge/auth

Supabase sign-in for the AimHuge Next.js apps: Google OAuth and magic links, no passwords. One copy of the sign-in flow instead of a fork per app.

## What the package owns, and what the app keeps

| Package | App |
|---|---|
| `useLoginFlow`: the sign-in behaviour with no UI (guest upgrade, desktop-shell round trip, the loop guard); `LoginForm`: its default look | The `/login` page itself: header, card, copy, brand, and its own form if it wants one |
| `SignedInPrompt`: the "already signed in as …" banner, and its sign-out action | Where a signed-in visitor goes by default (orgs, last-visited cookie, …) |
| `createAuthCallback` / `createAuthConfirm`: the `/auth/callback` and `/auth/confirm` handlers | What to record after sign-in (`onSignedIn`: login stats, invites) |
| `getSupabaseServer` / `getSupabaseBrowser`, `useAuth`, `readSessionIdentity` | The Proxy that refreshes the session on every request |
| `safeNextPath`: the one `?next=` sanitizer | Analytics identify, which is product-specific |
| `createDeviceAuthorizationServer`: reusable RFC 8628 issue/review/decision/poll handlers, native forms, optional Supabase adapter/SQL | The app’s verified identity, MFA/passkey policy, transactional token/rotation store, scope descriptions, canonical URLs and routes |

## Entry points

- `@aimhuge/auth`: pure, safe anywhere. `safeNextPath`, `identityFromUser`, and the `SessionIdentity` and `DesktopAuth` types.
- `@aimhuge/auth/client`: `"use client"` modules. `useLoginFlow`, `LoginForm`, `SignedInPrompt`, `useAuth`, `getSupabaseBrowser`. A Server Component may import these; it gets client references.
- `@aimhuge/auth/server`: `getSupabaseServer`, `createAuthCallback`, `createAuthConfirm`, `createGoogleStart` + `createGoogleCallback` (Google on your own domain, below), `readSessionIdentity`, and `signOutAndRedirect` (a server action).
- `@aimhuge/auth/auth.css`: the `auth-*` colour tokens, plus the `@source` that makes Tailwind generate the components' classes.

## Wiring an app

Env: `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`.

1. **Styles.** In the global stylesheet, right after Tailwind:

   ```css
   @import "tailwindcss";
   @import "@aimhuge/auth/auth.css";
   ```

   Then set any `--auth-*` variable whose default doesn't suit the card (see auth.css). The defaults are the shell tokens: `--foreground`, `--muted`, `--card-bg`. The accent (`bg-accent`, `text-accent-ink`, `hover:bg-accent-hover`) and `font-display` come from the app's own theme.

2. **Routes.**

   ```ts
   // app/auth/callback/route.ts
   import { createAuthCallback } from "@aimhuge/auth/server";
   export const GET = createAuthCallback({ defaultNext: "/app" });

   // app/auth/confirm/route.ts
   import { createAuthConfirm } from "@aimhuge/auth/server";
   export const GET = createAuthConfirm({ defaultNext: "/app" });
   ```

   Pass `onSignedIn: async ({ request, supabase, user }) => { … }` for anything the app records after sign-in. It's best-effort: a throw is logged and the redirect still happens.

3. **The form.** Wrap it once on the client to bind the app's options. A desktop adapter holds functions, which can't cross from a Server Component:

   ```tsx
   "use client";
   import { LoginForm as Base } from "@aimhuge/auth/client";
   export function LoginForm() {
     return <Base defaultNext="/app" />;
   }
   ```

4. **The page.** Keep the app's own chrome, and inside a `<Suspense>`:

   ```tsx
   import { safeNextPath } from "@aimhuge/auth";
   import { SignedInPrompt } from "@aimhuge/auth/client";
   import { readSessionIdentity } from "@aimhuge/auth/server";

   async function LoginBody({ searchParams }) {
     const [{ next }, identity] = await Promise.all([searchParams, readSessionIdentity()]);
     return (
       <>
         {identity && <SignedInPrompt identity={identity} next={safeNextPath(next, "/app")} />}
         <LoginForm />
       </>
     );
   }
   ```

   `readSessionIdentity` is uncached. To prerender the page shell, wrap it in the app's own `"use cache: private"` function.

5. **The hook.** Re-export it bound to the app's options, so call sites stay `useAuth()`:

   ```ts
   // lib/hooks/useAuth.ts
   "use client";
   import { useAuth as useAimhugeAuth } from "@aimhuge/auth/client";
   export const useAuth = () => useAimhugeAuth();
   ```

## Your own form

How headless this is: the route handlers, session helpers, sign-out action and `useAuth` render nothing. `LoginForm` and `SignedInPrompt` are a fixed layout and copy, restyled only through the `--auth-*` colours. For a different form, skip `LoginForm` and drive `useLoginFlow` directly. It takes the same options and owns all the behaviour, so a custom form can't drop the guest upgrade, the desktop round trip or the `signin=force` loop guard:

```tsx
"use client";
import { useState } from "react";
import { useLoginFlow } from "@aimhuge/auth/client";

export function MyLoginForm() {
  const { busy, error, sentTo, awaitingBrowser, signInWithGoogle, sendMagicLink, reset } =
    useLoginFlow({ defaultNext: "/app" });
  const [email, setEmail] = useState("");

  if (sentTo) return <p>Check {sentTo}. <button onClick={reset}>Use another email</button></p>;
  if (awaitingBrowser) return <p>Finish in your browser. <button onClick={reset}>Try again</button></p>;
  return (
    <form onSubmit={(e) => { e.preventDefault(); void sendMagicLink(email); }}>
      <button type="button" disabled={busy !== null} onClick={() => void signInWithGoogle()}>Google</button>
      <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} />
      <button disabled={busy !== null || !email}>Send link</button>
      {error && <p role="alert">{error}</p>}
    </form>
  );
}
```

`busy` is `"google"`, `"email"` or `null`. After a successful Google handoff on the web it stays `"google"` until the page leaves, so the button doesn't flick back to idle mid-redirect. Like `LoginForm`, the component must sit inside `<Suspense>` because the hook reads `useSearchParams`.

## Options that change behaviour

- **`linkAnonymous`** (LoginForm). For apps that hand out anonymous guest sessions before sign-in. Google is linked onto the guest's account instead of replacing it, so whatever they made stays theirs. A refused link (that Google account already belongs to someone) comes back through `/auth/callback` as `signin=force`, and the form then signs in plainly. The retry can't loop.
- **`desktop: DesktopAuth`** (LoginForm, `useAuth`). For an app with an Electron shell. Google refuses OAuth inside an embedded webview, so in the shell the authorize URL opens in the system browser (`skipBrowserRedirect` + `openExternal`) and every redirect target becomes `desktop.redirectTo(next)`, a page that hands the round trip back to the app. `isDesktop()` is read at click time only, never during render, because the server render has no `window`.

## Google on your own domain

Supabase's hosted Google flow sends Google back to `<ref>.supabase.co/auth/v1/callback`, so that host must be an **authorized domain** on the Google Cloud project. That's harmless until the same project asks for sensitive scopes (YouTube, Gmail): verification wants you to own every authorized domain, and you don't own `supabase.co`. Supabase's fix is a paid custom domain. This one is free: Google returns to the app, the app trades the code for Google's ID token, and hands that to Supabase with `signInWithIdToken`. Supabase never talks to Google.

Existing users are unaffected: both flows key the Supabase identity on Google's `sub`, which is one per Google account whichever OAuth client asked.

1. **Routes.**

   ```ts
   // app/auth/google/route.ts
   import { createGoogleStart } from "@aimhuge/auth/server";
   export const GET = createGoogleStart({ defaultNext: "/app" });

   // app/auth/google/callback/route.ts
   import { createGoogleCallback } from "@aimhuge/auth/server";
   export const GET = createGoogleCallback({ defaultNext: "/app", onSignedIn });
   ```

   Keep `/auth/callback`: magic links still land there, and so does the hosted flow when it runs (below).

2. **The button.** Pass `googleSignInPath: "/auth/google"` to `LoginForm` / `useLoginFlow` and to `useAuth`. Web only: in a desktop shell, and when `linkAnonymous` upgrades a guest, the hosted flow still runs, so an app using either keeps `supabase.co` registered.

3. **Env.** `GOOGLE_SIGNIN_CLIENT_ID` and `GOOGLE_SIGNIN_CLIENT_SECRET`, server-only. Until both are set, `/auth/google` runs the hosted flow instead, so step 2 can ship before step 4.

4. **Google Cloud.** Use the OAuth client Supabase's Google provider already has (its client ID is already the one Supabase accepts tokens for); add a client secret for the app if you can't read the existing one. Add `https://<app>/auth/google/callback` and `http://localhost:<port>/auth/google/callback` to its redirect URIs. A different client works too, as long as its client ID is listed under Supabase → Authentication → Providers → Google, or Supabase refuses the token (`reason=session`, "Unacceptable audience").

5. **Once sign-in works through it**, remove the `supabase.co` redirect URI from the client and `supabase.co` from the project's authorized domains.

The flow: `state` (CSRF) and a PKCE verifier ride an httpOnly cookie scoped to `/auth/google`; Google sees only `state` and the verifier's hash. Failures go to `/login?error=link&reason=…`: `provider`, `state` (no cookie, or a different one: another browser, or over ten minutes), `nocode`, `config`, `exchange` (Google refused the code), `session` (Supabase refused the token). A cancel on Google's screen goes back to the form with no error.

## Gotchas

- **Redirect URLs.** `/auth/callback?next=…` has to match an allowed Redirect URL in Supabase, or the project needs a wildcard (`https://app.example/**`, `http://localhost:4001/**`). Without it, OAuth fails with a redirect mismatch.
- **PKCE across origins.** The code verifier cookie is per-host. If the flow starts on `www.` and comes back to the apex, the exchange fails with `reason=exchange`. Redirect `www` to the apex.
- **`/auth/confirm` is opt-in.** It only receives traffic once the Supabase email templates link to `{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=…`. It is the variant that survives a link opened on another device, or pre-opened by a mail scanner.
- **`next` is attacker-controlled.** Everything goes through `safeNextPath`, which resolves the value the way a browser would. A prefix check misses `/\evil.com`.
- **Tests in an app** that render these components should inline the package (`test.server.deps.inline: [/@aimhuge\/auth/]`). Then vitest runs it through its own transform, and `vi.mock("next/navigation")` and friends apply to it.

## Developing

```bash
pnpm install
pnpm test
pnpm typecheck
pnpm build     # writes dist/, which IS committed — apps install from a git tag
```

## Device authorization consent (RFC 8628)

`@aimhuge/auth/client` also exports `DeviceAuthorizationConsent`, a mobile-friendly review panel for a short-lived device authorization request. Keep the public authorization server, code lookup, sign-in and grant storage in the app: the component never receives the private `device_code` or access/refresh tokens. The visible `userCode` is the human-readable code the user compares with their initiating device, not a credential that lets the device obtain tokens.

```tsx
import { DeviceAuthorizationConsent } from "@aimhuge/auth/client";

// In a Server Component, after authenticating the human and resolving this
// specific pending request from the app's own database:
<DeviceAuthorizationConsent
  key={request.id}
  userCode={request.userCode}
  clientName={request.displayName}
  appName="My app"
  accountLabel={session.email}
  scopes={[{ label: "Read and write social posts", description: "Includes posting and scheduling within your permissions." }]}
  expiresAt={request.expiresAt.toISOString()}
  confirmAction={async (decision) => {
    "use server";
    // Reauthenticate the session and atomically validate request.id, actual
    // scope, pending state and expiry. Return the outcome of that operation.
    return await decideDeviceRequest(request.id, decision);
  }}
/>
```

`confirmAction` receives only `"approve"` or `"deny"`, and returns `{ status: "approved" | "denied" | "expired" }` or `{ status: "error", message: string }` (a safe, user-facing error; never provider exceptions or credentials). Show the server-resolved permissions, expiry and the signed-in account; treat client display names as untrusted text. Render only after the app has resolved a specific pending request; key the instance by the immutable request ID so a different request needs fresh consent. The Approve button requires explicitly matching the code, both buttons are disabled during submission, the countdown is advisory, and the final state follows the server result rather than the requested button.

Do not auto-approve requests when navigating to the verification URI (including a `verification_uri_complete` link). The app must require authenticated human approval, validate CSRF protection, bind consent to the exact user, client, scope and request, and atomically prevent decisions on expired/non-pending requests. The app must implement device-code entropy, user-code rate limits, polling (`authorization_pending`, `slow_down`), expiry, single-use redemption, scoped token issuance/storage/rotation as applicable, and revocation independently on the server. See [RFC 8628](https://www.rfc-editor.org/rfc/rfc8628.html), especially the security considerations. The client-side check, countdown and disabled controls are not authorization boundaries.

### Headless client helper

The root `@aimhuge/auth` entry exports the platform-neutral `discoverDeviceAuthorization(issuer)`, `startDeviceAuthorization(metadata, options)` and `pollDeviceAuthorization(metadata, request, options)`. Use them in the initiating CLI, desktop agent or app, not the human consent page. Provide a registered public client ID; client registration and integration with your MCP client are app-specific.

```ts
import { discoverDeviceAuthorization, startDeviceAuthorization, pollDeviceAuthorization } from "@aimhuge/auth";

const metadata = await discoverDeviceAuthorization("https://your-app.example");
const request = await startDeviceAuthorization(metadata, {
  clientId: "your-registered-client-id",
  scope: "my-app:read",
});
// Present only the verification URI (or verificationUriComplete) and userCode
// to the human. Keep request.deviceCode private; never log the request object.
showToHuman(request.verificationUriComplete ?? request.verificationUri, request.userCode);
const tokens = await pollDeviceAuthorization(metadata, request, { signal: cancellation.signal });
// Use tokens.accessToken with the authorized service. The helper does not log,
// persist, refresh or revoke credentials; the app owns secure credential storage.
```

Discovery, start and polling require an explicitly trusted HTTPS issuer and confine endpoints to its origin. No redirects, ambient cookies or client secrets are used. An injected `fetch` and `AbortSignal` are supported for tests and cancellation. Polling waits the server's interval (five seconds if omitted), increases it by five seconds for every `slow_down`, backs off on connection errors, and stops on denial, expired token or other terminal OAuth errors. Do not run concurrent pollers for one request. A `DeviceAuthorizationError` exposes a fixed error code only; it never copies remote response descriptions or credentials into errors. The server remains authoritative for actual expiry, approval, replay protection and revocation.

## Device authorization server (reusable backend)

`@aimhuge/auth/server` exports `createDeviceAuthorizationServer(config, deps)`, `createSupabaseDeviceStore`, native `DeviceAuthorizationCodeEntry`, `DeviceAuthorizationForm`, `DeviceAuthorizationStatus`, `parseDeviceDecisionForm`, `createDeviceReviewProof`, `verifyDevicePostOrigin`, and `matchesDeviceTokenResource`. This is the common RFC 8628 implementation, not a second OAuth user identity provider. An app retains its own Supabase/identity session, MFA and passkey policy, token table and rotation/revocation implementation, and application/tool authorization.

### Wire the app once

```ts
// lib/device-server.ts (server only; do not import into a client component)
import { createDeviceAuthorizationServer, createSupabaseDeviceStore } from "@aimhuge/auth/server";

export const device = () => createDeviceAuthorizationServer({
  issuer: "https://my-app.example",
  resource: "https://my-app.example/api/mcp",
  verificationUri: "https://my-app.example/device",
  scopes: ["app:read", "app:write"],
  defaultScopes: ["app:read"],
  enabled: () => process.env.DEVICE_AUTH_ENABLED === "1",
  refreshEnabled: () => process.env.OAUTH_REFRESH_ENABLED === "1",
  blockedOwnerId: () => appPasskeyPilotOwnerId(),
  refreshTokenPrefix: "app_rt_",
  // Only use a trusted gateway's verified IP header. Unknown shares a bucket.
  rateIdentity: (request) => request.headers.get("x-vercel-forwarded-for")?.split(",")[0]?.trim() ?? null,
}, {
  store: createSupabaseDeviceStore(serviceRoleClient()),
  // Use getUser + verified getClaims (matching sub), actual non-anonymous
  // status, AAL and the app's existing MFA requirement. No unverified decode.
  readSession: async () => await appVerifiedDeviceSession(),
  verifyDecisionCsrf: async (request) => verifyDevicePostOrigin(request, "https://my-app.example"),
});
```

`readSession` must return `VerifiedDeviceSession` (`userId`, `claimsSubject`, `anonymous`, `aal`, `mfaSatisfied`, optional `accountLabel`) or `null`, with every value from a verified server-side identity. Re-read it at every review and every decision, not from browser-stored state. The factory enforces matching subject, non-anonymous session, MFA policy, passkey-pilot exclusions, and AAL2 for renewable access. No `verifyDecisionCsrf` default exists: a plain POST requires exact-origin validation, and a Next-bound action may only return true for a framework-protected server action with immutable server-bound data. Do not export a raw API that forwards client JSON as `reviewed`.

- Device authorization route: `export const POST = (request: Request) => device().issue(request)`. Returns separate random machine/user codes; only hashes reach the adapter. Request expires in 600s, poll interval 5s. No-store responses, strict form size and duplicate security-field validation.
- Device-only client registration: `device().registerDeviceClient(request)`. Existing mixed OAuth registration should keep its own validated metadata policy; for a device-enabled client call `allowDeviceRegistration(request)` before storage and use a unique public client ID. The shared helper's device-only IDs use `mcp_` + 32 hex digits. Do not turn an existing client into a device-enabled client based on arbitrary caller input.
- Existing OAuth token dispatch: in the device grant branch only, use `exchange(request)` if the body is unread; otherwise `exchangeParams(request, params, bodyRequest)` with a bounded, already-read form body and a verified original POST/content type. Other OAuth grants remain app-owned. All successful minting happens in `pollAndConsume` before secret values are returned. Never log any response body, private device code, bearer, refresh token or signed review proof.
- Discovery: `discoveryMetadata("https://my-app.example/api/oauth/device")` returns the enabled grant/endpoint/scopes. Merge and deduplicate the returned arrays with the app's other advertised grants/scopes; remove the device endpoint and grant when disabled. Don't overwrite the rest of OAuth discovery.
- The MCP/API authorization gate remains app-owned: an already-resolved token with `device_resource` must match the expected audience (use `matchesDeviceTokenResource`), ordinary token scope and owner revocation/expiry still apply, and device/delegated credentials must not be allowed to mint independent API keys or inbound-hook credentials. This helper does not bypass MCP-host permissions or workspace approvals.

### Native review and durable status

An ordinary Server Component calls `device().review(userCode)` after reading the query. If `sign_in_required`, redirect to the app's existing login with a sanitized same-origin return path. For `pending`, render `DeviceAuthorizationForm` with the human code, client name, signed-in account, **server-resolved** scope descriptions and expiry. The `reviewed` object is server-only: never pass it to the browser. A signed proof works with a native HTML POST even when hydration fails or the browser auto-linkifies text. Generate a dedicated, high-entropy server-only signing key; the helper requires at least 32 bytes (length does not guarantee entropy). Do not reuse a public API key, client token or human code.

```tsx
// app/device/page.tsx (after checking the actual review result)
const proof = createDeviceReviewProof(process.env.DEVICE_REVIEW_SIGNING_SECRET!);
if (review.status === "pending") return <DeviceAuthorizationForm
  userCode={review.userCode} clientName={review.clientName}
  accountLabel={review.accountLabel} appName="My app"
  scopes={describeActualScopes(review.reviewed.scope, review.reviewed.offline)}
  expiresAt={review.reviewed.expiresAt} action="/device/decision"
  reviewProof={proof.sign(review.reviewed)} />;
if (review.status === "approved" || review.status === "consumed") {
  // The factory only returns these for the matching approved account.
  return <DeviceAuthorizationStatus status={review.status}/>;
}
```

```ts
// app/device/decision/route.ts — ordinary native POST, no client state required.
// Bound the posted form size before reading, reject unsupported media types,
// and don't use an untrusted Host header to build the redirect URL.
const parsed = parseDeviceDecisionForm(await request.formData());
if (!parsed || !parsed.reviewProof) return new Response("Invalid request", {status:400});
const result = await device().decide({...parsed, verifyReviewProof: proof.verify},request);
// Return HTTP 303 to the canonical /device?user_code=... for success. The
// page checks durable approved/consumed status for the same approved user.
// Denial can display an explicit non-secret confirmation from the POST;
// never infer denial identity from the stored row (approved_user_id is null).
// On failure render/redirect a safe user-facing error, not provider details.
```

`DeviceAuthorizationForm` insists on an explicit match checkbox for approval. Deny bypasses browser required-field validation, not server validation. `parseDeviceDecisionForm` rejects duplicate controls and malformed input; `decide` repeats all checks including session, CSRF, immutable client/resource/scope/expiry, viewer and code, then calls the atomic CAS. Plain HTTP requests require a verified proof; a caller-supplied `reviewed` object cannot substitute. A Next server action alternative may bind `reviewed` during rendering and call `decide({ ...parsed, reviewed })` with no Request only when the adapter verifies the framework's protected action context. If the app switches accounts or a request changes, re-review. Do not auto-approve by opening the URL or using the default button. Native server form and old client callback UI both show an explicit mailto link for actual email addresses instead of bare text that linkifiers can mutate; arbitrary account labels are text.

Use `DeviceAuthorizationCodeEntry` for the GET verification form if desired. Keep the verification page uncacheable, noindex, same-origin, `Referrer-Policy: no-referrer`, `X-Frame-Options: DENY` / CSP `frame-ancestors 'none'`; don't send URLs or form fields to third-party analytics. Don't expose the private machine code on the consent page. Use POST/redirect and durable verified state instead of relying on the client callback surviving rerender. Do not treat displayed approved/consumed as proof an agent's subsequent MCP operation succeeded.

### Storage and token transaction contract

The `DeviceStore` adapter supports any database. It must implement the same transactional rules as the optional Supabase migration: durable rate buckets, independent hash-only request codes, unique insert (no upsert), read by human hash, compare-and-set bound to both hashes + client/resource/scope/offline/verified user + enabled client + pending and expiry, and a poll RPC that locks the request, rechecks policy/expiry/client/audience, increases polling delay, and atomically mints actual hash-only credentials plus marks consumed. A failed insert/rotation family creation rolls back consumption; consumed requests can't issue another token. A denied/blocked/offline-disabled request is terminal. `pollAndConsume` receives **hashes only**, scope policy, current refresh flag/blocked owner and expected lifetimes; it returns only outcome, issued base scope, offline flag and lifetime. The server issues a fresh secret per attempt and returns it only on that successful outcome. No caller-side two-step consume-then-mint; no plaintext token storage.

The supplied [`sql/0001_mcp_device_authorization.sql`](sql/0001_mcp_device_authorization.sql) is an **optional additive migration** for the `mcp_*` schema used by `createSupabaseDeviceStore(service)`. It expects the app's existing `mcp_clients`, `mcp_access_tokens`, `auth.users`; for renewable access it expects an app-owned transactional `start_mcp_oauth_grant` with the same six-argument signature and 3600-second access lifetime plus hash-only rotating refresh family and revocation. The shared SQL owns neither an app's original token tables nor unrelated refresh flow. Leave refresh disabled until that implementation and its audience/replay/revocation tests pass. The Supabase adapter's renewable lifetime is 3600s; custom adapters can choose a different supported lifetime. The migration does not drop data or relax an existing app's fixed scope constraint. New apps must adapt to their own schema and verify service-only grants/RLS before enabling. The app must include device_resource in token lookup and compare it on **all** endpoints; rotation must preserve it. On rollback disable device authorization and leave additive tables/RPCs; revoke issued grants through the app's existing agent settings if appropriate.

For an existing BlastCP deployment with the original locked single-scope RPCs, `createSupabaseDeviceStore(service, { legacyScope: "blastcp:all" })` maps the old signatures and fixed 30-day/1-hour lifetimes, including a precheck of the enabled-client flag. This is a transitional adapter only: the old SQL lacks v2's transactional enabled-client recheck and parameterized scope, so do not use legacy mode for a new app or change client flags concurrently while relying on it. Apply the additive v2 migration after review, then remove `legacyScope`. No need to copy the original BlastCP implementation into Plain Dharma or any other app.

### Tests and rollout

Auth tests include protocol/malformed request handling, authenticated approval and proof/CSRF/account binding, MFA/pilot restrictions, durable status visibility, secret-free adapter arguments, static native form submission, and Supabase RPC mappings. The SQL fixtures are for a **disposable PostgreSQL database only**, never a production project:

```bash
psql -v ON_ERROR_STOP=1 -f packages/auth/test-fixtures/device-authorization-schema.sql \
  -f packages/auth/sql/0001_mcp_device_authorization.sql \
  -f packages/auth/test-fixtures/device-authorization-checks.sql
```

The fixture token-mint function validates the integration contract, not a deployed refresh rotation implementation. Before enabling an app, run its own migration/rotation tests, confirm exact production project, feature flag, session/AAL/CSRF and canonical URLs, use the normal deploy, then verify a real human-approved test connection and revocation (only disposable test grant). Do not enable previews automatically or create grants as part of package installation.
