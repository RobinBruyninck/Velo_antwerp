import * as Location from "expo-location";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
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

export function LocationProvider({ children }: { children: ReactNode }) {
  const [coords, setCoords] = useState<Coords>(CITY_CENTRE);
  const [isReal, setIsReal] = useState(false);
  const [denied, setDenied] = useState(false);

  const request = useCallback(() => {
    Location.requestForegroundPermissionsAsync()
      .then(({ status }) => {
        if (status !== "granted") {
          setDenied(true);
          return;
        }
        setDenied(false);
        return Location.getCurrentPositionAsync({
          accuracy: Location.Accuracy.Balanced,
        }).then((pos) => {
          setCoords({ latitude: pos.coords.latitude, longitude: pos.coords.longitude });
          setIsReal(true);
        });
      })
      .catch(() => setDenied(true));
  }, []);

  useEffect(() => {
    request();
  }, [request]);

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
