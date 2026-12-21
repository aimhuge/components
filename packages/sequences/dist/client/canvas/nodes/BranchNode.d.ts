import type { Node, NodeProps } from "@xyflow/react";
import type { StepNodeData } from "../flow-model.js";
/**
 * Yes/No live on the node, under their own outgoing handles, rather than as
 * labels floating on the wires: the two answers belong to the question, and a
 * chip pinned to the edge drifts as soon as a subtree grows and pushes the
 * column sideways.
 */
export declare function BranchNode({ data, selected }: NodeProps<Node<StepNodeData, "branch">>): import("react").JSX.Element;
