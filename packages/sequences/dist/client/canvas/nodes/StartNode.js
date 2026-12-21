"use client";
import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { Play } from "lucide-react";
import { describeSendWindow } from "../../../send-window.js";
import { useEditorConfig } from "../../config.js";
import { NodeMeta, NodeShell, SourceHandle } from "./chrome.js";
/** Where every enrollment enters. It isn't a step — selecting it opens the
 *  sequence's own settings — so it reads as the header of the flow, not a card
 *  in it: accent-tinted, no issue dot, no target handle. */
export function StartNode({ data, selected }) {
    const config = useEditorConfig();
    return (_jsxs(NodeShell, { selected: selected, 
        // Tinted so it reads as the head of the flow — but the tint must not beat
        // the selected border, or selecting Start looks like nothing happened.
        className: `justify-center !bg-[color-mix(in_oklab,var(--seq-surface-3)_93%,var(--seq-accent))] ${selected ? "" : "!border-seq-accent/45"}`, children: [_jsx(NodeMeta, { icon: Play, label: "Start" }), _jsx("p", { className: "mt-1 truncate text-[11px] text-seq-foreground", children: config.startSummary ? (config.startSummary({ trigger: data.trigger, fromEmail: data.fromEmail })) : data.fromEmail ? (_jsxs("span", { className: "text-seq-foreground", children: ["from ", data.fromEmail] })) : ("Manual enrolment") }), _jsx("p", { className: "truncate text-[11px] text-seq-muted", children: describeSendWindow(data.sendWindow) }), typeof data.enrolled === "number" && (_jsxs("p", { className: "mt-1 truncate font-mono text-[10px] text-seq-muted", title: "As of page load", children: [data.enrolled, " enrolled \u00B7 ", data.active, " active \u00B7 ", data.completed, " done"] })), _jsx(SourceHandle, {})] }));
}
