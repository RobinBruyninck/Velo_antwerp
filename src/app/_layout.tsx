import { Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";

import { StationsProvider } from "@/providers/stations-provider";

export default function RootLayout() {
  return (
    <StationsProvider>
      <StatusBar style="light" />
      <Stack screenOptions={{ headerShown: false }} />
    </StationsProvider>
  );
}
