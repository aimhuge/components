/**
 * Deleting a branch always destroys at least one subtree — `removeStep` can
 * splice ONE side back into the parent slot, never both, because the tree
 * invariant forbids a rejoin. So this asks which side survives instead of
 * silently picking one.
 */
export declare function BranchDeleteConfirm({ onConfirm, onCancel, }: {
    onConfirm: (keep?: "yes" | "no") => void;
    onCancel: () => void;
}): import("react").JSX.Element;
