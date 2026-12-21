"use client";
import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { Split } from "lucide-react";
import { describeCondition } from "../../../conditions.js";
import { useEditorConfig } from "../../config.js";
import { IssueDot, NodeMeta, NodeShell, SourceHandle, TargetHandle } from "./chrome.js";
/**
 * Yes/No live on the node, under their own outgoing handles, rather than as
 * labels floating on the wires: the two answers belong to the question, and a
 * chip pinned to the edge drifts as soon as a subtree grows and pushes the
 * column sideways.
 */
export function BranchNode({ data, selected }) {
    const step = data.step;
    const config = useEditorConfig();
    const title = describeCondition(config.conditions, step.condition, config.describeHints);
    return (_jsxs(NodeShell, { selected: selected, level: data.level, children: [_jsx(TargetHandle, {}), _jsx(NodeMeta, { icon: Split, label: "Branch", children: _jsx(IssueDot, { level: data.level }) }), _jsx("p", { className: "mt-1 line-clamp-2 text-[12px] leading-snug text-seq-foreground", children: title }), data.branchStats && (_jsxs("p", { className: "mt-0.5 font-mono text-[10px] text-seq-muted", children: [data.branchStats.yes, " yes \u00B7 ", data.branchStats.no, " no"] })), _jsxs("div", { className: "mt-auto flex items-end justify-between pt-1 font-mono text-[9px] uppercase tracking-[0.14em]", children: [_jsx("span", { className: "text-seq-foreground", children: "Yes" }), _jsx("span", { className: "text-seq-muted", children: "No" })] }), _jsx(SourceHandle, { id: "yes", left: "28%" }), _jsx(SourceHandle, { id: "no", left: "72%" })] }));
}
