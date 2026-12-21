import type { MergeFieldDef } from "../merge-fields.js";
/**
 * Click-to-insert merge fields. Inserting at the CARET (not appending) is the
 * whole point — "Hi |" is where you want `{{first_name}}`, and a chip row that
 * dumps it at the end of the body is a chip row nobody uses twice.
 */
export declare function MergeFieldChips({ fields, onInsert, }: {
    fields: readonly MergeFieldDef[];
    onInsert: (token: string) => void;
}): import("react").JSX.Element;
/**
 * Splice `token` in at the field's selection and hand back the new value plus
 * where the caret should land, so the caller can restore it after React
 * re-renders the controlled input.
 */
export declare function insertAtCaret(el: HTMLInputElement | HTMLTextAreaElement, token: string): {
    value: string;
    caret: number;
};
