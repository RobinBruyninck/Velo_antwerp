import type { Station } from "@/lib/citybikes";
import { distance } from "@/lib/geo";
import type { Checkin } from "@/providers/user-data-provider";

/** A pickup further back than this before its dropoff is not counted as one ride. */
const MAX_RIDE_SECONDS = 4 * 60 * 60;
/** Average car emissions used for the CO₂ estimate (grams per km). */
const CAR_GRAMS_PER_KM = 120;

export type Ride = {
  from: string;
  to: string;
  start: Date;
  seconds: number;
  /** Straight line between the two stations, in metres. */
  metres: number;
};

export type DayPart = "ochtend" | "middag" | "avond" | "nacht";

export type RideStats = {
  /** Every "Fiets nemen", also when the ride was never closed. */
  rides: number;
  /** Rides with both a pickup and a dropoff. */
  finished: Ride[];
  totalSeconds: number;
  totalKm: number;
  longestSeconds: number;
  averageSeconds: number;
  co2Kg: number;
  visited: number;
  topStationId: string | null;
  topCount: number;
  /** Rides per day for the last 7 days, today last. */
  week: number[];
  /** Weekday of each bar in `week`, 0 = Monday. */
  weekdays: number[];
  /** Days in a row with at least one ride, up to today (or yesterday). */
  streak: number;
  /** When you ride most, or null without rides. */
  dayPart: DayPart | null;
};

const dayKey = (d: Date) => `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;

function dayPartOf(d: Date): DayPart {
  const h = d.getHours();
  if (h >= 5 && h < 12) return "ochtend";
  if (h >= 12 && h < 17) return "middag";
  if (h >= 17 && h < 23) return "avond";
  return "nacht";
}

/** Pair each "Fiets nemen" with the next "Fiets zetten" into rides. */
export function pairRides(
  checkins: Checkin[],
  getStation: (id: string) => Station | undefined,
): Ride[] {
  const sorted = [...checkins].sort(
    (a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime(),
  );
  const rides: Ride[] = [];
  let open: Checkin | null = null;
  for (const c of sorted) {
    if (c.kind === "pickup") {
      open = c;
      continue;
    }
    if (!open) continue;
    const start = new Date(open.created_at);
    const seconds = (new Date(c.created_at).getTime() - start.getTime()) / 1000;
    if (seconds > 0 && seconds <= MAX_RIDE_SECONDS) {
      const a = getStation(open.station_id);
      const b = getStation(c.station_id);
      rides.push({
        from: open.station_id,
        to: c.station_id,
        start,
        seconds,
        metres: a && b ? distance(a, b) : 0,
      });
    }
    open = null;
  }
  return rides;
}

export function rideStats(
  checkins: Checkin[],
  getStation: (id: string) => Station | undefined,
  now = new Date(),
): RideStats {
  const pickups = checkins.filter((c) => c.kind === "pickup");
  const finished = pairRides(checkins, getStation);
  const totalSeconds = finished.reduce((a, r) => a + r.seconds, 0);
  const totalKm = finished.reduce((a, r) => a + r.metres, 0) / 1000;

  const perStation = new Map<string, number>();
  for (const c of checkins) perStation.set(c.station_id, (perStation.get(c.station_id) ?? 0) + 1);
  let topStationId: string | null = null;
  let topCount = 0;
  for (const [id, n] of perStation) {
    if (n > topCount) {
      topStationId = id;
      topCount = n;
    }
  }

  // Last 7 days, today last.
  const first = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 6);
  const week = [0, 0, 0, 0, 0, 0, 0];
  const weekdays = week.map((_, i) => (first.getDay() + i + 6) % 7);
  const days = new Set<string>();
  const parts = new Map<DayPart, number>();
  for (const c of pickups) {
    const d = new Date(c.created_at);
    days.add(dayKey(d));
    parts.set(dayPartOf(d), (parts.get(dayPartOf(d)) ?? 0) + 1);
    const index = Math.floor((d.getTime() - first.getTime()) / 86_400_000);
    if (index >= 0 && index < 7) week[index] += 1;
  }

  // Streak: count back from today; a streak that ended yesterday still counts.
  let streak = 0;
  const cursor = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  if (!days.has(dayKey(cursor))) cursor.setDate(cursor.getDate() - 1);
  while (days.has(dayKey(cursor))) {
    streak += 1;
    cursor.setDate(cursor.getDate() - 1);
  }

  let dayPart: DayPart | null = null;
  let best = 0;
  for (const [part, n] of parts) {
    if (n > best) {
      dayPart = part;
      best = n;
    }
  }

  return {
    rides: pickups.length,
    finished,
    totalSeconds,
    totalKm,
    longestSeconds: finished.reduce((a, r) => Math.max(a, r.seconds), 0),
    averageSeconds: finished.length ? totalSeconds / finished.length : 0,
    co2Kg: (totalKm * CAR_GRAMS_PER_KM) / 1000,
    visited: perStation.size,
    topStationId,
    topCount,
    week,
    weekdays,
    streak,
    dayPart,
  };
}

/** "42 min", "1 u 05". */
export function formatRideTime(seconds: number): string {
  const minutes = Math.round(seconds / 60);
  if (minutes < 60) return `${minutes} min`;
  return `${Math.floor(minutes / 60)} u ${String(minutes % 60).padStart(2, "0")}`;
}

/** "12,4 km", "800 m". */
export function formatKm(km: number): string {
  if (km < 1) return `${Math.round(km * 1000)} m`;
  return `${km.toLocaleString("nl-BE", { maximumFractionDigits: 1 })} km`;
}
