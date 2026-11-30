import type { Station } from "@/lib/citybikes";
import { distance, type Coords } from "@/lib/geo";

/**
 * One status per station, no mode needed:
 * ok = bikes and free places, empty = no bikes, full = no free places.
 */
export type Status = "ok" | "empty" | "full" | "closed";

export function statusFor(station: Station): Status {
  if (!station.isOpen) return "closed";
  if (station.freeBikes === 0) return "empty";
  if (station.emptySlots === 0) return "full";
  return "ok";
}

export const STATUS_LABEL: Record<Status, string> = {
  ok: "Fietsen en plaatsen",
  empty: "Leeg",
  full: "Vol",
  closed: "Gesloten",
};

export function bikesLabel(n: number): string {
  return `${n} ${n === 1 ? "fiets" : "fietsen"}`;
}

export function slotsLabel(n: number): string {
  return `${n} ${n === 1 ? "vrije plaats" : "vrije plaatsen"}`;
}

/** What you need from a station: a bike to take, or a place to return one. */
export type Need = "bike" | "slot";

export type StationWithDistance = Station & { distance: number };

export function sortByDistance(stations: Station[], from: Coords): StationWithDistance[] {
  return stations
    .map((s) => ({ ...s, distance: distance(from, s) }))
    .sort((a, b) => a.distance - b.distance);
}

/** Closest open station that still has at least one bike, or one free place. */
export function nearestAlternative(
  station: Station,
  all: Station[],
  need: Need,
): StationWithDistance | undefined {
  return sortByDistance(
    all.filter(
      (s) => s.id !== station.id && s.isOpen && (need === "bike" ? s.freeBikes : s.emptySlots) > 0,
    ),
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
