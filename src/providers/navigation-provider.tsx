import * as Location from "expo-location";
import * as Speech from "expo-speech";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";

import { fetchRoute, RouteError, type Profile, type RouteErrorKind } from "@/lib/directions";
import { distance, type Coords } from "@/lib/geo";
import type { Place } from "@/lib/geocoding";
import { success, turnSoon, warning } from "@/lib/haptics";
import { progressOn, trackRoute, type Progress, type TrackedRoute } from "@/lib/route-progress";
import { useUserLocation } from "@/providers/location-provider";
import { useRide } from "@/providers/ride-provider";

/** Leave the route by more than this many metres, twice in a row, and we recalculate. */
const OFF_ROUTE_METRES = 35;
const REROUTE_COOLDOWN_MS = 10_000;
/** Faster than this (m/s, about 7 km/h) the GPS course is reliable; slower we use the compass. */
const MOVING_SPEED = 2;
/** Compass updates smaller than this (degrees) or sooner than this (ms) are ignored. */
const COMPASS_STEP = 8;
const COMPASS_EVERY_MS = 250;

/** Smallest difference between two compass angles, 0 to 180. */
const angleDiff = (a: number, b: number) => Math.abs(((a - b + 540) % 360) - 180);
/** Closer than this to the station (or address) counts as arrived. */
const ARRIVED_METRES = 30;
/** GPS fixes less accurate than this (metres) never count as "off the route". */
const MAX_ACCURACY_FOR_OFF_ROUTE = 30;
/** Buzz this many metres before a turn. */
const BUZZ_BEFORE_TURN = 40;
/** iOS Dutch voice (Flemish when available). */
const VOICE_LANGUAGE = "nl-BE";

export type NavErrorKind = RouteErrorKind | "no-location";

/** A station, or an address (id starts with "place:"). */
export type Destination = { id: string; name: string; latitude: number; longitude: number };

/** A trip to an address: walk to a bike, cycle to a station near the address, walk the rest. */
export type TripStage = "to-bike" | "to-dock" | "to-place";

export const isPlace = (d: { id: string }) => d.id.startsWith("place:");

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
      /** Your real speed in m/s, smoothed; null while unknown. */
      speed: number | null;
      rerouting: boolean;
    }
  | { phase: "arrived"; destination: Destination; profile: Profile };

type NavContext = {
  /** Spoken directions on or off. */
  voiceOn: boolean;
  setVoiceOn: (on: boolean) => void;
  nav: NavState;
  preview: (to: Destination, profile: Profile) => void;
  /** Where you are going with your bike: picks the station to leave it at. */
  trip: Place | null;
  /** Choosing a new destination starts at the first leg: walk to a bike. */
  setTrip: (place: Place | null) => void;
  /** Which leg of the trip you are on. */
  stage: TripStage;
  setStage: (stage: TripStage) => void;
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
  const [trip, setTripState] = useState<Place | null>(null);
  const [stage, setStage] = useState<TripStage>("to-bike");
  const setTrip = useCallback((place: Place | null) => {
    setTripState(place);
    setStage("to-bike");
  }, []);

  // Bike parked during a trip: only the walk to the destination is left.
  const { lastRide } = useRide();
  useEffect(() => {
    if (lastRide) Promise.resolve().then(() => setStage("to-place"));
  }, [lastRide]);

  const navRef = useRef(nav);
  const userRef = useRef<Coords | null>(null);
  const watcher = useRef<Location.LocationSubscription | null>(null);
  const compassWatcher = useRef<Location.LocationSubscription | null>(null);
  const compass = useRef<number | null>(null);
  const speed = useRef(0);
  const lastCompassPush = useRef(0);
  const smoothSpeed = useRef<number | null>(null);
  /** Announcements and buzzes already given on this route, so each one happens once. */
  const said = useRef(new Set<string>());
  const [voiceOn, setVoiceOnState] = useState(true);
  const voiceRef = useRef(true);
  const setVoiceOn = useCallback((on: boolean) => {
    voiceRef.current = on;
    setVoiceOnState(on);
    if (!on) Speech.stop();
  }, []);

  const say = useCallback((text: string) => {
    if (!voiceRef.current) return;
    Speech.stop();
    Speech.speak(text, { language: VOICE_LANGUAGE });
  }, []);

  /** Speak the right announcement and buzz before a turn, each once. */
  const guide = useCallback(
    (route: TrackedRoute, progress: Progress) => {
      // The step you are riding now announces the maneuver at its end (the next turn).
      const riding = route.steps[progress.stepIndex - 1];
      if (riding) {
        const due = riding.voice
          .map((v, i) => ({ ...v, key: `${progress.stepIndex}-${i}` }))
          .filter((v) => !said.current.has(v.key) && progress.toManeuver <= v.before + 5);
        if (due.length) {
          due.forEach((v) => said.current.add(v.key));
          // Several due at once (after a GPS jump): only the closest one still makes sense.
          say(due.reduce((a, b) => (b.before < a.before ? b : a)).text);
        }
      }
      const next = route.steps[progress.stepIndex];
      const buzzKey = `buzz-${progress.stepIndex}`;
      if (
        next &&
        next.maneuver.type !== "arrive" &&
        progress.toManeuver <= BUZZ_BEFORE_TURN &&
        !said.current.has(buzzKey)
      ) {
        said.current.add(buzzKey);
        turnSoon();
      }
    },
    [say],
  );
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
    compassWatcher.current?.remove();
    compassWatcher.current = null;
    compass.current = null;
  }, []);

  useEffect(() => stopWatching, [stopWatching]);

  /** Fetch a route for the preview; ignores answers that arrive after a newer request. */
  const load = useCallback((destination: Destination, profile: Profile) => {
    const from = userRef.current;
    const id = ++requestId.current;
    if (!from) {
      setNav({
        phase: "preview",
        destination,
        profile,
        route: null,
        loading: false,
        error: "no-location",
      });
      return;
    }
    setNav({ phase: "preview", destination, profile, route: null, loading: true, error: null });
    fetchRoute(from, destination, profile)
      .then((route) => {
        if (id !== requestId.current) return;
        setNav({
          phase: "preview",
          destination,
          profile,
          route: trackRoute(route),
          loading: false,
          error: null,
        });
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
    (to: Destination, profile: Profile) => {
      stopWatching();
      load({ id: to.id, name: to.name, latitude: to.latitude, longitude: to.longitude }, profile);
    },
    [load, stopWatching],
  );

  const setProfile = useCallback(
    (profile: Profile) => {
      const current = navRef.current;
      if (current.phase === "preview" && current.profile !== profile)
        load(current.destination, profile);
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
      // Moving fast: the GPS course is where you are going. Slow or standing: the compass is
      // where you are facing, so the map turns with you even before you start moving.
      speed.current = pos.coords.speed ?? 0;
      // Smoothed real speed, for the arrival time and the camera zoom.
      if (pos.coords.speed !== null && pos.coords.speed >= 0) {
        smoothSpeed.current =
          smoothSpeed.current === null
            ? pos.coords.speed
            : smoothSpeed.current * 0.7 + pos.coords.speed * 0.3;
      }
      const course =
        pos.coords.heading !== null && pos.coords.heading >= 0 ? pos.coords.heading : null;
      const heading =
        course !== null && speed.current >= MOVING_SPEED ? course : (compass.current ?? course);

      if (distance(user, current.destination) < ARRIVED_METRES) {
        stopWatching();
        success();
        say(`Je bent er. ${current.destination.name}.`);
        setNav({ phase: "arrived", destination: current.destination, profile: current.profile });
        return;
      }

      const routeProgress = progressOn(current.route, user);
      // Arrival time from your real speed once you ride, mixed with the route's own estimate.
      const routeSpeed =
        current.route.duration > 0 ? current.route.distance / current.route.duration : 4.4;
      const v = smoothSpeed.current;
      const progress =
        v !== null && v >= MOVING_SPEED
          ? { ...routeProgress, eta: routeProgress.remaining / ((v + routeSpeed) / 2) }
          : routeProgress;
      // A vague fix (between high buildings) never counts as leaving the route.
      const accurate = (pos.coords.accuracy ?? 0) <= MAX_ACCURACY_FOR_OFF_ROUTE;
      offCount.current = progress.offset > OFF_ROUTE_METRES && accurate ? offCount.current + 1 : 0;
      const shouldReroute =
        offCount.current >= 2 &&
        Date.now() - lastReroute.current > REROUTE_COOLDOWN_MS &&
        !current.rerouting;

      setNav({
        ...current,
        user,
        heading,
        speed: smoothSpeed.current,
        progress,
        rerouting: current.rerouting || shouldReroute,
      });
      if (!current.rerouting && !shouldReroute) guide(current.route, progress);

      if (shouldReroute) {
        lastReroute.current = Date.now();
        offCount.current = 0;
        fetchRoute(user, current.destination, current.profile)
          .then((route) => {
            const latest = navRef.current;
            if (latest.phase !== "active") return;
            const tracked = trackRoute(route);
            warning();
            // New route, new announcements.
            said.current.clear();
            say("Nieuwe route.");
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
    [stopWatching, guide, say],
  );

  const onCompass = useCallback((h: Location.LocationHeadingObject) => {
    const value = h.trueHeading >= 0 ? h.trueHeading : h.magHeading;
    if (value < 0) return;
    compass.current = value;
    const current = navRef.current;
    if (current.phase !== "active" || speed.current >= MOVING_SPEED) return;
    const now = Date.now();
    if (now - lastCompassPush.current < COMPASS_EVERY_MS) return;
    if (current.heading !== null && angleDiff(value, current.heading) < COMPASS_STEP) return;
    lastCompassPush.current = now;
    setNav({ ...current, heading: value });
  }, []);

  const start = useCallback(() => {
    const current = navRef.current;
    const user = userRef.current;
    if (current.phase !== "preview" || !current.route || !user) return;
    success();
    offCount.current = 0;
    lastReroute.current = Date.now();
    said.current.clear();
    smoothSpeed.current = null;
    setNav({
      phase: "active",
      destination: current.destination,
      profile: current.profile,
      route: current.route,
      progress: progressOn(current.route, user),
      user,
      heading: null,
      speed: null,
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
    Location.watchHeadingAsync(onCompass)
      .then((sub) => {
        if (navRef.current.phase === "active") compassWatcher.current = sub;
        else sub.remove();
      })
      .catch(() => {
        // No compass (simulator): the GPS course still works while moving.
      });
  }, [onFix, onCompass, stopWatching]);

  const stop = useCallback(() => {
    requestId.current++;
    stopWatching();
    Speech.stop();
    setNav({ phase: "idle" });
  }, [stopWatching]);

  const done = useCallback(() => {
    const current = navRef.current;
    // Arrived at the final address: the trip is over.
    if (current.phase === "arrived" && isPlace(current.destination)) setTrip(null);
    setNav({ phase: "idle" });
  }, [setTrip]);

  return (
    <Ctx.Provider
      value={{
        nav,
        preview,
        setProfile,
        retry,
        start,
        stop,
        done,
        trip,
        setTrip,
        stage,
        setStage,
        voiceOn,
        setVoiceOn,
      }}
    >
      {children}
    </Ctx.Provider>
  );
}

export function useNav() {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error("useNav must be used inside NavigationProvider");
  return ctx;
}
