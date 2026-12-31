import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { DeviceAccountLabel } from "../DeviceAccountLabel.js";
import { normalizeDeviceUserCode, formatDeviceUserCode } from "./device-authorization.js";
/** Untrusted FormData parser: duplicates, invalid code and approval without attestation all fail closed. */
export function parseDeviceDecisionForm(data) {
    const one = (name, required = true) => {
        const values = data.getAll(name);
        if (!values.length && !required)
            return undefined;
        return values.length === 1 && typeof values[0] === "string" ? values[0] : null;
    };
    const code = normalizeDeviceUserCode(one("user_code")), decision = one("decision"), matched = one("code_matched", false), proof = one("review_proof", false), csrf = one("csrf_token", false);
    if (!code || (decision !== "approve" && decision !== "deny") || (matched !== undefined && matched !== "yes") ||
        (decision === "approve" && matched !== "yes") || proof === null || csrf === null || (proof !== undefined && (!proof || proof.length > 128)) || (csrf !== undefined && (!csrf || csrf.length > 1024)))
        return null;
    return { userCode: formatDeviceUserCode(code), decision, codeMatched: matched === "yes", ...(proof ? { reviewProof: proof } : {}), ...(csrf ? { csrfToken: csrf } : {}) };
}
export function DeviceAuthorizationStatus({ status }) {
    const copy = { approved: ["Connection approved", "Return to the device that requested access. You can close this page."], consumed: ["Connection approved", "The requesting device has received its authorization. You can close this page."], denied: ["Connection denied", "You did not grant this request access. You can close this page."], expired: ["Request expired", "Start a new authorization request from the device you want to connect."], invalid: ["Request unavailable", "The request cannot be reviewed. Start a new request from your device."] }[status];
    return _jsxs("section", { className: "w-full rounded-md border border-auth-ink/15 bg-auth-panel px-5 py-5", role: "status", children: [_jsx("h2", { className: "font-display text-xl font-bold text-auth-ink", children: copy[0] }), _jsx("p", { className: "mt-2 text-sm text-auth-muted", children: copy[1] })] });
}
function safeAction(action) {
    if (!action.startsWith("/") || action.startsWith("//") || action.includes("\\"))
        return false;
    try {
        const url = new URL(action, "https://auth.invalid");
        return url.origin === "https://auth.invalid" && !url.hash;
    }
    catch {
        return false;
    }
}
/** Entry point for typing a human verification code; no private device_code. */
export function DeviceAuthorizationCodeEntry({ action, message, appName }) {
    if (!safeAction(action))
        return _jsx(DeviceAuthorizationStatus, { status: "invalid" });
    return _jsxs("section", { className: "w-full rounded-md border border-auth-ink/15 bg-auth-panel px-5 py-5", children: [_jsxs("h2", { className: "font-display text-xl font-bold text-auth-ink", children: ["Connect a device", appName ? ` to ${appName}` : ""] }), _jsx("p", { className: "mt-2 text-sm text-auth-muted", children: "Enter the code your device displayed. Only approve a connection you initiated." }), message && _jsx("p", { role: "alert", className: "mt-3 text-sm text-auth-ink", children: message }), _jsxs("form", { method: "get", action: action, className: "mt-5 space-y-3", children: [_jsxs("label", { className: "block text-sm font-semibold text-auth-ink", children: ["Verification code", _jsx("input", { name: "user_code", type: "text", required: true, maxLength: 16, autoComplete: "off", autoCapitalize: "characters", spellCheck: false, placeholder: "ABCDE-12345", className: "mt-1 w-full rounded-md border border-auth-ink/20 bg-auth-field px-3 py-2 font-mono text-xl text-auth-field-ink" })] }), _jsx("button", { type: "submit", className: "w-full rounded-md bg-accent px-4 py-2.5 text-sm font-semibold text-accent-ink", children: "Review connection" })] })] });
}
/**
 * Native form rendered on the server. No JavaScript/hydration required for approval.
 * An approval requires an explicit match checkbox; denial bypasses the browser's
 * required-field validation only. The server must parse and revalidate both paths,
 * authenticate the current account, verify CSRF and bind the exact reviewed request.
 * Return via POST/redirect to server-rendered durable status; never rely on a client
 * callback surviving a navigation. This UI never receives a machine code or token.
 */
export function DeviceAuthorizationForm({ userCode, clientName, scopes, expiresAt, accountLabel, appName, action, reviewProof, csrfToken, error }) {
    const code = normalizeDeviceUserCode(userCode), expiry = Date.parse(expiresAt);
    const native = typeof action === "string";
    if (!code || !clientName.trim() || scopes.length === 0 || scopes.some(s => !s.label.trim()) || (native && (!safeAction(action) || !reviewProof)))
        return _jsx(DeviceAuthorizationStatus, { status: "invalid" });
    if (!Number.isFinite(expiry) || expiry <= Date.now())
        return _jsx(DeviceAuthorizationStatus, { status: "expired" });
    return _jsxs("section", { className: "w-full rounded-md border border-auth-ink/15 bg-auth-panel px-5 py-5", children: [_jsxs("h2", { className: "font-display text-xl font-bold text-auth-ink", children: ["Connect a device", appName ? ` to ${appName}` : "", "?"] }), _jsxs("p", { className: "mt-2 text-sm text-auth-muted", children: ["Request from ", _jsx("strong", { className: "text-auth-ink break-words", children: clientName }), ". Only approve if you started this connection on a device you trust."] }), accountLabel && _jsxs("p", { className: "mt-2 text-sm text-auth-muted break-words", children: ["Signed in as ", _jsx("strong", { className: "text-auth-ink", children: _jsx(DeviceAccountLabel, { label: accountLabel }) })] }), _jsxs("div", { className: "mt-5 rounded-md border border-auth-ink/15 px-4 py-3 text-center", children: [_jsx("p", { className: "text-sm font-semibold text-auth-muted", children: "Match the code on your device" }), _jsx("p", { className: "mt-1 break-all font-mono text-2xl font-bold tracking-widest text-auth-ink select-all", children: formatDeviceUserCode(code) }), _jsxs("p", { className: "mt-2 text-xs text-auth-muted", children: ["Request expires at ", _jsxs("time", { dateTime: new Date(expiry).toISOString(), children: [new Date(expiry).toISOString().slice(11, 16), " UTC"] }), "."] })] }), _jsx("h3", { className: "mt-5 text-sm font-semibold text-auth-ink", children: "This connection will be able to:" }), _jsx("ul", { className: "mt-2 list-disc space-y-2 pl-5 text-sm text-auth-ink", children: scopes.map((scope, index) => _jsxs("li", { className: "break-words", children: [_jsx("span", { className: "font-medium", children: scope.label }), scope.description && _jsx("p", { className: "mt-0.5 text-auth-muted", children: scope.description })] }, index)) }), _jsxs("form", { action: action, ...(native ? { method: "post" } : {}), children: [_jsx("input", { type: "hidden", name: "user_code", value: formatDeviceUserCode(code) }), reviewProof && _jsx("input", { type: "hidden", name: "review_proof", value: reviewProof }), csrfToken && _jsx("input", { type: "hidden", name: "csrf_token", value: csrfToken }), _jsxs("label", { className: "mt-5 flex cursor-pointer items-start gap-2.5 text-sm text-auth-ink", children: [_jsx("input", { type: "checkbox", name: "code_matched", value: "yes", required: true, className: "mt-0.5 h-4 w-4 shrink-0 accent-accent" }), " I started this request, and the code matches the one on my device."] }), error && _jsx("p", { role: "alert", className: "mt-3 break-words text-sm text-rose-600", children: error }), _jsxs("div", { className: "mt-5 flex flex-wrap gap-2", children: [_jsx("button", { type: "submit", name: "decision", value: "deny", formNoValidate: true, className: "min-w-24 flex-1 rounded-md border border-auth-ink/20 px-4 py-2.5 text-sm font-semibold text-auth-ink hover:border-auth-ink/40", children: "Deny" }), _jsx("button", { type: "submit", name: "decision", value: "approve", className: "min-w-24 flex-1 rounded-md bg-accent px-4 py-2.5 text-sm font-semibold text-accent-ink hover:bg-accent-hover", children: "Approve connection" })] })] })] });
}
