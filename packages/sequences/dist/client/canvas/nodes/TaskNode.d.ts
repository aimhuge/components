import type { Node, NodeProps } from "@xyflow/react";
import type { StepNodeData } from "../flow-model.js";
/**
 * The only node that addresses the TEAM rather than the lead, so it says so on
 * its face: a "You" chip where an email wears "Template"/"AI". Otherwise it's
 * the same card, because a task is a real step in the flow — it just happens in
 * somebody's inbox instead of the recipient's.
 *
 * Shorter than an email node: the title is the whole instruction and the note
 * is context, so one line of each is all there is to show.
 */
export declare function TaskNode({ data, selected }: NodeProps<Node<StepNodeData, "task">>): import("react").JSX.Element;
