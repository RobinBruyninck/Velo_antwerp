import { createContext, useContext, useState, type ReactNode } from "react";

/** "bike": I need a bike. "slot": I need a free place to return one. */
export type Mode = "bike" | "slot";

const ModeContext = createContext<{ mode: Mode; setMode: (m: Mode) => void } | null>(
  null,
);

export function ModeProvider({ children }: { children: ReactNode }) {
  const [mode, setMode] = useState<Mode>("bike");
  return <ModeContext.Provider value={{ mode, setMode }}>{children}</ModeContext.Provider>;
}

export function useMode() {
  const ctx = useContext(ModeContext);
  if (!ctx) throw new Error("useMode must be used inside ModeProvider");
  return ctx;
}
