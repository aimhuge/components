"use client";

import { BaseEdge, EdgeLabelRenderer, getSmoothStepPath, type EdgeProps } from "@xyflow/react";
import { Plus } from "lucide-react";
import { useCanvasApi } from "./canvas-context.js";
import type { InsertEdgeData } from "./flow-model.js";

/**
 * Every wire is an insertion point. The "+" sits at the midpoint at low opacity
 * — a via on the board, not a button — and only resolves into an accent target
 * under the cursor. Edges that already end in a ghost skip it: the ghost is
 * the same affordance one step further down.
 */
export function EdgeWithInsert({
  id,
  sourceX,
  sourceY,
  targetX,
  targetY,
  sourcePosition,
  targetPosition,
  data,
}: EdgeProps & { data?: InsertEdgeData }) {
  const api = useCanvasApi();
  const [path, labelX, labelY] = getSmoothStepPath({
    sourceX,
    sourceY,
    sourcePosition,
    targetX,
    targetY,
    targetPosition,
    borderRadius: 14,
  });

  const muted = !!data?.muted;

  return (
    <>
      <BaseEdge
        id={id}
        path={path}
        // `!` beats React Flow's own .react-flow__edge-path stroke, whose
        // stylesheet may load after Tailwind's.
        className={muted ? "!stroke-seq-muted/35" : "!stroke-seq-muted/60"}
        style={{ strokeWidth: 1.5, strokeDasharray: muted ? "3 4" : undefined }}
      />
      {!data?.toGhost && (
        <EdgeLabelRenderer>
          <button
            type="button"
            title="Insert a step here"
            onClick={(e) =>
              api.openPicker(data?.parentId ?? null, data?.slot ?? "next", e.currentTarget.getBoundingClientRect())
            }
            style={{
              position: "absolute",
              transform: `translate(-50%, -50%) translate(${labelX}px, ${labelY}px)`,
              pointerEvents: "all",
            }}
            className="nodrag nopan flex h-4 w-4 items-center justify-center rounded-full border border-seq-card-border bg-seq-background text-seq-muted opacity-70 transition-all duration-150 hover:h-5 hover:w-5 hover:border-seq-accent hover:text-seq-accent hover:opacity-100"
          >
            <Plus className="h-2.5 w-2.5" strokeWidth={2.5} />
          </button>
        </EdgeLabelRenderer>
      )}
    </>
  );
}
