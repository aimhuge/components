import type { ColumnDef } from "@tanstack/react-table";
/** A column's id: its `id`, else its `accessorKey`. */
export declare const colId: <T>(c: ColumnDef<T>) => string;
/** A column's label: its string header, else its id. */
export declare const colLabel: <T>(c: ColumnDef<T>) => string;
/** Set (or with "" remove) query parameters on the current address without a navigation or a history entry. */
export declare function setUrlParams(params: Record<string, string>): void;
export interface ColumnLayoutOptions {
    /** Leading columns frozen until someone changes it. Default 0. */
    defaultFrozen?: number;
    /** Query parameter names for the order, hidden columns and frozen count (one grid per page uses the defaults). */
    params?: {
        order?: string;
        hidden?: string;
        frozen?: string;
    };
}
/**
 * Column order, visibility and how many leading columns are frozen. Kept in the address (`?cols=&hide=&freeze=`)
 * so a copied link opens the same view, and in localStorage (per `table`) for the next visit. Every change is
 * one undoable step. Frozen columns stay pinned on the left (`useTableHeaderControls`).
 */
export declare function useColumnLayout<T>(table: string, columns: ColumnDef<T>[], options?: ColumnLayoutOptions): {
    ordered: ColumnDef<T>[];
    visible: ColumnDef<T>[];
    hidden: Set<string>;
    frozen: number;
    /** How many of the visible columns are frozen. */
    frozenVisible: number;
    setFrozen(n: number): void;
    /** Pin the first `n` visible columns (hidden ones in between come along). */
    setFrozenVisible(n: number): void;
    /** Show or hide several columns at once (a group); keeps at least one column. */
    showMany(list: string[], on: boolean): void;
    toggle(id: string): void;
    move(id: string, to: number): void;
    reset(): void;
};
export type ColumnLayout<T> = ReturnType<typeof useColumnLayout<T>>;
