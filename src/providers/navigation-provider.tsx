import * as Location from "expo-location";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";

import type { Station } from "@/lib/citybikes";
import { fetchRoute, RouteError, type Profile, type RouteErrorKind } from "@/lib/directions";
import { distance, type Coords } from "@/lib/geo";
import { success, warning } from "@/lib/haptics";
import { progressOn, trackRoute, type Progress, type TrackedRoute } from "@/lib/route-progress";
import { useUserLocation } from "@/providers/location-provider";

/** Leave the route by more than this many metres, twice in a row, and we recalculate. */
const OFF_ROUTE_METRES = 35;
const REROUTE_COOLDOWN_MS = 10_000;
/** Closer than this to the station counts as arrived. */
const ARRIVED_METRES = 25;

export type NavErrorKind = RouteErrorKind | "no-location";

type Destination = { id: string; name: string; latitude: number; longitude: number };

export type NavState =
  | { phase: "idle" }
  | {
      phase: "preview";
      destination: Destination;
      profile: Profile;
      route: TrackedRoute | null;
      loading: boolean;
      error: NavErrorKind | null;
    }
  | {
      phase: "active";
      destination: Destination;
      profile: Profile;
      route: TrackedRoute;
      progress: Progress;
      user: Coords;
      heading: number | null;
      rerouting: boolean;
    }
  | { phase: "arrived"; destination: Destination; profile: Profile };

type NavContext = {
  nav: NavState;
  preview: (station: Station, profile: Profile) => void;
  setProfile: (profile: Profile) => void;
  retry: () => void;
  start: () => void;
  /** Cancel preview or active navigation. */
  stop: () => void;
  /** Close the arrival state. */
  done: () => void;
};

const Ctx = createContext<NavContext | null>(null);

export function NavigationProvider({ children }: { children: ReactNode }) {
  const { coords, isReal } = useUserLocation();
  const [nav, setNav] = useState<NavState>({ phase: "idle" });

  const navRef = useRef(nav);
  const userRef = useRef<Coords | null>(null);
  const watcher = useRef<Location.LocationSubscription | null>(null);
  const offCount = useRef(0);
  const lastReroute = useRef(0);
  const requestId = useRef(0);

  useEffect(() => {
    navRef.current = nav;
  }, [nav]);
  useEffect(() => {
    userRef.current = isReal ? coords : null;
  }, [coords, isReal]);

  const stopWatching = useCallback(() => {
    watcher.current?.remove();
    watcher.current = null;
  }, []);

  useEffect(() => stopWatching, [stopWatching]);

  /** Fetch a route for the preview; ignores answers that arrive after a newer request. */
  const load = useCallback((destination: Destination, profile: Profile) => {
    const from = userRef.current;
    const id = ++requestId.current;
    if (!from) {
      setNav({ phase: "preview", destination, profile, route: null, loading: false, error: "no-location" });
      return;
    }
    setNav({ phase: "preview", destination, profile, route: null, loading: true, error: null });
    fetchRoute(from, destination, profile)
      .then((route) => {
        if (id !== requestId.current) return;
        setNav({ phase: "preview", destination, profile, route: trackRoute(route), loading: false, error: null });
      })
      .catch((e: unknown) => {
        if (id !== requestId.current) return;
        warning();
        setNav({
          phase: "preview",
          destination,
          profile,
          route: null,
          loading: false,
          error: e instanceof RouteError ? e.kind : "server",
        });
      });
  }, []);

  const preview = useCallback(
    (station: Station, profile: Profile) => {
      stopWatching();
      load(
        { id: station.id, name: station.name, latitude: station.latitude, longitude: station.longitude },
        profile,
      );
    },
    [load, stopWatching],
  );

  const setProfile = useCallback(
    (profile: Profile) => {
      const current = navRef.current;
      if (current.phase === "preview" && current.profile !== profile) load(current.destination, profile);
    },
    [load],
  );

  const retry = useCallback(() => {
    const current = navRef.current;
    if (current.phase === "preview") load(current.destination, current.profile);
  }, [load]);

  const onFix = useCallback(
    (pos: Location.LocationObject) => {
      const current = navRef.current;
      if (current.phase !== "active") return;
      const user = { latitude: pos.coords.latitude, longitude: pos.coords.longitude };
      const heading = pos.coords.heading !== null && pos.coords.heading >= 0 ? pos.coords.heading : null;

      if (distance(user, current.destination) < ARRIVED_METRES) {
        stopWatching();
        success();
        setNav({ phase: "arrived", destination: current.destination, profile: current.profile });
        return;
      }

      const progress = progressOn(current.route, user);
      offCount.current = progress.offset > OFF_ROUTE_METRES ? offCount.current + 1 : 0;
      const shouldReroute =
        offCount.current >= 2 && Date.now() - lastReroute.current > REROUTE_COOLDOWN_MS && !current.rerouting;

      setNav({ ...current, user, heading, progress, rerouting: current.rerouting || shouldReroute });

      if (shouldReroute) {
        lastReroute.current = Date.now();
        offCount.current = 0;
        fetchRoute(user, current.destination, current.profile)
          .then((route) => {
            const latest = navRef.current;
            if (latest.phase !== "active") return;
            const tracked = trackRoute(route);
            warning();
            setNav({
              ...latest,
              route: tracked,
              progress: progressOn(tracked, latest.user),
              rerouting: false,
            });
          })
          .catch(() => {
            const latest = navRef.current;
            if (latest.phase === "active") setNav({ ...latest, rerouting: false });
          });
      }
    },
    [stopWatching],
  );

  const start = useCallback(() => {
    const current = navRef.current;
    const user = userRef.current;
    if (current.phase !== "preview" || !current.route || !user) return;
    success();
    offCount.current = 0;
    lastReroute.current = Date.now();
    setNav({
      phase: "active",
      destination: current.destination,
      profile: current.profile,
      route: current.route,
      progress: progressOn(current.route, user),
      user,
      heading: null,
      rerouting: false,
    });
    stopWatching();
    Location.watchPositionAsync(
      { accuracy: Location.Accuracy.BestForNavigation, distanceInterval: 3, timeInterval: 1000 },
      onFix,
    ).then((sub) => {
      // Navigation may have been stopped while the watcher was starting.
      if (navRef.current.phase === "active") watcher.current = sub;
      else sub.remove();
    });
  }, [onFix, stopWatching]);

  const stop = useCallback(() => {
    requestId.current++;
    stopWatching();
    setNav({ phase: "idle" });
  }, [stopWatching]);

  const done = useCallback(() => setNav({ phase: "idle" }), []);

  return (
    <Ctx.Provider value={{ nav, preview, setProfile, retry, start, stop, done }}>
      {children}
    </Ctx.Provider>
  );
}

export function useNav() {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error("useNav must be used inside NavigationProvider");
  return ctx;
}
