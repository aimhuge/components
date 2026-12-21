import type { TaskStep } from "../../types.js";
import type { PanelProps } from "./types.js";
/** A task is the one step the lead never sees, so the panel spends its words on
 *  saying so — both what it does (Slack) and, just as importantly, what it
 *  does NOT do (stop the clock). */
export declare function TaskPanel({ editor, issues, step }: PanelProps & {
    step: TaskStep;
}): import("react").JSX.Element;
