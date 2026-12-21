import type { Node, NodeProps } from "@xyflow/react";
import type { StartNodeData } from "../flow-model.js";
/** Where every enrollment enters. It isn't a step — selecting it opens the
 *  sequence's own settings — so it reads as the header of the flow, not a card
 *  in it: accent-tinted, no issue dot, no target handle. */
export declare function StartNode({ data, selected }: NodeProps<Node<StartNodeData, "start">>): import("react").JSX.Element;
