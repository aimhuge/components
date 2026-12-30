export type DeviceAuthorizationDecision = "approve" | "deny";
export type DeviceAuthorizationResult = {
    status: "approved" | "denied" | "expired";
} | {
    status: "error";
    message: string;
};
export type DeviceAuthorizationScope = {
    label: string;
    description?: string;
};
export type DeviceAuthorizationConsentProps = {
    /** The short, human-readable user code, never the private device_code. */
    userCode: string;
    /** Requesting client's display name. Treat as untrusted text, not proof of identity. */
    clientName: string;
    /** Human-readable descriptions of the actual server-resolved permissions. */
    scopes: readonly DeviceAuthorizationScope[];
    /** ISO 8601 instant when the device request (not the issued grant) expires. */
    expiresAt: string;
    /** Bind an app-controlled server action to this exact request; it must revalidate consent. */
    confirmAction: (decision: DeviceAuthorizationDecision) => Promise<DeviceAuthorizationResult>;
    accountLabel?: string;
    appName?: string;
};
/**
 * Explicit, human-in-the-loop consent for a device authorization request.
 *
 * This component is deliberately not an OAuth server. It receives a public request's
 * review details, never handles device codes/tokens, and calls the app's server
 * action only after a separate approve or deny click. The app must enforce
 * authentication, request identity, scope, expiration, CSRF protection, atomic
 * one-time decisions, and token issuance/revocation on the server. The timer and
 * checkbox are UI aids, never substitutes for those checks.
 *
 * Render a new keyed instance whenever the reviewed request changes.
 */
export declare function DeviceAuthorizationConsent({ userCode, clientName, scopes, expiresAt, confirmAction, accountLabel, appName, }: DeviceAuthorizationConsentProps): import("react").JSX.Element;
