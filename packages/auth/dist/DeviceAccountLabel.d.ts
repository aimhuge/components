/** Explicitly link a plain email, so browser/extension auto-linkifiers cannot
 * mutate that text before hydration. Arbitrary account labels are never URLs. */
export declare function DeviceAccountLabel({ label }: {
    label: string;
}): import("react").JSX.Element;
