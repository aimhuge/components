import type { Node, NodeProps } from "@xyflow/react";
import type { StepNodeData } from "../flow-model.js";
/**
 * The only node that carries content, so it gets the only two lines of prose on
 * the canvas: what the recipient will see in their inbox list (the subject) and
 * the opening of the body. An AI step can't show either before it renders, so
 * it says so plainly and previews the instructions instead.
 */
export declare function EmailNode({ data, selected }: NodeProps<Node<StepNodeData, "email">>): import("react").JSX.Element;
