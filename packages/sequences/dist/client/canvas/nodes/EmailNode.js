"use client";
import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { Mail } from "lucide-react";
import { Chip, IssueDot, NodeMeta, NodeShell, SourceHandle, TargetHandle } from "./chrome.js";
/**
 * The only node that carries content, so it gets the only two lines of prose on
 * the canvas: what the recipient will see in their inbox list (the subject) and
 * the opening of the body. An AI step can't show either before it renders, so
 * it says so plainly and previews the instructions instead.
 */
export function EmailNode({ data, selected }) {
    const step = data.step;
    const ai = step.mode === "ai";
    const title = ai ? "Written per lead at send time" : step.subject?.trim() || "(no subject)";
    const body = ai ? step.aiInstructions?.trim() || "(no instructions)" : step.body?.trim() || "(empty body)";
    const empty = ai ? !step.aiInstructions?.trim() : !step.subject?.trim();
    return (_jsxs(NodeShell, { selected: selected, level: data.level, children: [_jsx(TargetHandle, {}), _jsxs(NodeMeta, { icon: Mail, label: data.label, children: [_jsx(IssueDot, { level: data.level }), _jsx(Chip, { tone: ai ? "accent" : "muted", children: ai ? "AI" : "Template" })] }), _jsx("p", { className: `mt-1.5 truncate text-[13px] font-medium ${empty || ai ? "text-seq-muted" : "text-seq-foreground"} ${ai ? "italic" : ""}`, children: title }), _jsx("p", { className: "mt-0.5 line-clamp-2 text-[11px] leading-snug text-seq-muted", children: body }), data.emailStats && (_jsxs("p", { className: "mt-0.5 font-mono text-[10px] text-seq-muted", children: [data.emailStats.sent, " sent", data.emailStats.failed > 0 && _jsxs("span", { className: "text-red-400", children: [" \u00B7 ", data.emailStats.failed, " failed"] })] })), _jsx(SourceHandle, {})] }));
}
