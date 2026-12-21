"use client";

import { createContext, useContext } from "react";
import type { Slot } from "../../types.js";

/**
 * The one thing every ghost and every edge "+" needs, and the one thing that
 * would otherwise have to be threaded through React Flow's `data` on every
 * rebuild: "open the step picker anchored here". Kept in context so node data
 * stays plain and re-renders only when the graph actually changes.
 */
export interface CanvasApi {
  openPicker: (parentId: string | null, slot: Slot, anchor: DOMRect) => void;
}

export const CanvasContext = createContext<CanvasApi>({ openPicker: () => {} });

export function useCanvasApi(): CanvasApi {
  return useContext(CanvasContext);
}
