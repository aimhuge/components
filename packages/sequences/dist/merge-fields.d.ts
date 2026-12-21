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
    findMergeFields(text: string): {
        known: string[];
        unknown: string[];
    };
    exampleValues(): MergeFieldValues;
}
/** Fields every contact has. Apps spread these into their own list. */
export declare const BASE_MERGE_FIELDS: readonly MergeFieldDef[];
export declare function createMergeFields(fields: readonly MergeFieldDef[]): MergeFieldSet;
