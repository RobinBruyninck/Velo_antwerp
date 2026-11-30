import type { SFSymbol } from "expo-symbols";

import type { Route } from "@/lib/directions";
import { distance, type Coords } from "@/lib/geo";

/** Prepared route: cumulative distance per vertex and per maneuver, for fast tracking. */
export type TrackedRoute = Route & {
  /** Metres from the start to each vertex. */
  along: number[];
  /** Metres from the start to each step's maneuver. */
  stepAlong: number[];
  length: number;
};

type Projection = { along: number; offset: number };

/** Local flat projection in metres around a reference latitude (fine at city scale). */
function toXY(p: Coords, refLat: number) {
  const k = 111_320;
  return { x: p.longitude * k * Math.cos((refLat * Math.PI) / 180), y: p.latitude * 110_540 };
}

/** Closest point on the polyline: how far along it, and how far off it, in metres. */
export function project(route: { coordinates: Coords[]; along: number[] }, p: Coords): Projection {
  const pts = route.coordinates;
  const ref = p.latitude;
  const P = toXY(p, ref);
  let best: Projection = { along: 0, offset: Infinity };
  for (let i = 0; i < pts.length - 1; i++) {
    const A = toXY(pts[i], ref);
    const B = toXY(pts[i + 1], ref);
    const dx = B.x - A.x;
    const dy = B.y - A.y;
    const len2 = dx * dx + dy * dy;
    const t = len2 ? Math.max(0, Math.min(1, ((P.x - A.x) * dx + (P.y - A.y) * dy) / len2)) : 0;
    const cx = A.x + t * dx;
    const cy = A.y + t * dy;
    const offset = Math.hypot(P.x - cx, P.y - cy);
    if (offset < best.offset) {
      best = { along: route.along[i] + t * Math.sqrt(len2), offset };
    }
  }
  return best;
}

export function trackRoute(route: Route): TrackedRoute {
  const along = [0];
  for (let i = 1; i < route.coordinates.length; i++) {
    along.push(along[i - 1] + distance(route.coordinates[i - 1], route.coordinates[i]));
  }
  const base = { coordinates: route.coordinates, along };
  const stepAlong = route.steps.map((s) => project(base, s.maneuver.location).along);
  return { ...route, along, stepAlong, length: along[along.length - 1] ?? 0 };
}

export type Progress = {
  /** Metres already done along the route. */
  along: number;
  /** Metres left to the destination along the route. */
  remaining: number;
  /** Seconds left, at the route's own average speed. */
  eta: number;
  /** Index of the next maneuver to show. */
  stepIndex: number;
  /** Metres to that maneuver. */
  toManeuver: number;
  /** Metres between the user and the route line. */
  offset: number;
};

export function progressOn(route: TrackedRoute, user: Coords): Progress {
  const { along, offset } = project(route, user);
  // Next maneuver = first one still ahead of us (5 m tolerance).
  let stepIndex = route.steps.length - 1;
  for (let i = 1; i < route.stepAlong.length; i++) {
    if (route.stepAlong[i] > along + 5) {
      stepIndex = i;
      break;
    }
  }
  const remaining = Math.max(0, route.length - along);
  const speed = route.duration > 0 ? route.distance / route.duration : 1.3;
  return {
    along,
    remaining,
    eta: remaining / speed,
    stepIndex,
    toManeuver: Math.max(0, route.stepAlong[stepIndex] - along),
    offset,
  };
}

/** SF Symbol for a Mapbox maneuver. */
export function maneuverSymbol(type: string, modifier?: string): SFSymbol {
  if (type === "arrive") return "mappin.and.ellipse";
  if (type === "depart") return "location.north.line.fill";
  if (type === "roundabout" || type === "rotary" || type === "exit roundabout") {
    return "arrow.triangle.turn.up.right.circle";
  }
  switch (modifier) {
    case "uturn":
      return "arrow.uturn.down";
    case "sharp left":
    case "left":
      return "arrow.turn.up.left";
    case "sharp right":
    case "right":
      return "arrow.turn.up.right";
    case "slight left":
      return "arrow.up.left";
    case "slight right":
      return "arrow.up.right";
    default:
      return "arrow.up";
  }
}

/** "120 m", "1,2 km": rounded the way people say it while moving. */
export function formatNavDistance(metres: number): string {
  if (metres < 1000) {
    const step = metres < 100 ? 10 : 50;
    return `${Math.max(step, Math.round(metres / step) * step)} m`;
  }
  return `${(metres / 1000).toFixed(1).replace(".", ",")} km`;
}

export function formatMinutes(seconds: number): string {
  return `${Math.max(1, Math.round(seconds / 60))} min`;
}

export function arrivalTime(seconds: number): string {
  const d = new Date(Date.now() + seconds * 1000);
  return d.toLocaleTimeString("nl-BE", { hour: "2-digit", minute: "2-digit" });
}

const rad = (d: number) => (d * Math.PI) / 180;

/** Compass bearing from a to b, 0 = north, clockwise, in degrees. */
export function bearing(a: Coords, b: Coords): number {
  const y = Math.sin(rad(b.longitude - a.longitude)) * Math.cos(rad(b.latitude));
  const x =
    Math.cos(rad(a.latitude)) * Math.sin(rad(b.latitude)) -
    Math.sin(rad(a.latitude)) *
      Math.cos(rad(b.latitude)) *
      Math.cos(rad(b.longitude - a.longitude));
  return ((Math.atan2(y, x) * 180) / Math.PI + 360) % 360;
}

/** Point a number of metres from the start, along the route. */
export function pointAt(route: TrackedRoute, at: number): Coords {
  const { coordinates: pts, along } = route;
  if (at <= 0) return pts[0];
  for (let i = 0; i < pts.length - 1; i++) {
    if (along[i + 1] >= at) {
      const seg = along[i + 1] - along[i];
      const t = seg ? (at - along[i]) / seg : 0;
      return {
        latitude: pts[i].latitude + t * (pts[i + 1].latitude - pts[i].latitude),
        longitude: pts[i].longitude + t * (pts[i + 1].longitude - pts[i].longitude),
      };
    }
  }
  return pts[pts.length - 1];
}

/** The route split where you are: the part behind you and the part still ahead. */
export function splitAt(route: TrackedRoute, at: number): { done: Coords[]; ahead: Coords[] } {
  const here = pointAt(route, at);
  const i = route.along.findIndex((a) => a > at);
  if (i === -1) return { done: route.coordinates, ahead: [here] };
  return {
    done: [...route.coordinates.slice(0, i), here],
    ahead: [here, ...route.coordinates.slice(i)],
  };
}

export type RouteArrow = { latitude: number; longitude: number; bearing: number };

/** Small arrows on the route ahead of you, pointing the way you have to go. */
export function arrowsAhead(route: TrackedRoute, at: number, every = 45, count = 10): RouteArrow[] {
  const arrows: RouteArrow[] = [];
  for (let k = 1; k <= count; k++) {
    const d = at + k * every;
    if (d >= route.length - 10) break;
    const p = pointAt(route, d);
    arrows.push({ ...p, bearing: bearing(pointAt(route, d - 4), pointAt(route, d + 4)) });
  }
  return arrows;
}

/**
 * Which way to turn to follow the route, relative to where you are facing:
 * 0 = straight ahead, 90 = to your right, 180 = behind you.
 */
export function directionToRoute(
  route: TrackedRoute,
  user: Coords,
  at: number,
  heading: number,
): number {
  const target = pointAt(route, at + 25);
  return (bearing(user, target) - heading + 360) % 360;
}
