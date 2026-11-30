import AsyncStorage from "@react-native-async-storage/async-storage";
import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";

import { useUserData, type CheckinKind } from "@/providers/user-data-provider";

/** A ride that is going on now: from "Fiets nemen" until "Fiets zetten". */
export type Ride = { stationId: string; startedAt: number };

/** The ride that just ended, for a short summary. */
export type FinishedRide = { from: string; to: string; seconds: number; endedAt: number };

type RideContext = {
  ride: Ride | null;
  lastRide: FinishedRide | null;
  /** Save a check-in and start or end the ride with it. Returns an error text or null. */
  checkin: (stationId: string, kind: CheckinKind) => Promise<string | null>;
  /** End the ride without a check-in (for example: wrong button). */
  cancelRide: () => void;
  dismissLastRide: () => void;
};

const KEY = "velo.ride";
const Ctx = createContext<RideContext | null>(null);

export function RideProvider({ children }: { children: ReactNode }) {
  const { addCheckin } = useUserData();
  const [ride, setRide] = useState<Ride | null>(null);
  const [lastRide, setLastRide] = useState<FinishedRide | null>(null);

  // A ride survives closing the app: read it back once.
  useEffect(() => {
    AsyncStorage.getItem(KEY)
      .then((raw) => {
        if (raw) setRide(JSON.parse(raw) as Ride);
      })
      .catch(() => {});
  }, []);

  const save = useCallback((next: Ride | null) => {
    setRide(next);
    (next ? AsyncStorage.setItem(KEY, JSON.stringify(next)) : AsyncStorage.removeItem(KEY)).catch(
      () => {},
    );
  }, []);

  const checkin = useCallback(
    async (stationId: string, kind: CheckinKind) => {
      const error = await addCheckin(stationId, kind);
      if (error) return error;
      if (kind === "pickup") {
        setLastRide(null);
        save({ stationId, startedAt: Date.now() });
      } else {
        if (ride) {
          setLastRide({
            from: ride.stationId,
            to: stationId,
            seconds: Math.round((Date.now() - ride.startedAt) / 1000),
            endedAt: Date.now(),
          });
        }
        save(null);
      }
      return null;
    },
    [addCheckin, ride, save],
  );

  const cancelRide = useCallback(() => save(null), [save]);
  const dismissLastRide = useCallback(() => setLastRide(null), []);

  return (
    <Ctx.Provider value={{ ride, lastRide, checkin, cancelRide, dismissLastRide }}>
      {children}
    </Ctx.Provider>
  );
}

export function useRide() {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error("useRide must be used inside RideProvider");
  return ctx;
}

/** "4:07" or "1:02:15". */
export function formatDuration(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = String(s % 60).padStart(2, "0");
  return h ? `${h}:${String(m).padStart(2, "0")}:${sec}` : `${m}:${sec}`;
}
