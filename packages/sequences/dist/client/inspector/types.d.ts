import type { Issue } from "../../validate.js";
import type { AnyEditor } from "../config.js";
export interface PanelProps {
    editor: AnyEditor;
    /** Issues scoped to the selected step. */
    issues: Issue[];
}
