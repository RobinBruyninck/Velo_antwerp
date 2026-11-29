import type { Station } from "@/lib/citybikes";
import { distance, type Coords } from "@/lib/geo";
import type { Mode } from "@/providers/mode-provider";

export function countFor(station: Station, mode: Mode): number {
  return mode === "bike" ? station.freeBikes : station.emptySlots;
}

export function unitFor(count: number, mode: Mode): string {
  if (mode === "bike") return count === 1 ? "fiets" : "fietsen";
  return count === 1 ? "plaats" : "plaatsen";
}

/** Availability level for markers: plenty (3+), few (1-2) or none. */
export type Level = "plenty" | "few" | "none";

export function levelFor(station: Station, mode: Mode): Level {
  if (!station.isOpen) return "none";
  const count = countFor(station, mode);
  if (count === 0) return "none";
  return count < 3 ? "few" : "plenty";
}

/** "LEEG" (no bikes) or "VOL" (no free places), or null. */
export function emptyLabel(station: Station): "LEEG" | "VOL" | null {
  if (station.freeBikes === 0) return "LEEG";
  if (station.emptySlots === 0) return "VOL";
  return null;
}

export type StationWithDistance = Station & { distance: number };

export function sortByDistance(stations: Station[], from: Coords): StationWithDistance[] {
  return stations
    .map((s) => ({ ...s, distance: distance(from, s) }))
    .sort((a, b) => a.distance - b.distance);
}

/** Closest open station that still has at least one bike or place for this mode. */
export function nearestAlternative(
  station: Station,
  all: Station[],
  mode: Mode,
): StationWithDistance | undefined {
  return sortByDistance(
    all.filter((s) => s.id !== station.id && s.isOpen && countFor(s, mode) > 0),
    station,
  )[0];
}

export function matchesQuery(station: Station, query: string): boolean {
  const q = query.trim().toLowerCase();
  if (!q) return true;
  return (
    station.name.toLowerCase().includes(q) ||
    station.address.toLowerCase().includes(q) ||
    station.number.includes(q) ||
    String(Number(station.number)) === q
  );
}
