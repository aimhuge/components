import { type ReactNode } from "react";
import type { ColumnDef } from "@tanstack/react-table";
import { type FieldGroup, type FilterFields } from "../filters.js";
import { type ResourceQueryResult } from "./AdminTablePage.js";
import type { SuperAdminSession } from "./SuperAdminBanner.js";
/** The page arguments plus the applied filters as JSON ("[]" for none), for the app's query hook. */
export interface GridQueryArgs {
    skip: number;
    take: number;
    searchTerm: string;
    sort: string;
    filters: string;
}
export type GridQueryHook<T> = (args: GridQueryArgs) => ResourceQueryResult<T>;
export interface AdminGridPageProps<T> {
    title: string;
    /** Names the table: the `data-resource` the controls find it by, and the localStorage keys. */
    resource: string;
    session?: SuperAdminSession | null;
    columns: ColumnDef<T>[];
    useResourceQuery: GridQueryHook<T>;
    /** Filter fields (see `FilterFields`). Without any, there's no filter button or quick filter. */
    fields?: FilterFields;
    /** Groups of fields and columns: the filter picker's headings, "Add a group…", the Columns menu chips. */
    groups?: FieldGroup[];
    /** The filter field behind a column, where their ids differ (a column id that is also a field id needs none). */
    columnField?: Record<string, string>;
    /** Leading columns frozen by default (say the star and the name). */
    defaultFrozen?: number;
    initialSort?: string;
    itemsPerPage?: number;
    searchPlaceholder?: string;
    /** Known values for `tags` filters (the value box suggests them). */
    tags?: string[];
    /** More controls beside Filter and Columns. */
    extras?: ReactNode;
    /** Save named views in this browser. Set false to disable, or supply a storage key. */
    savedViews?: boolean | string;
    banner?: ReactNode;
    className?: string;
}
/** Renders on the client only: the view comes from the address and localStorage, which the server can't see. */
export declare function AdminGridPage<T>(props: AdminGridPageProps<T>): import("react").JSX.Element | null;
