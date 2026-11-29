import { Pressable, StyleSheet, Text, View } from "react-native";

import { colors, radius, TOUCH, type } from "@/constants/theme";
import type { FetchErrorKind } from "@/lib/citybikes";
import { formatTime } from "@/lib/geo";
import { useStations } from "@/providers/stations-provider";

const ERROR_TEXT: Record<FetchErrorKind, string> = {
  offline: "Geen verbinding.",
  "rate-limit": "Even rustig. Probeer over een minuut opnieuw.",
  server: "Velo-data is even niet bereikbaar.",
};

/** Fetch error, while the last known data stays in view. */
export function StatusBanner() {
  const { error, lastFetched, refresh } = useStations();
  if (!error) return null;
  return (
    <View style={styles.wrap} accessibilityRole="alert">
      <Text style={styles.text}>
        {ERROR_TEXT[error]}
        {lastFetched ? ` Stand van ${formatTime(lastFetched)}.` : ""}
      </Text>
      <Pressable onPress={refresh} style={styles.retry} accessibilityRole="button">
        <Text style={styles.retryText}>Opnieuw</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingLeft: 14,
    paddingRight: 6,
    paddingVertical: 6,
    backgroundColor: colors.black,
    borderRadius: radius.m,
  },
  text: { ...type.body, flex: 1, color: colors.white },
  retry: { minHeight: TOUCH, paddingHorizontal: 12, justifyContent: "center" },
  retryText: { ...type.bodyStrong, color: colors.white, textDecorationLine: "underline" },
});
