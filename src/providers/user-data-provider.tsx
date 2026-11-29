import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";

import { supabase } from "@/lib/supabase";
import { useAuth } from "@/providers/auth-provider";
import { useMode, type Mode } from "@/providers/mode-provider";

export type CheckinKind = "pickup" | "dropoff";

export type Checkin = {
  id: number;
  station_id: string;
  kind: CheckinKind;
  created_at: string;
};

export type Profile = {
  display_name: string | null;
  default_mode: Mode;
};

type UserDataState = {
  /** False for guests: nothing is saved. */
  canSave: boolean;
  favourites: Set<string>;
  isFavourite: (stationId: string) => boolean;
  toggleFavourite: (stationId: string) => Promise<string | null>;
  checkins: Checkin[];
  addCheckin: (stationId: string, kind: CheckinKind) => Promise<string | null>;
  profile: Profile | null;
  updateProfile: (patch: Partial<Profile>) => Promise<string | null>;
};

const UserDataContext = createContext<UserDataState | null>(null);

const SAVE_ERROR = "Niet opgeslagen. Check je verbinding en probeer opnieuw.";

export function UserDataProvider({ children }: { children: ReactNode }) {
  const { session } = useAuth();
  const { setMode } = useMode();
  const userId = session?.user.id ?? null;

  const [favourites, setFavourites] = useState<Set<string>>(new Set());
  const [checkins, setCheckins] = useState<Checkin[]>([]);
  const [profile, setProfile] = useState<Profile | null>(null);

  // Load (or clear) the user's own rows whenever the signed-in user changes.
  useEffect(() => {
    if (!supabase || !userId) {
      Promise.resolve().then(() => {
        setFavourites(new Set());
        setCheckins([]);
        setProfile(null);
      });
      return;
    }
    const db = supabase;
    let cancelled = false;

    Promise.all([
      db.from("favourites").select("station_id"),
      db
        .from("checkins")
        .select("id, station_id, kind, created_at")
        .order("created_at", { ascending: false }),
      db.from("profiles").select("display_name, default_mode").eq("id", userId).maybeSingle(),
    ]).then(([fav, chk, prof]) => {
      if (cancelled) return;
      setFavourites(new Set((fav.data ?? []).map((r) => r.station_id as string)));
      setCheckins((chk.data ?? []) as Checkin[]);
      const p = (prof.data as Profile | null) ?? null;
      setProfile(p);
      if (p?.default_mode) setMode(p.default_mode);
    });

    return () => {
      cancelled = true;
    };
  }, [userId, setMode]);

  const isFavourite = useCallback((id: string) => favourites.has(id), [favourites]);

  const toggleFavourite = useCallback(
    async (stationId: string) => {
      if (!supabase || !userId) return "Log in om favorieten te bewaren.";
      const wasFavourite = favourites.has(stationId);
      // Optimistic: update the star right away, undo if saving fails.
      const flip = (add: boolean) =>
        setFavourites((prev) => {
          const next = new Set(prev);
          if (add) next.add(stationId);
          else next.delete(stationId);
          return next;
        });
      flip(!wasFavourite);
      const { error } = wasFavourite
        ? await supabase.from("favourites").delete().eq("station_id", stationId)
        : await supabase.from("favourites").insert({ station_id: stationId });
      if (error) {
        flip(wasFavourite);
        return SAVE_ERROR;
      }
      return null;
    },
    [favourites, userId],
  );

  const addCheckin = useCallback(
    async (stationId: string, kind: CheckinKind) => {
      if (!supabase || !userId) return "Log in om je ritten bij te houden.";
      const { data, error } = await supabase
        .from("checkins")
        .insert({ station_id: stationId, kind })
        .select("id, station_id, kind, created_at")
        .single();
      if (error || !data) return SAVE_ERROR;
      setCheckins((prev) => [data as Checkin, ...prev]);
      return null;
    },
    [userId],
  );

  const updateProfile = useCallback(
    async (patch: Partial<Profile>) => {
      if (!supabase || !userId) return "Log in om je instellingen te bewaren.";
      const { error } = await supabase.from("profiles").update(patch).eq("id", userId);
      if (error) return SAVE_ERROR;
      setProfile((prev) => ({ display_name: null, default_mode: "bike", ...prev, ...patch }));
      return null;
    },
    [userId],
  );

  const value = useMemo(
    () => ({
      canSave: Boolean(supabase && userId),
      favourites,
      isFavourite,
      toggleFavourite,
      checkins,
      addCheckin,
      profile,
      updateProfile,
    }),
    [userId, favourites, isFavourite, toggleFavourite, checkins, addCheckin, profile, updateProfile],
  );

  return <UserDataContext.Provider value={value}>{children}</UserDataContext.Provider>;
}

export function useUserData(): UserDataState {
  const ctx = useContext(UserDataContext);
  if (!ctx) throw new Error("useUserData must be used inside UserDataProvider");
  return ctx;
}
