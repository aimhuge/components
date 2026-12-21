import { type AnyEditor } from "../config.js";
/** Right rail. One panel per selection, nothing when nothing is selected —
 *  a properties panel that shows the last thing you touched is a panel you
 *  stop trusting. */
export declare function Inspector({ editor }: {
    editor: AnyEditor;
}): import("react").JSX.Element | null;
