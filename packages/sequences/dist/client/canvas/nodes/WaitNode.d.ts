import type { Node, NodeProps } from "@xyflow/react";
import type { StepNodeData } from "../flow-model.js";
/** A wait isn't a thing that happens, it's a gap between things — so it draws
 *  as a narrow inert pill rather than a card, and the eye skips over it the way
 *  it should. */
export declare function WaitNode({ data, selected }: NodeProps<Node<StepNodeData, "wait">>): import("react").JSX.Element;
