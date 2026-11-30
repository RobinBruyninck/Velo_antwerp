import type { Coords } from "@/lib/geo";

/**
 * Mapbox Geocoding API v6 (forward search), same public token as the Directions API.
 * Only used to turn what you type into a destination. Results are not stored.
 * https://docs.mapbox.com/api/search/geocoding/
 */
const TOKEN = process.env.EXPO_PUBLIC_MAPBOX_TOKEN;

export const isGeocodingConfigured = Boolean(TOKEN);

/** Antwerp and the Velo area around it: west, south, east, north. */
const ANTWERP_BBOX = "4.28,51.12,4.55,51.32";

export type Place = {
  id: string;
  name: string;
  /** Rest of the address, for example "2000 Antwerpen". */
  address: string;
  latitude: number;
  longitude: number;
};

type ApiFeature = {
  id: string;
  geometry: { coordinates: [number, number] };
  properties: { name?: string; place_formatted?: string; full_address?: string };
};

export async function searchPlaces(query: string, near: Coords): Promise<Place[]> {
  if (!TOKEN) return [];
  const url =
    `https://api.mapbox.com/search/geocode/v6/forward?q=${encodeURIComponent(query)}` +
    `&proximity=${near.longitude},${near.latitude}&bbox=${ANTWERP_BBOX}` +
    `&country=be&language=nl&limit=5&autocomplete=true&access_token=${TOKEN}`;
  const response = await fetch(url);
  if (!response.ok) throw new Error(`Status ${response.status}`);
  const data = (await response.json()) as { features?: ApiFeature[] };
  return (data.features ?? []).map((f) => ({
    id: `place:${f.id}`,
    name: f.properties.name ?? f.properties.full_address ?? query,
    // "2000 Antwerpen, Provincie Antwerpen, België" → "2000 Antwerpen"
    address: (f.properties.place_formatted ?? "").split(",")[0].trim(),
    latitude: f.geometry.coordinates[1],
    longitude: f.geometry.coordinates[0],
  }));
}
