import type { Session } from "@supabase/supabase-js";
import { makeRedirectUri } from "expo-auth-session";
import * as WebBrowser from "expo-web-browser";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";

import { isSupabaseConfigured, supabase } from "@/lib/supabase";

WebBrowser.maybeCompleteAuthSession();

type Result = { error: string | null; info?: string };

type AuthState = {
  session: Session | null;
  /** True until the stored session has been read. */
  loading: boolean;
  configured: boolean;
  /** Only when Supabase is not set up yet, to look at the app in development. */
  guest: boolean;
  continueAsGuest: () => void;
  signIn: (email: string, password: string) => Promise<Result>;
  signUp: (email: string, password: string) => Promise<Result>;
  signInWithGoogle: () => Promise<Result>;
  signOut: () => Promise<void>;
};

const AuthContext = createContext<AuthState | null>(null);

const NOT_CONFIGURED: Result = { error: "Supabase is nog niet ingesteld in .env.local." };

/** Reads params from both the query (?code=…) and the hash (#access_token=…). */
function getUrlParams(url: string): Record<string, string> {
  const params: Record<string, string> = {};
  const parts = url.split(/[?#]/).slice(1);
  for (const part of parts) {
    for (const pair of part.split("&")) {
      const [k, v = ""] = pair.split("=");
      if (k) params[decodeURIComponent(k)] = decodeURIComponent(v.replace(/\+/g, " "));
    }
  }
  return params;
}

function translate(message: string): string {
  const m = message.toLowerCase();
  if (m.includes("invalid login")) return "Fout e-mailadres of wachtwoord.";
  if (m.includes("already registered")) return "Account bestaat al. Log in.";
  if (m.includes("password should be")) return "Wachtwoord is te kort. Minstens 6 tekens.";
  if (m.includes("email not confirmed")) return "Bevestig eerst je e-mailadres via de mail.";
  if (m.includes("unable to validate email") || m.includes("invalid format"))
    return "Dit e-mailadres klopt niet.";
  if (m.includes("network")) return "Geen verbinding. Probeer opnieuw.";
  return message;
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(isSupabaseConfigured);
  const [guest, setGuest] = useState(false);

  useEffect(() => {
    if (!supabase) return;
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session);
      setLoading(false);
    });
    const { data } = supabase.auth.onAuthStateChange((_event, next) => setSession(next));
    return () => data.subscription.unsubscribe();
  }, []);

  const signIn = useCallback(async (email: string, password: string): Promise<Result> => {
    if (!supabase) return NOT_CONFIGURED;
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    return { error: error ? translate(error.message) : null };
  }, []);

  const signUp = useCallback(async (email: string, password: string): Promise<Result> => {
    if (!supabase) return NOT_CONFIGURED;
    const { data, error } = await supabase.auth.signUp({ email, password });
    if (error) return { error: translate(error.message) };
    if (!data.session) {
      return { error: null, info: "Check je mail en bevestig je account. Log daarna in." };
    }
    return { error: null };
  }, []);

  const signInWithGoogle = useCallback(async (): Promise<Result> => {
    if (!supabase) return NOT_CONFIGURED;
    // exp://… in Expo Go, veloantwerpen://… in a build.
    const redirectTo = makeRedirectUri();
    const { data, error } = await supabase.auth.signInWithOAuth({
      provider: "google",
      options: { redirectTo, skipBrowserRedirect: true },
    });
    if (error || !data.url) return { error: translate(error?.message ?? "Google-login mislukt.") };

    const res = await WebBrowser.openAuthSessionAsync(data.url, redirectTo);
    if (res.type !== "success") return { error: null };

    const params = getUrlParams(res.url);
    if (params.error) {
      return { error: params.error_description ?? "Google-login mislukt." };
    }
    if (params.code) {
      const { error: exchangeError } = await supabase.auth.exchangeCodeForSession(params.code);
      return { error: exchangeError ? translate(exchangeError.message) : null };
    }
    if (params.access_token && params.refresh_token) {
      const { error: setError } = await supabase.auth.setSession({
        access_token: params.access_token,
        refresh_token: params.refresh_token,
      });
      return { error: setError ? translate(setError.message) : null };
    }
    return { error: "Google-login mislukt." };
  }, []);

  const signOut = useCallback(async () => {
    setGuest(false);
    if (supabase) await supabase.auth.signOut();
  }, []);

  const continueAsGuest = useCallback(() => {
    if (!isSupabaseConfigured) setGuest(true);
  }, []);

  return (
    <AuthContext.Provider
      value={{
        session,
        loading,
        configured: isSupabaseConfigured,
        guest,
        continueAsGuest,
        signIn,
        signUp,
        signInWithGoogle,
        signOut,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthState {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside AuthProvider");
  return ctx;
}
