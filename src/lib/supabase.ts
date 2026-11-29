import AsyncStorage from "@react-native-async-storage/async-storage";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { AppState, Platform } from "react-native";

const url = process.env.EXPO_PUBLIC_SUPABASE_URL;
/** Publishable key only. The secret key never goes in the app. */
const key = process.env.EXPO_PUBLIC_SUPABASE_KEY;

export const isSupabaseConfigured = Boolean(url && key);

/** Web pages are pre-rendered on a server without `window`: no session storage there. */
const canStore = Platform.OS !== "web" || typeof window !== "undefined";

export const supabase: SupabaseClient | null = isSupabaseConfigured
  ? createClient(url!, key!, {
      auth: {
        storage: canStore ? AsyncStorage : undefined,
        autoRefreshToken: canStore,
        persistSession: canStore,
        detectSessionInUrl: false,
        flowType: "pkce",
      },
    })
  : null;

// Only refresh the session token while the app is in the foreground.
if (supabase && Platform.OS !== "web") {
  AppState.addEventListener("change", (state) => {
    if (state === "active") supabase.auth.startAutoRefresh();
    else supabase.auth.stopAutoRefresh();
  });
}
