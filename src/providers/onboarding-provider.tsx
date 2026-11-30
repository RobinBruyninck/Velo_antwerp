import AsyncStorage from "@react-native-async-storage/async-storage";
import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";

const KEY = "velo.onboarding-done";

type OnboardingState = {
  /** False until the stored answer is read. */
  ready: boolean;
  done: boolean;
  finish: () => void;
  /** Show the intro again (Meer tab). */
  restart: () => void;
};

const Ctx = createContext<OnboardingState | null>(null);

/** Remembers on this phone whether the three intro screens were seen. */
export function OnboardingProvider({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState(false);
  const [done, setDone] = useState(false);

  useEffect(() => {
    AsyncStorage.getItem(KEY)
      .then((value) => setDone(value === "1"))
      .catch(() => setDone(false))
      .finally(() => setReady(true));
  }, []);

  const finish = useCallback(() => {
    setDone(true);
    AsyncStorage.setItem(KEY, "1").catch(() => {});
  }, []);

  const restart = useCallback(() => {
    setDone(false);
    AsyncStorage.removeItem(KEY).catch(() => {});
  }, []);

  return <Ctx.Provider value={{ ready, done, finish, restart }}>{children}</Ctx.Provider>;
}

export function useOnboarding() {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error("useOnboarding must be used inside OnboardingProvider");
  return ctx;
}
