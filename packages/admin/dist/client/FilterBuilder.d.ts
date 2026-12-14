import { type FieldGroup, type Filter, type FilterFields } from "../filters.js";
/** One filter: field (unless fixed), condition, value. Enter calls `onSubmit`. */
export declare function FilterRow({ fields, groups, filter, tags, onChange, onRemove, fixedField, onSubmit, focus }: {
    fields: FilterFields;
    groups?: FieldGroup[];
    filter: Filter;
    tags?: string[];
    onChange: (f: Filter) => void;
    onRemove?: () => void;
    fixedField?: boolean;
    onSubmit?: () => void;
    focus?: boolean;
}): import("react").JSX.Element | null;
/** Filters that all have to match (AND). Edited here; the table applies them as they change. */
export declare function FilterBuilder({ fields, groups, filters, setFilters, tags }: {
    fields: FilterFields;
    groups?: FieldGroup[];
    filters: Filter[];
    setFilters: (f: Filter[]) => void;
    tags?: string[];
}): import("react").JSX.Element;
/** The active filters as removable chips, under the search bar. */
export declare function FilterChips({ fields, filters, setFilters }: {
    fields: FilterFields;
    filters: Filter[];
    setFilters: (f: Filter[]) => void;
}): import("react").JSX.Element | null;
