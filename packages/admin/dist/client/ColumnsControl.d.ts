import { type ReactNode } from "react";
import type { FieldGroup } from "../filters.js";
import { type ColumnLayout } from "./columnLayout.js";
/** A button with a popover that closes on outside click or Escape. */
export declare function Popover({ label, children, width }: {
    label: ReactNode;
    children: ReactNode;
    width?: string;
}): import("react").JSX.Element;
/**
 * The Columns menu: group chips (show or hide a whole group; frozen columns stay), drag or ↑↓ to reorder, tick to
 * show, and the freeze divider. `groups` give each column a group; a column in none shows under "Other".
 */
export declare function ColumnsControl<T>({ layout, groups }: {
    layout: ColumnLayout<T>;
    groups?: FieldGroup[];
}): import("react").JSX.Element;
