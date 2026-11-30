import type { Coords } from "@/lib/geo";

/**
 * Mapbox Directions API (walking and cycling).
 * Public token only (pk.…), stored in .env.local as EXPO_PUBLIC_MAPBOX_TOKEN.
 * https://docs.mapbox.com/api/navigation/directions/
 */
const TOKEN = process.env.EXPO_PUBLIC_MAPBOX_TOKEN;

export const isRoutingConfigured = Boolean(TOKEN);

export type Profile = "walking" | "cycling";

export type Maneuver = {
  type: string;
  modifier?: string;
  location: Coords;
};

export type RouteStep = {
  instruction: string;
  /** Metres of this step (from its maneuver to the next one). */
  distance: number;
  duration: number;
  street: string;
  maneuver: Maneuver;
  /**
   * Spoken announcements for the maneuver at the END of this step (the next turn).
   * `before` = metres before that maneuver to say it.
   */
  voice: { before: number; text: string }[];
};

export type Route = {
  profile: Profile;
  /** Real street geometry, start to end. */
  coordinates: Coords[];
  distance: number;
  duration: number;
  steps: RouteStep[];
};

export type RouteErrorKind = "not-configured" | "offline" | "no-route" | "server";

export class RouteError extends Error {
  kind: RouteErrorKind;
  constructor(kind: RouteErrorKind, message: string) {
    super(message);
    this.kind = kind;
  }
}

type ApiStep = {
  distance: number;
  duration: number;
  name: string;
  voiceInstructions?: { distanceAlongGeometry: number; announcement: string }[];
  maneuver: {
    type: string;
    modifier?: string;
    location: [number, number];
    instruction: string;
  };
};

type ApiResponse = {
  code: string;
  routes?: {
    distance: number;
    duration: number;
    geometry: { coordinates: [number, number][] };
    legs: { steps: ApiStep[] }[];
  }[];
};

const toCoords = ([longitude, latitude]: [number, number]): Coords => ({ latitude, longitude });

export async function fetchRoute(from: Coords, to: Coords, profile: Profile): Promise<Route> {
  if (!TOKEN) throw new RouteError("not-configured", "Geen Mapbox-token");
  const path = `${from.longitude},${from.latitude};${to.longitude},${to.latitude}`;
  const url =
    `https://api.mapbox.com/directions/v5/mapbox/${profile}/${path}` +
    `?geometries=geojson&overview=full&steps=true&language=nl` +
    // Spoken Dutch instructions, metric; keep going straight at waypoints instead of U-turns.
    `&voice_instructions=true&voice_units=metric&continue_straight=true&access_token=${TOKEN}`;

  let response: Response;
  try {
    response = await fetch(url);
  } catch {
    throw new RouteError("offline", "Geen verbinding");
  }
  if (!response.ok) {
    throw new RouteError(
      response.status === 422 ? "no-route" : "server",
      `Status ${response.status}`,
    );
  }
  const data = (await response.json()) as ApiResponse;
  const route = data.routes?.[0];
  if (data.code !== "Ok" || !route) throw new RouteError("no-route", data.code);

  return {
    profile,
    coordinates: route.geometry.coordinates.map(toCoords),
    distance: route.distance,
    duration: route.duration,
    steps: route.legs.flatMap((leg) =>
      leg.steps.map((s) => ({
        instruction: s.maneuver.instruction,
        distance: s.distance,
        duration: s.duration,
        street: s.name,
        voice: (s.voiceInstructions ?? []).map((v) => ({
          before: v.distanceAlongGeometry,
          text: v.announcement,
        })),
        maneuver: {
          type: s.maneuver.type,
          modifier: s.maneuver.modifier,
          location: toCoords(s.maneuver.location),
        },
      })),
    ),
  };
}
