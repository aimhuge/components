import type { Filter } from "../filters.js";
import { type ColumnLayout } from "./columnLayout.js";
/** Named views are local to this browser and resource. Pass a storageKey to keep an existing namespace. */
export declare function SavedViews<T>({ layout, filters, resource, storageKey }: {
    resource: string;
    storageKey?: string;
    layout: ColumnLayout<T>;
    filters: Filter[];
}): import("react").JSX.Element;
