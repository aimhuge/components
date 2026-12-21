"use client";
import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { Plus } from "lucide-react";
import { useCanvasApi } from "../canvas-context.js";
import { TargetHandle } from "./chrome.js";
/** Every open slot in the tree. Dashed and dim until you go near it — the
 *  canvas should read as the flow you built, not as a field of buttons. */
export function GhostNode({ data }) {
    const api = useCanvasApi();
    return (_jsxs("button", { type: "button", title: "Add a step", onClick: (e) => api.openPicker(data.parentId, data.slot, e.currentTarget.getBoundingClientRect()), className: "nodrag nopan flex h-full w-full items-center justify-center rounded-full border border-dashed border-seq-muted/60 text-seq-muted opacity-75 transition-all duration-150 hover:scale-110 hover:border-seq-accent hover:bg-seq-accent/10 hover:text-seq-accent hover:opacity-100", children: [_jsx(TargetHandle, {}), _jsx(Plus, { className: "h-3.5 w-3.5", strokeWidth: 2.5 })] }));
}
