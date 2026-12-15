"use client";

import { Filter as FilterIcon, Plus, X } from "lucide-react";
import { MAX_FILTERS, describeFilter, isComplete, newFilter, OPS, type FieldGroup, type Filter, type FilterFields } from "../filters.js";
import { useState } from "react";

const control = "min-w-0 h-8 rounded border border-admin-border bg-admin-bg px-2 text-xs text-admin-text focus:border-admin-accent focus:outline-none";

/** One filter: field (unless fixed), condition, value. Enter calls `onSubmit`. */
export function FilterRow({fields, groups, filter, tags = [], onChange, onRemove, fixedField, onSubmit, focus = true}: {
  fields: FilterFields; groups?: FieldGroup[]; filter: Filter; tags?: string[]; onChange: (f: Filter) => void;
  onRemove?: () => void; fixedField?: boolean; onSubmit?: () => void; focus?: boolean}) {
  const field = fields[filter.field];
  if (!field) return null;
  const ops = OPS[field.type];
  const op = ops.find((o) => o.value === filter.op) ?? ops[0]!;
  return <div className="flex min-w-0 max-w-full flex-wrap items-center gap-1.5" onKeyDown={(e) => { if (e.key === "Enter" && onSubmit) { e.preventDefault(); onSubmit(); } }}>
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

type Picker = { index: number; part: "field" | "condition" | "value" };
const choice = "rounded-md border border-admin-border bg-admin-surface px-2 py-1.5 text-xs hover:border-admin-accent aria-expanded:border-admin-accent aria-pressed:text-admin-accent";

/** Edit AND rules in the search toolbar. Choices take up a full row in normal page flow. */
export function FilterBuilder({fields, groups = [], filters, setFilters, tags = []}: {fields: FilterFields; groups?: FieldGroup[];
  filters: Filter[]; setFilters: (f: Filter[]) => void; tags?: string[]}) {
  const rest = Object.keys(fields).filter(id => !groups.some(g => g.fields.includes(id)));
  const choices = [...groups, ...(rest.length ? [{label: "Other", fields: rest}] : [])]
    .map(g => ({ ...g, fields: g.fields.filter(id => fields[id]) })).filter(g => g.fields.length);
  const fieldOf = (id: string) => fields[id]!;
  const [picker, setPicker] = useState<Picker | null>(null);
  const active = picker && filters[picker.index];
  const adding = picker?.index === filters.length;
  const toggle = (index: number, part: Picker["part"]) =>
    setPicker(picker?.index === index && picker.part === part ? null : { index, part });
  const replace = (index: number, filter: Filter) => {
    const next = [...filters];
    next[index] = filter;
    setFilters(next);
    setPicker(null);
  };
  const options = active && picker && (picker.part === "condition" ? OPS[fieldOf(active.field).type] : fieldOf(active.field).options);
  return <>
    <button type="button" aria-expanded={adding} disabled={filters.length >= MAX_FILTERS}
      onClick={() => toggle(filters.length, "field")} className={`${choice} inline-flex h-9 items-center gap-1.5 disabled:opacity-50`}>
      <FilterIcon aria-hidden className="size-3.5" /> Add filter
    </button>
    {(filters.length > 0 || picker) && <section aria-label="User filters" onKeyDown={e => { if (e.key === "Escape") setPicker(null); }}
      className="order-last flex min-w-0 basis-full flex-col gap-2 rounded-lg border border-admin-border bg-admin-surface/40 p-2">
      {filters.map((filter, i) => {
        const field = fields[filter.field];
        if (!field) return null;
        const op = OPS[field.type].find(o => o.value === filter.op) ?? OPS[field.type][0]!;
        const expanded = (part: Picker["part"]) => picker?.index === i && picker.part === part;
        return <div key={i} className="flex min-w-0 items-start gap-1.5">
          <span className="w-10 shrink-0 pt-2 text-right text-xs text-admin-muted">{i ? "and" : "Where"}</span>
          <div className="flex min-w-0 flex-1 flex-wrap items-center gap-1">
            <button type="button" className={`${choice} text-admin-accent`} aria-expanded={expanded("field")}
              onClick={() => toggle(i, "field")}>{field.label}</button>
            <button type="button" className={choice} aria-expanded={expanded("condition")}
              onClick={() => toggle(i, "condition")}>{op.label}</button>
            {!op.noValue && (field.options
              ? <button type="button" className={choice} aria-expanded={expanded("value")} onClick={() => toggle(i, "value")}>
                  {field.options.find(o => o.value === filter.value)?.label ?? filter.value}
                </button>
              : <input aria-label={`${field.label} value`} value={filter.value} className={`${control} w-28 max-w-full`}
                  type={field.type === "number" || field.type === "date" ? "number" : "text"} min={0}
                  list={field.type === "tags" ? "filter-tags" : undefined}
                  placeholder={field.type === "date" ? "days" : field.type === "tags" ? "tag" : "value"}
                  onChange={e => replace(i, { ...filter, value: e.target.value })} />)}
          </div>
          <button type="button" aria-label={`Remove filter ${describeFilter(fields, filter)}`} className="rounded p-2 text-admin-muted hover:text-admin-text"
            onClick={() => { setPicker(null); setFilters(filters.filter((_, j) => j !== i)); }}><X aria-hidden className="size-4" /></button>
        </div>;
      })}
      <datalist id="filter-tags">{tags.map(t => <option key={t} value={t} />)}</datalist>
      {picker && <div className="flex flex-col gap-2 rounded-md bg-admin-bg p-2">
        <div className="flex items-center justify-between text-xs text-admin-muted">
          {picker.part === "field" ? "Choose a field" : `Choose a ${picker.part}`}
          <button type="button" onClick={() => setPicker(null)} className="px-2 py-1 hover:text-admin-text">Cancel</button>
        </div>
        {picker.part === "field" ? choices.map(group => <div key={group.label} className="flex flex-wrap items-center gap-1">
          <span className="w-full text-xs text-admin-muted sm:w-24">{group.label}</span>
          {group.fields.map(id => <button key={id} type="button" className={choice} aria-pressed={active?.field === id}
            onClick={() => replace(picker.index, newFilter(fields, id))}>{fields[id]!.label}</button>)}
          {adding && <button type="button" className="inline-flex items-center gap-1 p-1 text-xs text-admin-accent"
            aria-label={`Add ${group.label} group`} onClick={() => {
              const extra = group.fields.filter(id => !filters.some(f => f.field === id)).map(id => newFilter(fields, id));
              setFilters([...filters, ...extra].slice(0, MAX_FILTERS));
              setPicker(null);
            }}><Plus aria-hidden className="size-3" /> Group</button>}
        </div>) : active && <div className="flex flex-wrap gap-1">
          {options?.map(o => <button key={o.value} type="button" className={choice}
            aria-pressed={(picker.part === "condition" ? active.op : active.value) === o.value}
            onClick={() => replace(picker.index, picker.part === "condition" ? { ...active, op: o.value } : { ...active, value: o.value })}>
            {o.label}
          </button>)}
        </div>}
      </div>}
      {filters.length > 0 && <button type="button" onClick={() => { setPicker(null); setFilters([]); }}
        className="self-end px-2 text-xs text-admin-muted hover:text-admin-text">Clear all</button>}
    </section>}
  </>;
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
