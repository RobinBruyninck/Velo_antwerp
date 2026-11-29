export type Coords = { latitude: number; longitude: number };

/** Groenplaats: fallback when location is not allowed. */
export const CITY_CENTRE: Coords = { latitude: 51.2194, longitude: 4.4003 };

/** Distance in metres (haversine). */
export function distance(a: Coords, b: Coords): number {
  const R = 6_371_000;
  const toRad = (d: number) => (d * Math.PI) / 180;
  const dLat = toRad(b.latitude - a.latitude);
  const dLon = toRad(b.longitude - a.longitude);
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(a.latitude)) * Math.cos(toRad(b.latitude)) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

export function formatDistance(metres: number): string {
  if (metres < 1000) return `${Math.round(metres / 10) * 10} m`;
  return `${(metres / 1000).toFixed(1).replace(".", ",")} km`;
}

/** Walking time at about 4.8 km/h, rounded up, at least 1 minute. */
export function walkMinutes(metres: number): number {
  return Math.max(1, Math.ceil(metres / 80));
}

export function formatTime(date: Date | null): string {
  if (!date) return "";
  return date.toLocaleTimeString("nl-BE", { hour: "2-digit", minute: "2-digit" });
}
