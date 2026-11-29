import { FlatList, Pressable, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import type { FetchErrorKind } from "@/lib/citybikes";
import { useStations } from "@/providers/stations-provider";

const NEON = "#D4FF1E";
const BLACK = "#000000";
const WHITE = "#FFFFFF";

const ERROR_TEXT: Record<FetchErrorKind, string> = {
  offline: "Geen verbinding.",
  "rate-limit": "Even rustig, probeer over een minuut opnieuw.",
  server: "Velo-data is even niet bereikbaar.",
};

function formatTime(date: Date | null) {
  if (!date) return "";
  return date.toLocaleTimeString("nl-BE", { hour: "2-digit", minute: "2-digit" });
}

export default function Index() {
  const { stations, loading, error, lastFetched, refresh } = useStations();

  return (
    <SafeAreaView style={styles.container} edges={["top"]}>
      <View style={styles.header}>
        <Text style={styles.kicker}>VELO</Text>
        <View style={styles.block}>
          <Text style={styles.title}>Antwerpen</Text>
        </View>
        <Text style={styles.body}>
          {loading && stations.length === 0
            ? "Stations laden"
            : `${stations.length} stations · ${formatTime(lastFetched)}`}
        </Text>
      </View>

      {error && (
        <View style={styles.error}>
          <Text style={styles.errorText}>
            {ERROR_TEXT[error]}
            {lastFetched ? ` We tonen de stand van ${formatTime(lastFetched)}.` : ""}
          </Text>
          <Pressable style={styles.retry} onPress={refresh}>
            <Text style={styles.retryText}>Opnieuw</Text>
          </Pressable>
        </View>
      )}

      <FlatList
        data={stations}
        keyExtractor={(s) => s.id}
        contentContainerStyle={styles.list}
        renderItem={({ item, index }) => (
          <View style={[styles.row, !item.isOpen && styles.closed]}>
            <Text style={styles.index}>{String(index + 1).padStart(2, "0")}</Text>
            <View style={styles.rowText}>
              <Text style={styles.name} numberOfLines={1}>
                {item.name}
              </Text>
              <Text style={styles.meta} numberOfLines={1}>
                N° {item.number}
                {item.isOpen ? "" : " · Gesloten"}
              </Text>
            </View>
            <Text style={styles.count}>{item.freeBikes}</Text>
            <Text style={styles.countLabel}>/{item.capacity}</Text>
          </View>
        )}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: BLACK },
  header: { paddingHorizontal: 24, paddingTop: 16, paddingBottom: 16 },
  kicker: { color: WHITE, fontSize: 56, fontWeight: "800", letterSpacing: -2 },
  block: { alignSelf: "flex-start", backgroundColor: NEON, paddingHorizontal: 6 },
  title: { color: BLACK, fontSize: 56, fontWeight: "800", letterSpacing: -2 },
  body: { color: WHITE, fontSize: 16, marginTop: 16 },
  error: {
    marginHorizontal: 24,
    marginBottom: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: WHITE,
    gap: 12,
  },
  errorText: { color: WHITE, fontSize: 16 },
  retry: {
    alignSelf: "flex-start",
    minHeight: 44,
    paddingHorizontal: 16,
    justifyContent: "center",
    backgroundColor: NEON,
  },
  retryText: { color: BLACK, fontSize: 16, fontWeight: "700" },
  list: { paddingHorizontal: 24, paddingBottom: 48 },
  row: {
    flexDirection: "row",
    alignItems: "center",
    minHeight: 56,
    borderBottomWidth: 1,
    borderBottomColor: "rgba(255,255,255,0.2)",
    gap: 12,
  },
  closed: { opacity: 0.4 },
  index: { color: NEON, fontSize: 16, fontWeight: "700", width: 32 },
  rowText: { flex: 1 },
  name: { color: WHITE, fontSize: 16, fontWeight: "700" },
  meta: { color: "rgba(255,255,255,0.6)", fontSize: 13 },
  count: { color: NEON, fontSize: 24, fontWeight: "800" },
  countLabel: { color: WHITE, fontSize: 16 },
});
