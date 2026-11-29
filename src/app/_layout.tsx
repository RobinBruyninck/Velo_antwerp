import {
  InterTight_400Regular,
  InterTight_500Medium,
  InterTight_700Bold,
  InterTight_800ExtraBold,
  useFonts,
} from "@expo-google-fonts/inter-tight";
import { Stack } from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import { StatusBar } from "expo-status-bar";
import { useEffect } from "react";

import { colors } from "@/constants/theme";
import { AuthProvider, useAuth } from "@/providers/auth-provider";
import { LocationProvider } from "@/providers/location-provider";
import { ModeProvider } from "@/providers/mode-provider";
import { StationsProvider } from "@/providers/stations-provider";
import { UserDataProvider } from "@/providers/user-data-provider";

SplashScreen.preventAutoHideAsync();

function RootStack() {
  const { session, guest, loading } = useAuth();
  const [fontsLoaded] = useFonts({
    InterTight_400Regular,
    InterTight_500Medium,
    InterTight_700Bold,
    InterTight_800ExtraBold,
  });
  const ready = fontsLoaded && !loading;

  useEffect(() => {
    if (ready) SplashScreen.hideAsync();
  }, [ready]);

  if (!ready) return null;

  const signedIn = Boolean(session) || guest;

  return (
    <Stack
      screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.neon } }}
    >
      <Stack.Protected guard={signedIn}>
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="station/[id]" />
        <Stack.Screen name="credits" />
      </Stack.Protected>
      <Stack.Protected guard={!signedIn}>
        <Stack.Screen name="login" />
      </Stack.Protected>
    </Stack>
  );
}

export default function RootLayout() {
  return (
    <AuthProvider>
      <StationsProvider>
        <LocationProvider>
          <ModeProvider>
            <UserDataProvider>
              <StatusBar style="dark" />
              <RootStack />
            </UserDataProvider>
          </ModeProvider>
        </LocationProvider>
      </StationsProvider>
    </AuthProvider>
  );
}
