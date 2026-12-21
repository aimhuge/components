/**
 * Merge fields for template email steps: `{{first_name}}`, with an optional
 * fallback `{{first_name|there}}`. Unknown keys render as empty (and the
 * validator warns) — a stray `{{foo}}` must never reach a recipient verbatim.
 *
 * Each app declares its own field list (`deck_link` means nothing in a drum
 * school), so this is a factory.
 */

export interface MergeFieldDef {
  key: string;
  label: string;
  example: string;
}

export type MergeFieldValues = Record<string, string | null | undefined>;

export interface MergeFieldSet {
  fields: readonly MergeFieldDef[];
  renderTemplate(text: string, values: MergeFieldValues): string;
  findMergeFields(text: string): { known: string[]; unknown: string[] };
  exampleValues(): MergeFieldValues;
}

const FIELD_RE = /\{\{\s*([a-zA-Z0-9_]+)\s*(?:\|\s*([^}]*?)\s*)?\}\}/g;

/** Fields every contact has. Apps spread these into their own list. */
export const BASE_MERGE_FIELDS: readonly MergeFieldDef[] = [
  { key: "first_name", label: "First name", example: "Alex" },
  { key: "name", label: "Full name", example: "Alex Miller" },
  { key: "sender_name", label: "Your name", example: "Alex" },
];

export function createMergeFields(fields: readonly MergeFieldDef[]): MergeFieldSet {
  const known = new Set(fields.map((f) => f.key));
  return {
    fields,
    renderTemplate(text, values) {
      return text.replace(FIELD_RE, (_m, key: string, fallback: string | undefined) => {
        const v = known.has(key) ? values[key] : undefined;
        if (v !== null && v !== undefined && String(v).trim() !== "") return String(v);
        return fallback ?? "";
      });
    },
    findMergeFields(text) {
      const k = new Set<string>();
      const u = new Set<string>();
      for (const m of text.matchAll(FIELD_RE)) {
        const key = m[1]!;
        if (known.has(key)) k.add(key);
        else u.add(key);
      }
      return { known: [...k], unknown: [...u] };
    },
    exampleValues() {
      const out: MergeFieldValues = {};
      for (const f of fields) out[f.key] = f.example;
      return out;
    },
  };
}
