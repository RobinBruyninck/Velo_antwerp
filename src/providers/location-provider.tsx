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

import { CITY_CENTRE, type Coords } from "@/lib/geo";

type LocationState = {
  coords: Coords;
  /** False while we fall back to Groenplaats. */
  isReal: boolean;
  denied: boolean;
  request: () => void;
};

const LocationContext = createContext<LocationState | null>(null);

/** Follows the user's GPS position while the app is open. */
export function LocationProvider({ children }: { children: ReactNode }) {
  const [coords, setCoords] = useState<Coords>(CITY_CENTRE);
  const [isReal, setIsReal] = useState(false);
  const [denied, setDenied] = useState(false);
  const watcher = useRef<Location.LocationSubscription | null>(null);

  const follow = useCallback(async (status: Location.PermissionStatus) => {
    if (status !== "granted") {
      setDenied(true);
      return;
    }
    setDenied(false);
    if (watcher.current) return;
    watcher.current = await Location.watchPositionAsync(
      { accuracy: Location.Accuracy.High, distanceInterval: 10 },
      (pos) => {
        setCoords({ latitude: pos.coords.latitude, longitude: pos.coords.longitude });
        setIsReal(true);
      },
    );
  }, []);

  /** Ask iOS for permission (shows the system dialog once), then follow the GPS. */
  const request = useCallback(() => {
    Location.requestForegroundPermissionsAsync()
      .then(({ status }) => follow(status))
      .catch(() => setDenied(true));
  }, [follow]);

  // On start only check: the onboarding explains why before iOS asks.
  useEffect(() => {
    Location.getForegroundPermissionsAsync()
      .then(({ status }) => follow(status))
      .catch(() => setDenied(true));
    return () => {
      watcher.current?.remove();
      watcher.current = null;
    };
  }, [follow]);

  return (
    <LocationContext.Provider value={{ coords, isReal, denied, request }}>
      {children}
    </LocationContext.Provider>
  );
}

export function useUserLocation(): LocationState {
  const ctx = useContext(LocationContext);
  if (!ctx) throw new Error("useUserLocation must be used inside LocationProvider");
  return ctx;
}
