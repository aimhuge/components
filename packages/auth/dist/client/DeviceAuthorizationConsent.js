"use client";
import { jsx as _jsx, jsxs as _jsxs, Fragment as _Fragment } from "react/jsx-runtime";
import { DeviceAccountLabel } from "../DeviceAccountLabel.js";
import { useEffect, useId, useRef, useState } from "react";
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
export function DeviceAuthorizationConsent({ userCode, clientName, scopes, expiresAt, confirmAction, accountLabel, appName, }) {
    const titleId = useId();
    const codeId = useId();
    const expiresId = useId();
    const [matched, setMatched] = useState(false);
    // No Date.now() during hydration: the initial render is identical on client
    // and server. Approval remains disabled until the browser checks expiry.
    const [now, setNow] = useState(null);
    const [busy, setBusy] = useState(null);
    const [result, setResult] = useState(null);
    const inFlight = useRef(false);
    const settled = useRef(false);
    const expiry = Date.parse(expiresAt);
    const reviewable = userCode.trim() !== "" && clientName.trim() !== "" &&
        scopes.length > 0 && scopes.every((scope) => scope.label.trim() !== "");
    const expired = !Number.isFinite(expiry) || (now !== null && now >= expiry);
    useEffect(() => {
        const tick = () => setNow(Date.now());
        tick();
        const timer = setInterval(tick, 1000);
        return () => clearInterval(timer);
    }, [expiresAt]);
    async function decide(decision) {
        if (inFlight.current || settled.current || !reviewable || now === null ||
            !Number.isFinite(expiry) || Date.now() >= expiry || (decision === "approve" && !matched))
            return;
        inFlight.current = true;
        setBusy(decision);
        setResult(null);
        try {
            const response = await confirmAction(decision);
            // A malformed response is not a successful authorization. A terminal
            // result from the server, not the requested button, determines the UI.
            switch (response?.status) {
                case "approved":
                case "denied":
                case "expired":
                    settled.current = true;
                    setResult(response);
                    break;
                case "error":
                    setResult(response);
                    break;
                default:
                    setResult({ status: "error", message: "The request could not be confirmed. Check its status before trying again." });
            }
        }
        catch {
            // Do not expose exception messages (which could include sensitive data).
            setResult({ status: "error", message: "The request could not be confirmed. Check its status before trying again." });
        }
        finally {
            inFlight.current = false;
            setBusy(null);
        }
    }
    const terminal = result?.status === "approved" || result?.status === "denied" || result?.status === "expired";
    const remainingSeconds = now === null ? null : Math.max(0, Math.ceil((expiry - now) / 1000));
    const countdown = remainingSeconds === null || !Number.isFinite(remainingSeconds)
        ? null
        : `${Math.floor(remainingSeconds / 60)}:${String(remainingSeconds % 60).padStart(2, "0")}`;
    const disabled = busy !== null || now === null || expired || terminal || !reviewable;
    if (terminal || (expired && busy === null) || !reviewable) {
        const status = terminal ? result.status : expired ? "expired" : "invalid";
        const copy = {
            approved: ["Connection approved", "Return to the device that requested access. You can close this page."],
            denied: ["Connection denied", "You did not grant this request access. You can close this page."],
            expired: ["Request expired", "Start a new authorization request from the device you want to connect."],
            invalid: ["Request unavailable", "The request does not contain enough information to review. Start a new request from your device."],
        }[status];
        return (_jsx("section", { "aria-labelledby": titleId, className: "w-full rounded-md border border-auth-ink/15 bg-auth-panel px-5 py-5", children: _jsxs("div", { role: "status", "aria-live": "polite", children: [_jsx("h2", { id: titleId, className: "font-display text-xl font-bold text-auth-ink", children: copy[0] }), _jsx("p", { className: "mt-2 text-sm text-auth-muted", children: copy[1] })] }) }));
    }
    return (_jsxs("section", { "aria-labelledby": titleId, className: "w-full rounded-md border border-auth-ink/15 bg-auth-panel px-5 py-5", children: [_jsxs("h2", { id: titleId, className: "font-display text-xl font-bold text-auth-ink", children: ["Connect a device", appName ? ` to ${appName}` : "", "?"] }), _jsxs("p", { className: "mt-2 text-sm text-auth-muted", children: ["Request from ", _jsx("strong", { className: "break-words text-auth-ink", children: clientName }), ". Only approve if you started this connection on a device you trust."] }), accountLabel && (_jsxs("p", { className: "mt-2 break-words text-sm text-auth-muted", children: ["Signed in as ", _jsx("strong", { className: "text-auth-ink", children: _jsx(DeviceAccountLabel, { label: accountLabel }) })] })), _jsxs("div", { className: "mt-5 rounded-md border border-auth-ink/15 px-4 py-3 text-center", children: [_jsx("p", { className: "text-sm font-semibold text-auth-muted", children: "Match the code on your device" }), _jsx("p", { id: codeId, className: "mt-1 break-all font-mono text-2xl font-bold tracking-widest text-auth-ink select-all", children: userCode }), _jsxs("p", { id: expiresId, className: "mt-2 text-xs text-auth-muted", children: ["Request expires", countdown === null ? " shortly" : _jsxs(_Fragment, { children: [" in ", _jsx("span", { className: "font-mono tabular-nums", children: countdown })] }), "."] })] }), _jsxs("div", { className: "mt-5", children: [_jsx("h3", { className: "text-sm font-semibold text-auth-ink", children: "This connection will be able to:" }), _jsx("ul", { className: "mt-2 list-disc space-y-2 pl-5 text-sm text-auth-ink", children: scopes.map((scope, index) => (_jsxs("li", { className: "break-words", children: [_jsx("span", { className: "font-medium", children: scope.label }), scope.description && _jsx("p", { className: "mt-0.5 text-auth-muted", children: scope.description })] }, index))) })] }), _jsxs("label", { className: "mt-5 flex cursor-pointer items-start gap-2.5 text-sm text-auth-ink", children: [_jsx("input", { type: "checkbox", checked: matched, onChange: (event) => setMatched(event.currentTarget.checked), disabled: disabled, "aria-describedby": `${codeId} ${expiresId}`, className: "mt-0.5 h-4 w-4 shrink-0 accent-accent" }), "I started this request, and the code matches the one on my device."] }), result?.status === "error" && (_jsx("p", { role: "alert", className: "mt-3 break-words text-sm text-rose-600", children: result.message })), _jsxs("div", { className: "mt-5 flex flex-wrap gap-2", children: [_jsx("button", { type: "button", onClick: () => void decide("deny"), disabled: disabled, "aria-busy": busy === "deny", className: "min-w-24 flex-1 rounded-md border border-auth-ink/20 px-4 py-2.5 text-sm font-semibold text-auth-ink hover:border-auth-ink/40 disabled:cursor-not-allowed disabled:opacity-50", children: busy === "deny" ? "Denying…" : "Deny" }), _jsx("button", { type: "button", onClick: () => void decide("approve"), disabled: disabled || !matched, "aria-busy": busy === "approve", className: "min-w-24 flex-1 rounded-md bg-accent px-4 py-2.5 text-sm font-semibold text-accent-ink hover:bg-accent-hover disabled:cursor-not-allowed disabled:opacity-50", children: busy === "approve" ? "Approving…" : "Approve connection" })] })] }));
}
