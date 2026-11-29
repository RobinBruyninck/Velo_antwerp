import { Link } from "expo-router";
import { SymbolView } from "expo-symbols";
import { useEffect, useMemo, useRef, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import MapView, { Marker } from "react-native-maps";
import { SafeAreaView } from "react-native-safe-area-context";

import { ModeToggle } from "@/components/mode-toggle";
import { PixelGrid } from "@/components/pixel-grid";
import { StatusBanner } from "@/components/status-banner";
import { colors, fonts, TOUCH } from "@/constants/theme";
import type { Station } from "@/lib/citybikes";
import { CITY_CENTRE, distance, formatDistance, formatTime, type Coords } from "@/lib/geo";
import { countFor, levelFor, unitFor, type Level } from "@/lib/stations";
import { useUserLocation } from "@/providers/location-provider";
import { useMode, type Mode } from "@/providers/mode-provider";
import { useStations } from "@/providers/stations-provider";

const CITY_ZOOM = { latitudeDelta: 0.06, longitudeDelta: 0.06 };
const STREET_ZOOM = { latitudeDelta: 0.012, longitudeDelta: 0.012 };

const LEVEL_STYLE: Record<Level, { box: object; text: object }> = {
  plenty: { box: { backgroundColor: colors.neon }, text: { color: colors.black } },
  few: { box: { backgroundColor: colors.white }, text: { color: colors.black } },
  none: {
    box: { backgroundColor: colors.black, borderWidth: 1.5, borderColor: colors.white },
    text: { color: colors.white },
  },
};

function StationMarker({
  station,
  mode,
  selected,
  onPress,
}: {
  station: Station;
  mode: Mode;
  selected: boolean;
  onPress: () => void;
}) {
  const count = countFor(station, mode);
  const level = levelFor(station, mode);
  return (
    <Marker
      // Re-mount when the look changes, so tracksViewChanges can stay off (faster).
      key={`${station.id}-${mode}-${count}-${selected}`}
      coordinate={station}
      onPress={onPress}
      tracksViewChanges={false}
      anchor={{ x: 0.5, y: 0.5 }}
      zIndex={selected ? 2 : 1}
      accessibilityLabel={`${station.name}, ${count} ${unitFor(count, mode)}`}
    >
      <View style={[styles.marker, LEVEL_STYLE[level].box, selected && styles.markerSelected]}>
        <Text style={[styles.markerText, LEVEL_STYLE[level].text]}>
          {station.isOpen ? count : "×"}
        </Text>
      </View>
    </Marker>
  );
}

/** Own position: white dot with a neon ring (no system blue). */
function UserMarker({ coords }: { coords: Coords }) {
  return (
    <Marker coordinate={coords} anchor={{ x: 0.5, y: 0.5 }} zIndex={3} tracksViewChanges={false}>
      <View style={styles.userRing}>
        <View style={styles.userDot} />
      </View>
    </Marker>
  );
}

function Legend({ mode }: { mode: Mode }) {
  const items: { level: Level; label: string }[] = [
    { level: "plenty", label: "3+" },
    { level: "few", label: "1–2" },
    { level: "none", label: "0" },
  ];
  return (
    <View style={styles.legend}>
      <Text style={styles.legendTitle}>{mode === "bike" ? "Fietsen" : "Plaatsen"}</Text>
      {items.map((i) => (
        <View key={i.level} style={styles.legendItem}>
          <View style={[styles.legendSwatch, LEVEL_STYLE[i.level].box]} />
          <Text style={styles.legendText}>{i.label}</Text>
        </View>
      ))}
    </View>
  );
}

export default function StationMapScreen() {
  const { stations, lastFetched } = useStations();
  const { mode } = useMode();
  const { coords, isReal, denied, request } = useUserLocation();
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const mapRef = useRef<MapView>(null);
  const centredOnUser = useRef(false);

  const selected = useMemo(
    () => stations.find((s) => s.id === selectedId),
    [stations, selectedId],
  );
  const available = useMemo(
    () => stations.filter((s) => s.isOpen && countFor(s, mode) > 0).length,
    [stations, mode],
  );

  // Fly to the user once, the first time GPS comes in.
  useEffect(() => {
    if (isReal && !centredOnUser.current) {
      centredOnUser.current = true;
      mapRef.current?.animateToRegion({ ...coords, ...STREET_ZOOM }, 600);
    }
  }, [isReal, coords]);

  function locateMe() {
    if (!isReal) {
      request();
      return;
    }
    mapRef.current?.animateToRegion({ ...coords, ...STREET_ZOOM }, 400);
  }

  function select(station: Station) {
    setSelectedId(station.id);
    mapRef.current?.animateToRegion(
      { latitude: station.latitude, longitude: station.longitude, ...STREET_ZOOM },
      300,
    );
  }

  const selectedCount = selected ? countFor(selected, mode) : 0;

  return (
    <View style={styles.container}>
      <MapView
        ref={mapRef}
        style={StyleSheet.absoluteFill}
        initialRegion={{ ...CITY_CENTRE, ...CITY_ZOOM }}
        userInterfaceStyle="dark"
        mapType="mutedStandard"
        showsPointsOfInterests={false}
        showsCompass={false}
        showsScale={false}
        toolbarEnabled={false}
        onPress={(e) => {
          // iOS also fires the map press when a marker is tapped.
          if (e.nativeEvent.action !== "marker-press") setSelectedId(null);
        }}
      >
        {stations.map((s) => (
          <StationMarker
            key={s.id}
            station={s}
            mode={mode}
            selected={s.id === selectedId}
            onPress={() => select(s)}
          />
        ))}
        {isReal ? <UserMarker coords={coords} /> : null}
      </MapView>

      <SafeAreaView style={styles.top} edges={["top"]} pointerEvents="box-none">
        <View style={styles.summary}>
          <Text style={styles.summaryBig}>{stations.length ? available : "–"}</Text>
          <Text style={styles.summaryText}>
            {`stations met ${mode === "bike" ? "een fiets" : "een vrije plaats"}`}
            {lastFetched ? `\nstand van ${formatTime(lastFetched)}` : "\nladen"}
          </Text>
        </View>
        <ModeToggle />
        <Legend mode={mode} />
        <StatusBanner />
        {denied ? (
          <Pressable onPress={request} style={styles.hint} accessibilityRole="button">
            <Text style={styles.hintText}>Locatie staat uit. Tik om aan te zetten.</Text>
          </Pressable>
        ) : null}
      </SafeAreaView>

      <View style={styles.bottom} pointerEvents="box-none">
        <Pressable
          onPress={locateMe}
          style={styles.locate}
          accessibilityRole="button"
          accessibilityLabel="Mijn locatie"
        >
          <SymbolView name="location.fill" tintColor={colors.black} size={22} />
        </Pressable>

        {selected ? (
          <View style={styles.card}>
            <View style={styles.cardHead}>
              <View style={styles.cardText}>
                <Text style={styles.cardMeta}>
                  N° {selected.number}
                  {isReal ? ` · ${formatDistance(distance(coords, selected))}` : ""}
                  {selected.isOpen ? "" : " · Gesloten"}
                </Text>
                <Text style={styles.cardName} numberOfLines={2}>
                  {selected.name}
                </Text>
              </View>
              <Pressable
                onPress={() => setSelectedId(null)}
                style={styles.close}
                accessibilityRole="button"
                accessibilityLabel="Sluiten"
              >
                <SymbolView name="xmark" tintColor={colors.white} size={18} />
              </Pressable>
            </View>

            <View style={styles.cardNumbers}>
              <View>
                <Text style={[styles.cardBig, mode === "bike" && styles.cardBigActive]}>
                  {selected.freeBikes}
                </Text>
                <Text style={styles.cardUnit}>
                  {selected.freeBikes === 1 ? "fiets" : "fietsen"}
                </Text>
              </View>
              <View>
                <Text style={[styles.cardBig, mode === "slot" && styles.cardBigActive]}>
                  {selected.emptySlots}
                </Text>
                <Text style={styles.cardUnit}>
                  {selected.emptySlots === 1 ? "vrije plaats" : "vrije plaatsen"}
                </Text>
              </View>
            </View>

            <PixelGrid
              bikes={selected.freeBikes}
              capacity={selected.capacity}
              size={12}
              columns={18}
            />

            <Link href={{ pathname: "/station/[id]", params: { id: selected.id } }} asChild>
              <Pressable style={styles.cardButton} accessibilityRole="button">
                <Text style={styles.cardButtonText}>
                  {selectedCount === 0 ? "Bekijk alternatief" : "Bekijk station"}
                </Text>
              </Pressable>
            </Link>
          </View>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.black },
  top: { position: "absolute", top: 0, left: 16, right: 16, gap: 8, paddingTop: 8 },
  summary: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    alignSelf: "flex-start",
    backgroundColor: colors.black,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  summaryBig: { color: colors.neon, fontFamily: fonts.extraBold, fontSize: 32, lineHeight: 36 },
  summaryText: { color: colors.white, fontFamily: fonts.medium, fontSize: 13, lineHeight: 16 },
  legend: {
    flexDirection: "row",
    alignItems: "center",
    alignSelf: "flex-start",
    gap: 12,
    backgroundColor: colors.black,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  legendTitle: { color: colors.white, fontFamily: fonts.bold, fontSize: 13 },
  legendItem: { flexDirection: "row", alignItems: "center", gap: 4 },
  legendSwatch: { width: 14, height: 14 },
  legendText: { color: colors.white, fontFamily: fonts.medium, fontSize: 13 },
  hint: {
    minHeight: TOUCH,
    justifyContent: "center",
    alignSelf: "flex-start",
    backgroundColor: colors.black,
    paddingHorizontal: 10,
  },
  hintText: { color: colors.neon, fontFamily: fonts.bold, fontSize: 16 },
  marker: {
    minWidth: 28,
    height: 28,
    paddingHorizontal: 4,
    alignItems: "center",
    justifyContent: "center",
  },
  markerSelected: { transform: [{ scale: 1.35 }], borderWidth: 2, borderColor: colors.black },
  markerText: { fontFamily: fonts.extraBold, fontSize: 14 },
  userRing: {
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: colors.neon,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 2,
    borderColor: colors.black,
  },
  userDot: { width: 12, height: 12, borderRadius: 6, backgroundColor: colors.white },
  bottom: { position: "absolute", left: 16, right: 16, bottom: 16, gap: 12 },
  locate: {
    alignSelf: "flex-end",
    width: TOUCH + 8,
    height: TOUCH + 8,
    backgroundColor: colors.neon,
    alignItems: "center",
    justifyContent: "center",
  },
  card: {
    backgroundColor: colors.black,
    borderWidth: 1.5,
    borderColor: colors.white,
    padding: 16,
    gap: 14,
  },
  cardHead: { flexDirection: "row", gap: 12 },
  cardText: { flex: 1 },
  cardMeta: { color: colors.neon, fontFamily: fonts.bold, fontSize: 13 },
  cardName: {
    color: colors.white,
    fontFamily: fonts.extraBold,
    fontSize: 24,
    letterSpacing: -0.5,
  },
  close: {
    width: TOUCH,
    height: TOUCH,
    alignItems: "center",
    justifyContent: "center",
    marginTop: -8,
    marginRight: -8,
  },
  cardNumbers: { flexDirection: "row", gap: 32 },
  cardBig: { color: colors.white, fontFamily: fonts.extraBold, fontSize: 40, lineHeight: 42 },
  cardBigActive: { color: colors.neon },
  cardUnit: { color: colors.white, fontFamily: fonts.medium, fontSize: 14 },
  cardButton: {
    minHeight: TOUCH + 4,
    backgroundColor: colors.neon,
    alignItems: "center",
    justifyContent: "center",
  },
  cardButtonText: { color: colors.black, fontFamily: fonts.bold, fontSize: 17 },
});
