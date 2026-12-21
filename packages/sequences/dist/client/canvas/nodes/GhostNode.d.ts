import type { Node, NodeProps } from "@xyflow/react";
import type { GhostNodeData } from "../flow-model.js";
/** Every open slot in the tree. Dashed and dim until you go near it — the
 *  canvas should read as the flow you built, not as a field of buttons. */
export declare function GhostNode({ data }: NodeProps<Node<GhostNodeData, "ghost">>): import("react").JSX.Element;
