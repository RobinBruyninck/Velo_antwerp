import { Stack } from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import { StatusBar } from "expo-status-bar";
import { useEffect } from "react";
import { GestureHandlerRootView } from "react-native-gesture-handler";

import { colors } from "@/constants/theme";
import { AuthProvider, useAuth } from "@/providers/auth-provider";
import { LocationProvider } from "@/providers/location-provider";
import { PassProvider } from "@/providers/pass-provider";
import { RideProvider } from "@/providers/ride-provider";
import { NavigationProvider } from "@/providers/navigation-provider";
import { OnboardingProvider, useOnboarding } from "@/providers/onboarding-provider";
import { SelectionProvider } from "@/providers/selection-provider";
import { StationsProvider } from "@/providers/stations-provider";
import { UserDataProvider } from "@/providers/user-data-provider";

SplashScreen.preventAutoHideAsync();

function RootStack() {
  const { session, guest, loading } = useAuth();
  const onboarding = useOnboarding();
  const ready = !loading && onboarding.ready;

  useEffect(() => {
    if (ready) SplashScreen.hideAsync();
  }, [ready]);

  if (!ready) return null;

  const signedIn = Boolean(session) || guest;
  // First open: three intro screens, then login, then the app.
  const intro = !onboarding.done;

  return (
    <Stack
      screenOptions={{
        headerShown: false,
        contentStyle: { backgroundColor: colors.white },
      }}
    >
      <Stack.Protected guard={intro}>
        <Stack.Screen name="onboarding" />
      </Stack.Protected>
      <Stack.Protected guard={!intro && signedIn}>
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="credits" />
        <Stack.Screen name="passes" />
      </Stack.Protected>
      <Stack.Protected guard={!intro && !signedIn}>
        <Stack.Screen name="login" />
      </Stack.Protected>
    </Stack>
  );
}

export default function RootLayout() {
  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <OnboardingProvider>
        <AuthProvider>
          <StationsProvider>
            <LocationProvider>
              <UserDataProvider>
                <PassProvider>
                  <RideProvider>
                    <SelectionProvider>
                      <NavigationProvider>
                        <StatusBar style="dark" />
                        <RootStack />
                      </NavigationProvider>
                    </SelectionProvider>
                  </RideProvider>
                </PassProvider>
              </UserDataProvider>
            </LocationProvider>
          </StationsProvider>
        </AuthProvider>
      </OnboardingProvider>
    </GestureHandlerRootView>
  );
}
