import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { AppState } from "react-native";

import {
  fetchStations,
  StationsFetchError,
  type FetchErrorKind,
  type Station,
} from "@/lib/citybikes";

/** citybik.es allows 300 requests per hour: never fetch more than once a minute. */
const MIN_INTERVAL_MS = 60_000;

type StationsState = {
  stations: Station[];
  /** True until the first fetch attempt has finished. */
  loading: boolean;
  error: FetchErrorKind | null;
  lastFetched: Date | null;
  refresh: () => Promise<void>;
  getStation: (id: string) => Station | undefined;
};

const StationsContext = createContext<StationsState | null>(null);

export function StationsProvider({ children }: { children: ReactNode }) {
  const [stations, setStations] = useState<Station[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<FetchErrorKind | null>(null);
  const [lastFetched, setLastFetched] = useState<Date | null>(null);
  const lastAttempt = useRef(0);
  const inFlight = useRef(false);

  const refresh = useCallback((): Promise<void> => {
    const now = Date.now();
    if (inFlight.current || now - lastAttempt.current < MIN_INTERVAL_MS) {
      return Promise.resolve();
    }
    inFlight.current = true;
    lastAttempt.current = now;
    return fetchStations()
      .then(
        (next) => {
          setStations(next);
          setLastFetched(new Date());
          setError(null);
        },
        (e: unknown) => {
          // Keep the last known stations visible; only report the error.
          setError(e instanceof StationsFetchError ? e.kind : "server");
        },
      )
      .finally(() => {
        inFlight.current = false;
        setLoading(false);
      });
  }, []);

  useEffect(() => {
    refresh();
    let timer: ReturnType<typeof setInterval> | null = setInterval(
      refresh,
      MIN_INTERVAL_MS,
    );
    // Pause polling while the app is in the background.
    const sub = AppState.addEventListener("change", (state) => {
      if (state === "active") {
        refresh();
        timer ??= setInterval(refresh, MIN_INTERVAL_MS);
      } else if (timer) {
        clearInterval(timer);
        timer = null;
      }
    });
    return () => {
      if (timer) clearInterval(timer);
      sub.remove();
    };
  }, [refresh]);

  const getStation = useCallback(
    (id: string) => stations.find((s) => s.id === id),
    [stations],
  );

  return (
    <StationsContext.Provider
      value={{ stations, loading, error, lastFetched, refresh, getStation }}
    >
      {children}
    </StationsContext.Provider>
  );
}

export function useStations(): StationsState {
  const ctx = useContext(StationsContext);
  if (!ctx) throw new Error("useStations must be used inside StationsProvider");
  return ctx;
}
