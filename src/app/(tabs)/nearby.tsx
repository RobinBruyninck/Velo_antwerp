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
import { PhotoBand } from "@/components/photo-band";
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
    <View>
      <View style={styles.pad}>
        <ScreenTitle
          kicker={isReal ? "Bij jou in de buurt" : "Vanaf Groenplaats"}
          right={lastFetched ? formatTime(lastFetched) : undefined}
          title="Dichtbij"
          highlight={mode === "bike" ? "Fiets" : "Plaats"}
        />
      </View>
      <View style={styles.band}>
        <PhotoBand photo="keyserlei" height={170} seed={2} focusY={70} />
      </View>
      <View style={[styles.pad, styles.controls]}>
        <ModeToggle />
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
        {denied ? (
          <Pressable onPress={request} style={styles.hint} accessibilityRole="button">
            <Text style={styles.hintText}>Locatie staat uit. Tik om aan te zetten.</Text>
          </Pressable>
        ) : null}
        <StatusBanner />
      </View>
    </View>
  );

  return (
    <SafeAreaView style={styles.container} edges={["top"]}>
      <FlatList
        data={list}
        keyExtractor={(s) => s.id}
        ListHeaderComponent={header}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        renderItem={({ item, index }) => (
          <View style={styles.pad}>
            <StationRow station={item} index={index} mode={mode} distance={item.distance} />
          </View>
        )}
        contentContainerStyle={styles.content}
        ListEmptyComponent={
          loading ? (
            <View style={[styles.pad, styles.empty]}>
              <ActivityIndicator color={colors.black} />
              <Text style={styles.emptyText}>Stations laden</Text>
            </View>
          ) : query ? (
            <View style={[styles.pad, styles.empty]}>
              <Text style={styles.emptyText}>{`Niets gevonden voor '${query}'.`}</Text>
              <Pressable onPress={() => setQuery("")} style={styles.hint}>
                <Text style={styles.hintText}>Zoekterm wissen</Text>
              </Pressable>
            </View>
          ) : undefined
        }
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.neon },
  content: { paddingBottom: 48 },
  pad: { paddingHorizontal: 20 },
  band: { marginTop: 16, marginBottom: 8 },
  controls: { gap: 12, paddingBottom: 16 },
  search: {
    minHeight: TOUCH + 4,
    borderWidth: 2,
    borderColor: colors.black,
    paddingHorizontal: 14,
    color: colors.black,
    fontFamily: fonts.medium,
    fontSize: 16,
  },
  hint: { minHeight: TOUCH, justifyContent: "center", alignSelf: "flex-start" },
  hintText: {
    color: colors.black,
    fontFamily: fonts.bold,
    fontSize: 16,
    textDecorationLine: "underline",
  },
  empty: { paddingVertical: 40, gap: 12, alignItems: "flex-start" },
  emptyText: { color: colors.black, fontFamily: fonts.medium, fontSize: 16 },
});
