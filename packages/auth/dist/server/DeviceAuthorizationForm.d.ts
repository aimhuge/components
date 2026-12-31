import type { DeviceAuthorizationScope } from "../client/DeviceAuthorizationConsent.js";
export type DeviceDecisionFormInput = {
    userCode: string;
    decision: "approve" | "deny";
    codeMatched: boolean;
    reviewProof?: string;
    csrfToken?: string;
};
/** Untrusted FormData parser: duplicates, invalid code and approval without attestation all fail closed. */
export declare function parseDeviceDecisionForm(data: FormData): DeviceDecisionFormInput | null;
export type DeviceAuthorizationFormProps = {
    userCode: string;
    clientName: string;
    scopes: readonly DeviceAuthorizationScope[];
    expiresAt: string;
    accountLabel?: string;
    appName?: string;
    /** Same-origin relative POST path, or a Next server action that returns via durable page state/redirect. */
    action: string | ((formData: FormData) => void | Promise<void>);
    /** Signed immutable review proof for plain HTTP POST (mandatory there); never private device code/token. */
    reviewProof?: string;
    csrfToken?: string;
    error?: string;
};
export declare function DeviceAuthorizationStatus({ status }: {
    status: "approved" | "consumed" | "denied" | "expired" | "invalid";
}): import("react").JSX.Element;
/** Entry point for typing a human verification code; no private device_code. */
export declare function DeviceAuthorizationCodeEntry({ action, message, appName }: {
    action: string;
    message?: string;
    appName?: string;
}): import("react").JSX.Element;
/**
 * Native form rendered on the server. No JavaScript/hydration required for approval.
 * An approval requires an explicit match checkbox; denial bypasses the browser's
 * required-field validation only. The server must parse and revalidate both paths,
 * authenticate the current account, verify CSRF and bind the exact reviewed request.
 * Return via POST/redirect to server-rendered durable status; never rely on a client
 * callback surviving a navigation. This UI never receives a machine code or token.
 */
export declare function DeviceAuthorizationForm({ userCode, clientName, scopes, expiresAt, accountLabel, appName, action, reviewProof, csrfToken, error }: DeviceAuthorizationFormProps): import("react").JSX.Element;
