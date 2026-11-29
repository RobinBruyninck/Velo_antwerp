import { useMemo, useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { ModeToggle } from "@/components/mode-toggle";
import { ScreenTitle } from "@/components/screen-title";
import { StationRow } from "@/components/station-row";
import { StatusBanner } from "@/components/status-banner";
import { colors, fonts, TOUCH } from "@/constants/theme";
import { formatTime } from "@/lib/geo";
import { matchesQuery, sortByDistance } from "@/lib/stations";
import { useUserLocation } from "@/providers/location-provider";
import { useMode } from "@/providers/mode-provider";
import { useStations } from "@/providers/stations-provider";

export default function NearbyScreen() {
  const { stations, loading, lastFetched } = useStations();
  const { coords, isReal, denied, request } = useUserLocation();
  const { mode } = useMode();
  const [query, setQuery] = useState("");

  const list = useMemo(
    () => sortByDistance(stations, coords).filter((s) => matchesQuery(s, query)),
    [stations, coords, query],
  );

  const header = (
    <View style={styles.header}>
      <ScreenTitle
        kicker={isReal ? "Bij jou in de buurt" : "Vanaf Groenplaats"}
        title="Velo"
        highlight="Dichtbij"
      />
      <Text style={styles.sub}>
        {lastFetched ? `${stations.length} stations · stand van ${formatTime(lastFetched)}` : " "}
      </Text>
      {denied ? (
        <Pressable onPress={request} style={styles.locationHint} accessibilityRole="button">
          <Text style={styles.locationText}>Locatie staat uit. Tik om aan te zetten.</Text>
        </Pressable>
      ) : null}
      <TextInput
        value={query}
        onChangeText={setQuery}
        placeholder="Zoek op naam, straat of nummer"
        placeholderTextColor={colors.muted}
        style={styles.search}
        autoCorrect={false}
        clearButtonMode="while-editing"
        returnKeyType="search"
      />
      <StatusBanner />
    </View>
  );

  return (
    <SafeAreaView style={styles.container} edges={["top"]}>
      <FlatList
        data={list}
        keyExtractor={(s) => s.id}
        ListHeaderComponent={header}
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        renderItem={({ item, index }) => (
          <StationRow station={item} index={index} mode={mode} distance={item.distance} />
        )}
        ListEmptyComponent={
          loading ? (
            <View style={styles.empty}>
              <ActivityIndicator color={colors.neon} />
              <Text style={styles.emptyText}>Stations laden</Text>
            </View>
          ) : query ? (
            <View style={styles.empty}>
              <Text style={styles.emptyText}>{`Niets gevonden voor '${query}'.`}</Text>
              <Pressable onPress={() => setQuery("")} style={styles.clear}>
                <Text style={styles.clearText}>Zoekterm wissen</Text>
              </Pressable>
            </View>
          ) : undefined
        }
      />
      <View style={styles.toggle}>
        <ModeToggle />
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.black },
  content: { paddingHorizontal: 24, paddingBottom: 96 },
  header: { paddingTop: 16, gap: 16, marginBottom: 8 },
  sub: { color: colors.muted, fontFamily: fonts.medium, fontSize: 14, marginTop: -8 },
  locationHint: { minHeight: TOUCH, justifyContent: "center" },
  locationText: { color: colors.neon, fontFamily: fonts.bold, fontSize: 16 },
  search: {
    minHeight: TOUCH + 4,
    borderWidth: 1.5,
    borderColor: colors.white,
    paddingHorizontal: 14,
    color: colors.white,
    fontFamily: fonts.medium,
    fontSize: 16,
  },
  empty: { paddingVertical: 48, alignItems: "flex-start", gap: 12 },
  emptyText: { color: colors.white, fontFamily: fonts.medium, fontSize: 16 },
  clear: { minHeight: TOUCH, justifyContent: "center" },
  clearText: { color: colors.neon, fontFamily: fonts.bold, fontSize: 16 },
  toggle: { position: "absolute", left: 24, right: 24, bottom: 16 },
});
