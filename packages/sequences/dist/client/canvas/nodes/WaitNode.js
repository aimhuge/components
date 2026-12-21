"use client";
import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { Clock } from "lucide-react";
import { cx, IssueDot, SourceHandle, TargetHandle } from "./chrome.js";
/** A wait isn't a thing that happens, it's a gap between things — so it draws
 *  as a narrow inert pill rather than a card, and the eye skips over it the way
 *  it should. */
export function WaitNode({ data, selected }) {
    return (_jsxs("div", { className: cx("flex h-full w-full cursor-pointer items-center justify-center gap-1.5 rounded-full border bg-seq-card-border/25 px-3 transition-[border-color,box-shadow] duration-150", selected
            ? "border-seq-accent shadow-[0_0_0_3px_var(--seq-accent-dim)]"
            : data.level === "error"
                ? "border-red-500/45"
                : "border-seq-card-border hover:border-seq-muted/40"), children: [_jsx(TargetHandle, {}), _jsx(Clock, { className: "h-3 w-3 shrink-0 text-seq-muted", strokeWidth: 2 }), _jsx("span", { className: "font-mono text-[10px] uppercase tracking-[0.14em] text-seq-muted", children: data.label }), _jsx(IssueDot, { level: data.level }), _jsx(SourceHandle, {})] }));
}
