"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Background,
  BackgroundVariant,
  Controls,
  ReactFlow,
  ReactFlowProvider,
  useReactFlow,
  type Node,
} from "@xyflow/react";
import type { Issue } from "../../validate.js";
import type { SequenceNodeStats } from "../../node-stats.js";
import type { BaseCondition, SequenceGraph, SequenceSettings, Slot, StepKind } from "../../types.js";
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

export interface SequenceCanvasProps {
  graph: SequenceGraph<BaseCondition>;
  settings: SequenceSettings;
  trigger: unknown;
  fromEmail: string | null;
  issues: Issue[];
  selected: string | "start" | null;
  /** Null for a draft sequence — every node renders with no stat line. */
  stats: SequenceNodeStats | null;
  onSelect: (id: string | "start" | null) => void;
  onInsert: (parentId: string | null, slot: Slot, kind: StepKind) => void;
  onRemove: (id: string, keep?: "yes" | "no") => void;
  onUndo: () => void;
}

export function SequenceCanvas(props: SequenceCanvasProps) {
  return (
    <ReactFlowProvider>
      <CanvasInner {...props} />
    </ReactFlowProvider>
  );
}

function CanvasInner({
  graph,
  settings,
  trigger,
  fromEmail,
  issues,
  selected,
  stats,
  onSelect,
  onInsert,
  onRemove,
  onUndo,
}: SequenceCanvasProps) {
  const { fitView } = useReactFlow();
  const [picker, setPicker] = useState<{ parentId: string | null; slot: Slot; anchor: DOMRect } | null>(null);
  const [confirmBranch, setConfirmBranch] = useState<string | null>(null);

  const { nodes, edges } = useMemo(
    () =>
      buildFlow({
        graph,
        sendWindow: settings.sendWindow,
        trigger,
        fromEmail,
        issues,
        selected,
        stats,
      }),
    [graph, settings.sendWindow, trigger, fromEmail, issues, selected, stats],
  );

  const api = useMemo(
    () => ({
      openPicker: (parentId: string | null, slot: Slot, anchor: DOMRect) => setPicker({ parentId, slot, anchor }),
    }),
    [],
  );

  // Re-fit only when the shape changed. Refitting on every keystroke would
  // yank the canvas out from under whoever is typing in the inspector.
  const shape = nodes.length;
  const lastShape = useRef(shape);
  useEffect(() => {
    if (lastShape.current === shape) return;
    lastShape.current = shape;
    const t = setTimeout(() => void fitView({ padding: 0.2, maxZoom: 1, duration: 220 }), 40);
    return () => clearTimeout(t);
  }, [shape, fitView]);

  const requestRemove = useCallback(
    (id: string) => {
      const step = graph.nodes[id];
      if (!step) return;
      // Removing a branch destroys one subtree whatever happens — always ask.
      if (step.kind === "branch" && (step.yes || step.no)) setConfirmBranch(id);
      else onRemove(id);
    },
    [graph, onRemove],
  );

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      if (t && (/^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName) || t.isContentEditable)) return;
      if (e.key === "Escape") {
        onSelect(null);
        return;
      }
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "z") {
        e.preventDefault();
        onUndo();
        return;
      }
      if (e.key !== "Delete" && e.key !== "Backspace") return;
      if (!selected || selected === START_NODE_ID) return;
      e.preventDefault();
      requestRemove(selected);
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [selected, onSelect, onUndo, requestRemove]);

  const onNodeClick = useCallback(
    (_: React.MouseEvent, node: Node) => {
      if (node.type === "ghost") return;
      onSelect(node.id);
    },
    [onSelect],
  );

  return (
    <CanvasContext.Provider value={api}>
      <div className="relative h-full w-full">
        <ReactFlow
          nodes={nodes}
          edges={edges}
          nodeTypes={nodeTypes}
          edgeTypes={edgeTypes}
          onNodeClick={onNodeClick}
          onPaneClick={() => onSelect(null)}
          nodesDraggable={false}
          nodesConnectable={false}
          nodesFocusable={false}
          edgesFocusable={false}
          elementsSelectable
          panOnScroll
          zoomOnScroll={false}
          zoomOnPinch
          minZoom={0.3}
          maxZoom={1.5}
          // The canvas handles its own Delete so a branch can ask first.
          deleteKeyCode={null}
          multiSelectionKeyCode={null}
          selectionKeyCode={null}
          fitView
          fitViewOptions={{ padding: 0.2, maxZoom: 1 }}
          proOptions={{ hideAttribution: true }}
          className="!bg-transparent"
        >
          <Background variant={BackgroundVariant.Dots} gap={18} size={1} color="var(--seq-card-border)" />
          <Controls
            showInteractive={false}
            className="!bottom-4 !left-4 !shadow-none [&>button:hover]:!bg-seq-surface-3 [&>button:hover]:!fill-seq-foreground [&>button]:!border-seq-card-border [&>button]:!bg-seq-surface-2 [&>button]:!fill-seq-muted"
          />
        </ReactFlow>

        {picker && (
          <StepPicker
            anchor={picker.anchor}
            onClose={() => setPicker(null)}
            onPick={(kind) => {
              onInsert(picker.parentId, picker.slot, kind);
              setPicker(null);
            }}
          />
        )}

        {confirmBranch && (
          <BranchDeleteConfirm
            onCancel={() => setConfirmBranch(null)}
            onConfirm={(keep) => {
              onRemove(confirmBranch, keep);
              setConfirmBranch(null);
            }}
          />
        )}
      </div>
    </CanvasContext.Provider>
  );
}
