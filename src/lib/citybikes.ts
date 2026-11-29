const NETWORK_URL = "https://api.citybik.es/v2/networks/velo-antwerpen";

type ApiStation = {
  id: string;
  name: string;
  latitude: number;
  longitude: number;
  timestamp: string;
  free_bikes: number;
  empty_slots: number;
  extra?: { uid?: number | string; address?: string; status?: string };
};

type ApiResponse = { network: { stations: ApiStation[] } };

export type Station = {
  id: string;
  /** Name without the number prefix, e.g. "D.E. Van Damme". */
  name: string;
  /** Station number, e.g. "316" or "077". */
  number: string;
  address: string;
  latitude: number;
  longitude: number;
  freeBikes: number;
  emptySlots: number;
  capacity: number;
  isOpen: boolean;
  updatedAt: Date | null;
};

export type FetchErrorKind = "offline" | "rate-limit" | "server";

export class StationsFetchError extends Error {
  kind: FetchErrorKind;

  constructor(kind: FetchErrorKind, message: string) {
    super(message);
    this.kind = kind;
  }
}

/** Splits "316 - D.E. Van Damme" or "077- Blauwtorenplein" into number and name. */
export function splitStationName(raw: string): { number: string; name: string } {
  const match = raw.match(/^\s*(\d+)\s*-\s*(.+)$/);
  if (!match) return { number: "", name: raw.trim() };
  return { number: match[1], name: match[2].trim() };
}

/** The API sends "…+00:00Z": an offset and a Z. Strip the Z before parsing. */
export function parseTimestamp(raw: string | undefined): Date | null {
  if (!raw) return null;
  const date = new Date(raw.replace(/Z$/, ""));
  return Number.isNaN(date.getTime()) ? null : date;
}

function toStation(raw: ApiStation): Station {
  const { number, name } = splitStationName(raw.name);
  const freeBikes = raw.free_bikes ?? 0;
  const emptySlots = raw.empty_slots ?? 0;
  return {
    id: raw.id,
    name,
    number: number || String(raw.extra?.uid ?? ""),
    address: raw.extra?.address ?? "",
    latitude: raw.latitude,
    longitude: raw.longitude,
    freeBikes,
    emptySlots,
    capacity: freeBikes + emptySlots,
    isOpen: (raw.extra?.status ?? "OPN") === "OPN",
    updatedAt: parseTimestamp(raw.timestamp),
  };
}

export async function fetchStations(): Promise<Station[]> {
  let response: Response;
  try {
    response = await fetch(NETWORK_URL);
  } catch {
    throw new StationsFetchError("offline", "Geen verbinding");
  }
  if (response.status === 429) {
    throw new StationsFetchError("rate-limit", "Te veel verzoeken");
  }
  if (!response.ok) {
    throw new StationsFetchError("server", `Status ${response.status}`);
  }
  const data = (await response.json()) as ApiResponse;
  return data.network.stations.map(toStation);
}
