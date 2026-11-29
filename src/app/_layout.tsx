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
import { GestureHandlerRootView } from "react-native-gesture-handler";

import { colors } from "@/constants/theme";
import { AuthProvider, useAuth } from "@/providers/auth-provider";
import { LocationProvider } from "@/providers/location-provider";
import { ModeProvider } from "@/providers/mode-provider";
import { SelectionProvider } from "@/providers/selection-provider";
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
      screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.white } }}
    >
      <Stack.Protected guard={signedIn}>
        <Stack.Screen name="index" />
        <Stack.Screen name="profile" />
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
    <GestureHandlerRootView style={{ flex: 1 }}>
      <AuthProvider>
        <StationsProvider>
          <LocationProvider>
            <ModeProvider>
              <UserDataProvider>
                <SelectionProvider>
                  <StatusBar style="dark" />
                  <RootStack />
                </SelectionProvider>
              </UserDataProvider>
            </ModeProvider>
          </LocationProvider>
        </StationsProvider>
      </AuthProvider>
    </GestureHandlerRootView>
  );
}
