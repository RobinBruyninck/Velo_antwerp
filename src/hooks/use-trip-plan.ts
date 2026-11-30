import { useMemo } from "react";

import { distance } from "@/lib/geo";
import { pickupStation, stationsForDestination } from "@/lib/stations";
import { useUserLocation } from "@/providers/location-provider";
import { useNav } from "@/providers/navigation-provider";
import { useStations } from "@/providers/stations-provider";

/**
 * The plan for the current trip, from the live station cache:
 * where to take a bike (near you) and where to leave it (near the destination).
 */
export function useTripPlan() {
  const { trip } = useNav();
  const { stations } = useStations();
  const { coords, isReal } = useUserLocation();

  return useMemo(() => {
    if (!trip) return null;
    const { recommended, options } = stationsForDestination(trip, stations);
    return {
      pickup: pickupStation(coords, stations),
      dock: recommended,
      options,
      /** Straight-line metres from you to the destination, if your location is known. */
      direct: isReal ? distance(coords, trip) : null,
    };
  }, [trip, stations, coords, isReal]);
}
