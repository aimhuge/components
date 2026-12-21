import type { LucideIcon } from "lucide-react";
/** The inspector's whole vocabulary of form chrome, in one place so a panel is
 *  just the fields it needs — and so "what does an input look like here" never
 *  gets answered twice. Apps build their own panels (Start, condition params) from these too. */
export declare const inputClass = "w-full rounded-lg border border-seq-card-border bg-transparent px-3 py-2 text-sm text-seq-foreground outline-none transition-colors placeholder:text-seq-muted/60 focus:border-seq-accent";
export declare const selectClass = "w-full rounded-lg border border-seq-card-border bg-transparent px-2 py-1.5 text-xs text-seq-foreground outline-none transition-colors focus:border-seq-accent";
export declare function PanelHeader({ icon: Icon, label, right, }: {
    icon: LucideIcon;
    label: string;
    right?: React.ReactNode;
}): import("react").JSX.Element;
export declare function Field({ label, hint, children, }: {
    label: string;
    hint?: React.ReactNode;
    children: React.ReactNode;
}): import("react").JSX.Element;
export declare function Section({ title, children }: {
    title?: string;
    children: React.ReactNode;
}): import("react").JSX.Element;
/** Two-state segmented control (Template | AI). */
export declare function Segmented<T extends string>({ value, options, onChange, }: {
    value: T;
    options: {
        value: T;
        label: string;
    }[];
    onChange: (v: T) => void;
}): import("react").JSX.Element;
export declare function CheckRow({ checked, onChange, label, disabled, disabledHint, }: {
    checked: boolean;
    onChange: (v: boolean) => void;
    label: React.ReactNode;
    disabled?: boolean;
    disabledHint?: string;
}): import("react").JSX.Element;
export declare function DeleteStepButton({ onDelete, label }: {
    onDelete: () => void;
    label: string;
}): import("react").JSX.Element;
/** Validator output for one step, inline where it can be acted on. */
export declare function StepIssues({ issues }: {
    issues: {
        level: "error" | "warn";
        message: string;
    }[];
}): import("react").JSX.Element | null;
