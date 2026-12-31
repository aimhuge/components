import { jsx as _jsx } from "react/jsx-runtime";
/** Explicitly link a plain email, so browser/extension auto-linkifiers cannot
 * mutate that text before hydration. Arbitrary account labels are never URLs. */
export function DeviceAccountLabel({ label }) {
    const email = /^([A-Za-z0-9.!#$%&'*+/=?^_`{|}~-]{1,64})@([A-Za-z0-9](?:[A-Za-z0-9.-]{0,251}[A-Za-z0-9])?)$/.exec(label);
    if (email && email[1] && email[2])
        return _jsx("a", { href: `mailto:${encodeURIComponent(email[1])}@${email[2]}`, className: "text-auth-ink", children: label });
    return _jsx("span", { children: label });
}
