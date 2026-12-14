"use client";

import { Filter as FilterIcon, Plus, X } from "lucide-react";
import { describeFilter, isComplete, newFilter, OPS, type FieldGroup, type Filter, type FilterFields } from "../filters.js";
import { Popover } from "./ColumnsControl.js";

const control = "h-8 rounded border border-admin-border bg-admin-bg px-2 text-xs text-admin-text focus:border-admin-accent focus:outline-none";

/** One filter: field (unless fixed), condition, value. Enter calls `onSubmit`. */
export function FilterRow({fields, groups, filter, tags = [], onChange, onRemove, fixedField, onSubmit, focus = true}: {
  fields: FilterFields; groups?: FieldGroup[]; filter: Filter; tags?: string[]; onChange: (f: Filter) => void;
  onRemove?: () => void; fixedField?: boolean; onSubmit?: () => void; focus?: boolean}) {
  const field = fields[filter.field];
  if (!field) return null;
  const ops = OPS[field.type];
  const op = ops.find((o) => o.value === filter.op) ?? ops[0]!;
  return <div className="flex items-center gap-1.5" onKeyDown={(e) => { if (e.key === "Enter" && onSubmit) { e.preventDefault(); onSubmit(); } }}>
    {!fixedField && <select aria-label="Field" value={filter.field} className={control}
      onChange={(e) => onChange(newFilter(fields, e.target.value))}>
      <FieldOptions fields={fields} groups={groups} />
    </select>}
    <select aria-label="Condition" value={op.value} className={control} onChange={(e) => onChange({ ...filter, op: e.target.value })}>
      {ops.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
    </select>
    {!op.noValue && (field.options
      ? <select autoFocus={focus} aria-label="Value" value={filter.value} className={control} onChange={(e) => onChange({ ...filter, value: e.target.value })}>
          {field.options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
        </select>
      : <input autoFocus={focus} aria-label="Value" value={filter.value} list={field.type === "tags" ? "admin-known-tags" : undefined}
          type={field.type === "number" || field.type === "date" ? "number" : "text"} min={0}
          placeholder={field.type === "date" ? "days" : field.type === "tags" ? "tag" : "value"}
          className={`${control} w-32`} onChange={(e) => onChange({ ...filter, value: e.target.value })} />)}
    {onRemove && <button type="button" aria-label={`Remove filter ${describeFilter(fields, filter)}`} onClick={onRemove}
      className="rounded p-1 text-admin-muted hover:bg-admin-bg hover:text-admin-text"><X aria-hidden className="h-3.5 w-3.5" /></button>}
    <datalist id="admin-known-tags">{tags.map((t) => <option key={t} value={t} />)}</datalist>
  </div>;
}

/** Every filter field as <option>s, in their groups (fields in no group come last, under "Other"). */
function FieldOptions({fields, groups = []}: {fields: FilterFields; groups?: FieldGroup[]}) {
  const rest = Object.keys(fields).filter((id) => !groups.some((g) => g.fields.includes(id)));
  if (!groups.length) return <>{rest.map((id) => <option key={id} value={id}>{fields[id]?.label}</option>)}</>;
  return <>{[...groups, ...(rest.length ? [{ label: "Other", fields: rest }] : [])].map((g) => <optgroup key={g.label} label={g.label}>
    {g.fields.filter((id) => fields[id]).map((id) => <option key={id} value={id}>{fields[id]?.label}</option>)}
  </optgroup>)}</>;
}

/** Filters that all have to match (AND). Edited here; the table applies them as they change. */
export function FilterBuilder({fields, groups = [], filters, setFilters, tags = []}: {fields: FilterFields; groups?: FieldGroup[];
  filters: Filter[]; setFilters: (f: Filter[]) => void; tags?: string[]}) {
  // a new row starts on the first field with no value, which narrows nothing until it is filled in
  const first = groups[0]?.fields.find((id) => fields[id]) ?? Object.keys(fields)[0] ?? "";
  const add = () => setFilters([...filters, newFilter(fields, first)]);
  return <Popover width="w-[30rem]" label={<><FilterIcon aria-hidden className="h-3.5 w-3.5" /> Filter
    {filters.length > 0 && <span className="rounded-full bg-admin-accent px-1.5 text-[10px] font-semibold text-admin-bg">{filters.length}</span>}</>}>
    <div className="flex flex-col gap-1.5 p-1">
      {filters.length === 0 && <div className="flex items-center gap-1.5">
        <span className="w-9 shrink-0 text-right text-[11px] text-admin-muted">Where</span>
        <select autoFocus aria-label="Field" value="" className={control} onChange={(e) => {
          setFilters([newFilter(fields, e.target.value)]);
        }}>
          <option value="" disabled>Choose a field…</option>
          <FieldOptions fields={fields} groups={groups} />
        </select>
      </div>}
      {filters.map((f, i) => <div key={i} className="flex items-center gap-1.5">
        <span className="w-9 shrink-0 text-right text-[11px] text-admin-muted">{i === 0 ? "Where" : "and"}</span>
        <FilterRow fields={fields} groups={groups} filter={f} tags={tags} onChange={(next) => setFilters(filters.map((x, j) => j === i ? next : x))}
          onRemove={() => setFilters(filters.filter((_, j) => j !== i))} />
      </div>)}
      <div className="flex items-center justify-between pt-1">
        {filters.length > 0 && <button type="button" onClick={add} className="inline-flex items-center gap-1 rounded px-2 py-1 text-xs text-admin-accent hover:bg-admin-bg">
          <Plus aria-hidden className="h-3.5 w-3.5" /> Add filter
        </button>}
        {groups.length > 0 && <select aria-label="Add a group of filters" value="" className={`${control} ml-auto mr-1 text-admin-muted`}
          onChange={(e) => {
            const group = groups.find((g) => g.label === e.target.value);
            if (group) setFilters([...filters, ...group.fields.filter((id) => fields[id] && !filters.some((f) => f.field === id))
              .map((id) => newFilter(fields, id))]);
          }}>
          <option value="" disabled>Add a group…</option>
          {groups.map((g) => <option key={g.label} value={g.label}>{g.label} ({g.fields.length})</option>)}
        </select>}
        {filters.length > 0 && <button type="button" onClick={() => setFilters([])}
          className="rounded px-2 py-1 text-xs text-admin-muted hover:text-admin-text">Clear all</button>}
      </div>
    </div>
  </Popover>;
}

/** The active filters as removable chips, under the search bar. */
export function FilterChips({fields, filters, setFilters}: {fields: FilterFields; filters: Filter[]; setFilters: (f: Filter[]) => void}) {
  const complete = (f: Filter) => isComplete(fields, f);
  if (!filters.some(complete)) return null;
  return <div className="flex flex-wrap items-center gap-1.5">
    {filters.map((f, i) => complete(f) && <span key={i} className="inline-flex items-center gap-1 rounded-full border border-admin-border bg-admin-surface py-0.5 pl-2.5 pr-1 text-xs">
      {describeFilter(fields, f)}
      <button type="button" aria-label={`Remove ${describeFilter(fields, f)}`} onClick={() => setFilters(filters.filter((_, j) => j !== i))}
        className="rounded-full p-0.5 text-admin-muted hover:text-admin-text"><X aria-hidden className="h-3 w-3" /></button>
    </span>)}
  </div>;
}
