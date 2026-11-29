import { createContext, useContext, useState, type ReactNode } from "react";

type SelectionState = {
  /** Station shown in the sheet on the map, or null. */
  selectedId: string | null;
  select: (id: string | null) => void;
};

const SelectionContext = createContext<SelectionState | null>(null);

/** Lets other screens (profile, favourites) open a station on the map. */
export function SelectionProvider({ children }: { children: ReactNode }) {
  const [selectedId, select] = useState<string | null>(null);
  return (
    <SelectionContext.Provider value={{ selectedId, select }}>{children}</SelectionContext.Provider>
  );
}

export function useSelection() {
  const ctx = useContext(SelectionContext);
  if (!ctx) throw new Error("useSelection must be used inside SelectionProvider");
  return ctx;
}
