"use client";
import { createContext, useContext } from "react";
export const CanvasContext = createContext({ openPicker: () => { } });
export function useCanvasApi() {
    return useContext(CanvasContext);
}
