import { type Filter, type FilterFields } from "../filters.js";
import { type ColumnLayout } from "./columnLayout.js";
import type { HeaderMenuAt } from "./useTableHeaderControls.js";
/**
 * Right-click on a column header: quick filter, hide, sort, move, freeze. Single keys work while it's open
 * (not while typing in the quick filter). Moving keeps it open and it follows its column, so L or R can be
 * tapped again and again.
 */
export declare function HeaderMenu<T>({ resource, at, layout, fields, columnField, addFilter, tags, onClose }: {
    resource: string;
    at: HeaderMenuAt;
    layout: ColumnLayout<T>;
    fields: FilterFields;
    /** The filter field behind each column id, for the quick filter. A column without one gets none. */
    columnField?: Record<string, string>;
    addFilter: (f: Filter) => void;
    tags?: string[];
    onClose: () => void;
}): import("react").JSX.Element;
