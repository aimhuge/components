import { type ColumnLayout } from "./columnLayout.js";
/** Where a header was right-clicked. */
export interface HeaderMenuAt {
    id: string;
    x: number;
    y: number;
}
/**
 * Header interactions on the `<AdminTablePage>` table inside `[data-resource=<resource>]`, which owns the markup:
 * - the first `layout.frozenVisible` columns stay pinned while the table scrolls sideways;
 * - drag a header onto another to move the column there;
 * - drag the grip on the pinned edge sideways to pin more or fewer columns.
 * - right-click a header: `onMenu` (the grid's `<HeaderMenu>`).
 * It sets styles and listeners on the rendered cells and re-applies when rows or widths change. Needs `admin.css`.
 */
export declare function useTableHeaderControls<T>(resource: string, layout: ColumnLayout<T>, onMenu?: (at: HeaderMenuAt) => void): void;
