"use client";
import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Background, BackgroundVariant, Controls, ReactFlow, ReactFlowProvider, useReactFlow, } from "@xyflow/react";
import { CanvasContext } from "./canvas-context.js";
import { buildFlow, START_NODE_ID } from "./flow-model.js";
import { EdgeWithInsert } from "./EdgeWithInsert.js";
import { StepPicker } from "./StepPicker.js";
import { BranchDeleteConfirm } from "./BranchDeleteConfirm.js";
import { StartNode } from "./nodes/StartNode.js";
import { EmailNode } from "./nodes/EmailNode.js";
import { WaitNode } from "./nodes/WaitNode.js";
import { TaskNode } from "./nodes/TaskNode.js";
import { BranchNode } from "./nodes/BranchNode.js";
import { GhostNode } from "./nodes/GhostNode.js";
// Module scope: a fresh object here re-registers every node type on each render.
const nodeTypes = {
    start: StartNode,
    email: EmailNode,
    wait: WaitNode,
    task: TaskNode,
    branch: BranchNode,
    ghost: GhostNode,
};
const edgeTypes = { insert: EdgeWithInsert };
export function SequenceCanvas(props) {
    return (_jsx(ReactFlowProvider, { children: _jsx(CanvasInner, { ...props }) }));
}
function CanvasInner({ graph, settings, trigger, fromEmail, issues, selected, stats, onSelect, onInsert, onRemove, onUndo, }) {
    const { fitView } = useReactFlow();
    const [picker, setPicker] = useState(null);
    const [confirmBranch, setConfirmBranch] = useState(null);
    const { nodes, edges } = useMemo(() => buildFlow({
        graph,
        sendWindow: settings.sendWindow,
        trigger,
        fromEmail,
        issues,
        selected,
        stats,
    }), [graph, settings.sendWindow, trigger, fromEmail, issues, selected, stats]);
    const api = useMemo(() => ({
        openPicker: (parentId, slot, anchor) => setPicker({ parentId, slot, anchor }),
    }), []);
    // Re-fit only when the shape changed. Refitting on every keystroke would
    // yank the canvas out from under whoever is typing in the inspector.
    const shape = nodes.length;
    const lastShape = useRef(shape);
    useEffect(() => {
        if (lastShape.current === shape)
            return;
        lastShape.current = shape;
        const t = setTimeout(() => void fitView({ padding: 0.2, maxZoom: 1, duration: 220 }), 40);
        return () => clearTimeout(t);
    }, [shape, fitView]);
    const requestRemove = useCallback((id) => {
        const step = graph.nodes[id];
        if (!step)
            return;
        // Removing a branch destroys one subtree whatever happens — always ask.
        if (step.kind === "branch" && (step.yes || step.no))
            setConfirmBranch(id);
        else
            onRemove(id);
    }, [graph, onRemove]);
    useEffect(() => {
        const onKey = (e) => {
            const t = e.target;
            if (t && (/^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName) || t.isContentEditable))
                return;
            if (e.key === "Escape") {
                onSelect(null);
                return;
            }
            if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "z") {
                e.preventDefault();
                onUndo();
                return;
            }
            if (e.key !== "Delete" && e.key !== "Backspace")
                return;
            if (!selected || selected === START_NODE_ID)
                return;
            e.preventDefault();
            requestRemove(selected);
        };
        document.addEventListener("keydown", onKey);
        return () => document.removeEventListener("keydown", onKey);
    }, [selected, onSelect, onUndo, requestRemove]);
    const onNodeClick = useCallback((_, node) => {
        if (node.type === "ghost")
            return;
        onSelect(node.id);
    }, [onSelect]);
    return (_jsx(CanvasContext.Provider, { value: api, children: _jsxs("div", { className: "relative h-full w-full", children: [_jsxs(ReactFlow, { nodes: nodes, edges: edges, nodeTypes: nodeTypes, edgeTypes: edgeTypes, onNodeClick: onNodeClick, onPaneClick: () => onSelect(null), nodesDraggable: false, nodesConnectable: false, nodesFocusable: false, edgesFocusable: false, elementsSelectable: true, panOnScroll: true, zoomOnScroll: false, zoomOnPinch: true, minZoom: 0.3, maxZoom: 1.5, 
                    // The canvas handles its own Delete so a branch can ask first.
                    deleteKeyCode: null, multiSelectionKeyCode: null, selectionKeyCode: null, fitView: true, fitViewOptions: { padding: 0.2, maxZoom: 1 }, proOptions: { hideAttribution: true }, className: "!bg-transparent", children: [_jsx(Background, { variant: BackgroundVariant.Dots, gap: 18, size: 1, color: "var(--seq-card-border)" }), _jsx(Controls, { showInteractive: false, className: "!bottom-4 !left-4 !shadow-none [&>button:hover]:!bg-seq-surface-3 [&>button:hover]:!fill-seq-foreground [&>button]:!border-seq-card-border [&>button]:!bg-seq-surface-2 [&>button]:!fill-seq-muted" })] }), picker && (_jsx(StepPicker, { anchor: picker.anchor, onClose: () => setPicker(null), onPick: (kind) => {
                        onInsert(picker.parentId, picker.slot, kind);
                        setPicker(null);
                    } })), confirmBranch && (_jsx(BranchDeleteConfirm, { onCancel: () => setConfirmBranch(null), onConfirm: (keep) => {
                        onRemove(confirmBranch, keep);
                        setConfirmBranch(null);
                    } }))] }) }));
}
