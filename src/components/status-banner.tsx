import { Pressable, StyleSheet, Text, View } from "react-native";

import { colors, fonts, TOUCH } from "@/constants/theme";
import type { FetchErrorKind } from "@/lib/citybikes";
import { formatTime } from "@/lib/geo";
import { useStations } from "@/providers/stations-provider";

const ERROR_TEXT: Record<FetchErrorKind, string> = {
  offline: "Geen verbinding.",
  "rate-limit": "Even rustig, probeer over een minuut opnieuw.",
  server: "Velo-data is even niet bereikbaar.",
};

/** Shows a fetch error and keeps the last known data in view. */
export function StatusBanner() {
  const { error, lastFetched, refresh } = useStations();
  if (!error) return null;
  return (
    <View style={styles.wrap}>
      <Text style={styles.text}>
        {ERROR_TEXT[error]}
        {lastFetched ? ` We tonen de stand van ${formatTime(lastFetched)}.` : ""}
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
    padding: 12,
    borderWidth: 1.5,
    borderColor: colors.white,
    backgroundColor: colors.black,
  },
  text: { flex: 1, color: colors.white, fontFamily: fonts.medium, fontSize: 16 },
  retry: {
    minHeight: TOUCH,
    paddingHorizontal: 12,
    justifyContent: "center",
    backgroundColor: colors.neon,
  },
  retryText: { color: colors.black, fontFamily: fonts.bold, fontSize: 16 },
});
