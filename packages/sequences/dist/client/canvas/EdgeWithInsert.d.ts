import { type EdgeProps } from "@xyflow/react";
import type { InsertEdgeData } from "./flow-model.js";
/**
 * Every wire is an insertion point. The "+" sits at the midpoint at low opacity
 * — a via on the board, not a button — and only resolves into an accent target
 * under the cursor. Edges that already end in a ghost skip it: the ghost is
 * the same affordance one step further down.
 */
export declare function EdgeWithInsert({ id, sourceX, sourceY, targetX, targetY, sourcePosition, targetPosition, data, }: EdgeProps & {
    data?: InsertEdgeData;
}): import("react").JSX.Element;
