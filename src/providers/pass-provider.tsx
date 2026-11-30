import AsyncStorage from "@react-native-async-storage/async-storage";
import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";

import { passOption, type PassType } from "@/lib/passes";

/** A bought pass. Fictional: kept on this phone only, nothing is paid. */
export type Pass = { type: PassType; boughtAt: number; validUntil: number };

type PassContext = {
  /** The pass that is still valid, or null. */
  pass: Pass | null;
  buy: (type: PassType) => Promise<Pass>;
};

const KEY = "velo.pass";
const Ctx = createContext<PassContext | null>(null);

export function PassProvider({ children }: { children: ReactNode }) {
  const [stored, setStored] = useState<Pass | null>(null);
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    AsyncStorage.getItem(KEY)
      .then((raw) => {
        if (raw) setStored(JSON.parse(raw) as Pass);
      })
      .catch(() => {});
    // Re-check every minute, so a pass that runs out disappears.
    const timer = setInterval(() => setNow(Date.now()), 60_000);
    return () => clearInterval(timer);
  }, []);

  const buy = useCallback(async (type: PassType) => {
    // A short pause, like a real payment.
    await new Promise((resolve) => setTimeout(resolve, 900));
    const boughtAt = Date.now();
    const next: Pass = {
      type,
      boughtAt,
      validUntil: boughtAt + passOption(type).days * 86_400_000,
    };
    setStored(next);
    setNow(boughtAt);
    AsyncStorage.setItem(KEY, JSON.stringify(next)).catch(() => {});
    return next;
  }, []);

  const pass = stored && stored.validUntil > now ? stored : null;

  return <Ctx.Provider value={{ pass, buy }}>{children}</Ctx.Provider>;
}

export function usePass() {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error("usePass must be used inside PassProvider");
  return ctx;
}
