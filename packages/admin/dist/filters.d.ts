/**
 * Additive (AND) filters for an admin table, as data: the filter builder UI reads the fields and operators,
 * the server turns a list of filters into a parameterised WHERE over its own query's output columns.
 *
 * Pure and client-safe (no I/O, no env). Only fields and operators the app declares reach SQL, and every
 * value is a bound parameter: the app's `sql` per field is the only text that is spliced in, and it is the
 * app's own constant.
 */
export type FieldType = "text" | "number" | "date" | "enum" | "bool" | "tags" | "stage";
export interface FilterField {
    label: string;
    type: FieldType;
    /** SQL over the list query's output columns, e.g. `email` or `"lastSeen"`. The app's own constant, never input. */
    sql: string;
    /** For `enum` and `stage`: the values a filter may pick. */
    options?: {
        value: string;
        label: string;
    }[];
}
/** An app's fields, keyed by id. */
export type FilterFields = Record<string, FilterField>;
export interface Filter {
    field: string;
    op: string;
    value: string;
}
/** Fields (and table columns) in groups, for the filter picker, "Add a group…" and the Columns menu. */
export interface FieldGroup {
    label: string;
    fields: string[];
    /** The table's column ids in this group (Columns menu chips). A column in no group shows under "Other". */
    columns?: string[];
}
export interface FilterOp {
    value: string;
    label: string;
    /** The operator needs no value (is empty, yes, no). */
    noValue?: boolean;
}
/**
 * Operators per field type. `date` values are days; `tags` is a text[] column; `stage` is a text[] of the
 * stages reached (a funnel), matched against the field's options.
 */
export declare const OPS: Record<FieldType, FilterOp[]>;
/** At most this many filters reach SQL. */
export declare const MAX_FILTERS = 12;
/** A new filter on `field`: its first operator and, for a list of options, its first value. */
export declare function newFilter(fields: FilterFields, field: string): Filter;
/** A filter that would narrow something: it has a value, or its operator needs none. */
export declare function isComplete(fields: FilterFields, f: Filter): boolean;
/** "Plan is Comped", "Joined in the last (days) 7", for chips and history. */
export declare function describeFilter(fields: FilterFields, f: Filter): string;
/**
 * Parse filters from JSON (a query parameter): anything unknown, incomplete or malformed is dropped, values
 * are trimmed to 200 characters, numbers must be finite and options must be the field's own. At most 12.
 */
export declare function parseFilters(fields: FilterFields, raw: string | null | undefined): Filter[];
/**
 * `and`-joined SQL for the filters (Postgres), binding values from `$<first>` on. Pass the result of
 * `parseFilters`, never raw input. With no filters, `true`.
 */
export declare function filterSql(fields: FilterFields, filters: Filter[], first: number): {
    sql: string;
    params: unknown[];
};
