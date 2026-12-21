"use client";
import { createContext, useContext } from "react";
const Ctx = createContext(null);
export const SequenceEditorProvider = Ctx.Provider;
export function useEditorConfig() {
    const v = useContext(Ctx);
    if (!v)
        throw new Error("Wrap the sequence editor in <SequenceEditorProvider value={config}>.");
    return v;
}
export function defaultConditionKind(config) {
    return config.defaultConditionKind ?? Object.keys(config.conditions)[0] ?? "random_split";
}
