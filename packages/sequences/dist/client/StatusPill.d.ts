import type { SequenceStatus } from "../types.js";
/** Shared by the list rows and the editor header so "active" never means two
 *  different colours on two screens. */
export declare function StatusPill({ status }: {
    status: SequenceStatus;
}): import("react").JSX.Element;
