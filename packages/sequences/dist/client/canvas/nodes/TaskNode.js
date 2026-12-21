"use client";
import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { CheckSquare } from "lucide-react";
import { Chip, IssueDot, NodeMeta, NodeShell, SourceHandle, TargetHandle } from "./chrome.js";
/**
 * The only node that addresses the TEAM rather than the lead, so it says so on
 * its face: a "You" chip where an email wears "Template"/"AI". Otherwise it's
 * the same card, because a task is a real step in the flow — it just happens in
 * somebody's inbox instead of the recipient's.
 *
 * Shorter than an email node: the title is the whole instruction and the note
 * is context, so one line of each is all there is to show.
 */
export function TaskNode({ data, selected }) {
    const step = data.step;
    const title = step.title?.trim();
    const note = step.note?.trim();
    return (_jsxs(NodeShell, { selected: selected, level: data.level, children: [_jsx(TargetHandle, {}), _jsxs(NodeMeta, { icon: CheckSquare, label: "Task", children: [_jsx(IssueDot, { level: data.level }), _jsx(Chip, { children: "You" })] }), _jsx("p", { className: `mt-1.5 truncate text-[13px] font-medium ${title ? "text-seq-foreground" : "text-seq-muted"}`, children: title || "(no title)" }), note && _jsx("p", { className: "mt-0.5 truncate text-[11px] leading-snug text-seq-muted", children: note }), _jsx(SourceHandle, {})] }));
}
