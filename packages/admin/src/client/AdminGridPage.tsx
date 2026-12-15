/**
 * `<AdminGridPage>`: `<AdminTablePage>` grown into a spreadsheet-style admin grid. On top of search, sort and
 * paging it adds:
 *
 *   - additive (AND) filters, grouped, inline field and condition buttons, and a quick filter on every header;
 *   - a Columns menu: group chips, drag or ↑↓ to reorder, tick to show, a freeze divider;
 *   - headers you drag to reorder, a grip on the frozen edge you drag to pin more or fewer columns;
 *   - a right-click menu on every header: Hide (H), quick filter (F), sort (A/D), move (L/R), freeze (P);
 *   - ⌘Z / ⇧⌘Z undo and redo for all of it (and for the app's own edits, through `record`);
 *   - the whole view in the address (`?cols=&hide=&freeze=&f=&sort=&q=`), and the layout in localStorage.
 *
 * The app still owns the rows: `useResourceQuery` gets the page arguments plus `filters`, the JSON of the
 * applied filters, which the server reads with `parseFilters` + `filterSql` (`@aimhuge/admin/filters`).
 * Needs `@aimhuge/admin/admin.css` for the frozen columns and drag handles.
 */
"use client";

import { createContext, useContext, useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import type { ColumnDef } from "@tanstack/react-table";

import { parseFilters, type FieldGroup, type Filter, type FilterFields } from "../filters.js";
import { AdminTablePage, type ResourceQueryResult } from "./AdminTablePage.js";
import type { SuperAdminSession } from "./SuperAdminBanner.js";
import { setUrlParams, useColumnLayout } from "./columnLayout.js";
import { ColumnsControl } from "./ColumnsControl.js";
import { SavedViews } from "./SavedViews.js";
import { FilterBuilder } from "./FilterBuilder.js";
import { HeaderMenu } from "./HeaderMenu.js";
import { record, useUndoKeys } from "./history.js";
import { useTableHeaderControls, type HeaderMenuAt } from "./useTableHeaderControls.js";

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

const GridFilters = createContext("[]");

const fromUrl = (param: string, fallback: string) => new URLSearchParams(location.search).get(param) ?? fallback;

const noop = () => () => {};

/** Renders on the client only: the view comes from the address and localStorage, which the server can't see. */
export function AdminGridPage<T>(props: AdminGridPageProps<T>) {
  const mounted = useSyncExternalStore(noop, () => true, () => false);
  return mounted ? <Grid {...props} /> : null;
}

function Grid<T>({
  title, resource, session, columns, useResourceQuery, fields = {}, groups = [], columnField, defaultFrozen = 0,
  initialSort = "createdAt desc", itemsPerPage, searchPlaceholder, tags = [], extras, savedViews = true, banner, className,
}: AdminGridPageProps<T>) {
  const layout = useColumnLayout(resource, columns, { defaultFrozen });
  const [menu, setMenu] = useState<HeaderMenuAt | null>(null);
  const [closeMenu] = useState(() => () => setMenu(null));
  useTableHeaderControls(resource, layout, setMenu);

  // filters start from ?f=, apply 350 ms after the last edit, and every applied change is written back and undoable
  const [filters, setFilters] = useState<Filter[]>(() => parseFilters(fields, fromUrl("f", "[]")));
  const [applied, setApplied] = useState(() => JSON.stringify(filters));
  useEffect(() => {
    const t = setTimeout(() => setApplied(JSON.stringify(filters)), 350);
    return () => clearTimeout(t);
  }, [filters]);
  const lastApplied = useRef(applied);
  useEffect(() => {
    const before = lastApplied.current;
    if (before === applied) return;
    lastApplied.current = applied;
    setUrlParams({ f: applied === "[]" ? "" : applied });
    const put = (v: string) => { lastApplied.current = v; setFilters(JSON.parse(v) as Filter[]); setApplied(v); setUrlParams({ f: v === "[]" ? "" : v }); };
    record({ label: "Change filters", undo: () => put(before), redo: () => put(applied) });
  }, [applied]);

  const message = useUndoKeys();
  const [startSort] = useState(() => fromUrl("sort", initialSort));
  const [startSearch] = useState(() => fromUrl("q", ""));
  // the query hook can't take extra arguments from AdminTablePage, so the filters ride in on context
  const [useQuery] = useState(() => function useGridQuery(args: Omit<GridQueryArgs, "filters">) {
    return useResourceQuery({ ...args, filters: useContext(GridFilters) });
  });
  const hasFields = Object.keys(fields).length > 0;

  return <GridFilters.Provider value={applied}>
    <AdminTablePage<T> title={title} resource={resource} session={session} banner={banner} className={className}
      columns={layout.visible} useResourceQuery={useQuery} itemsPerPage={itemsPerPage}
      initialSort={startSort} initialSearch={startSearch} searchPlaceholder={searchPlaceholder}
      onQueryChange={({ sort, searchTerm }) => setUrlParams({ sort: sort === initialSort ? "" : sort, q: searchTerm })}
      searchExtras={<>
        {hasFields && <FilterBuilder fields={fields} groups={groups} filters={filters} setFilters={setFilters} tags={tags} />}
        <ColumnsControl layout={layout} groups={groups} />
        {savedViews && <SavedViews resource={resource} storageKey={typeof savedViews === "string" ? savedViews : undefined}
          layout={layout} filters={filters} />}
        {extras}
      </>} />
    {menu && <HeaderMenu key={`${menu.id}:${menu.x}:${menu.y}`} resource={resource} at={menu} layout={layout}
      fields={fields} columnField={columnField} tags={tags} onClose={closeMenu}
      addFilter={(f) => setFilters((prev) => [...prev, f])} />}
    {message && <p role="status" className="fixed bottom-4 left-1/2 z-50 -translate-x-1/2 rounded-full border border-admin-border bg-admin-surface px-4 py-2 text-xs text-admin-text shadow-xl">
      {message} <span className="text-admin-muted">· ⌘Z undo · ⇧⌘Z redo</span></p>}
  </GridFilters.Provider>;
}
