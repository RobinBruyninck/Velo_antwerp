import { Link } from "expo-router";
import { SymbolView } from "expo-symbols";
import { useEffect, useMemo, useRef, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import MapView, { Marker } from "react-native-maps";
import { SafeAreaView } from "react-native-safe-area-context";

import { ModeToggle } from "@/components/mode-toggle";
import { PixelEdge } from "@/components/pixel-edge";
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
/** Below this latitudeDelta markers show their number; above it they are small pixels. */
const NUMBERS_FROM = 0.03;

const LEVEL_FILL: Record<Level, object> = {
  plenty: { backgroundColor: colors.neon },
  few: { backgroundColor: colors.white },
  none: { backgroundColor: colors.black, borderWidth: 2, borderColor: colors.white },
};
const LEVEL_TEXT: Record<Level, object> = {
  plenty: { color: colors.black },
  few: { color: colors.black },
  none: { color: colors.white },
};

function StationMarker({
  station,
  mode,
  selected,
  detailed,
  onPress,
}: {
  station: Station;
  mode: Mode;
  selected: boolean;
  detailed: boolean;
  onPress: () => void;
}) {
  const count = countFor(station, mode);
  const level = levelFor(station, mode);
  const big = detailed || selected;
  return (
    <Marker
      // Re-mount when the look changes, so tracksViewChanges can stay off (faster).
      key={`${station.id}-${mode}-${count}-${selected}-${big}`}
      coordinate={station}
      onPress={onPress}
      tracksViewChanges={false}
      anchor={{ x: 0.5, y: 0.5 }}
      zIndex={selected ? 3 : level === "none" ? 1 : 2}
      accessibilityLabel={`${station.name}, ${count} ${unitFor(count, mode)}`}
    >
      {big ? (
        <View style={[styles.marker, LEVEL_FILL[level], selected && styles.markerSelected]}>
          <Text style={[styles.markerText, LEVEL_TEXT[level]]}>
            {station.isOpen ? count : "×"}
          </Text>
        </View>
      ) : (
        <View style={[styles.pixel, LEVEL_FILL[level], level === "none" && styles.pixelNone]} />
      )}
    </Marker>
  );
}

/** Own position: white dot in a neon ring (no system blue). */
function UserMarker({ coords }: { coords: Coords }) {
  return (
    <Marker coordinate={coords} anchor={{ x: 0.5, y: 0.5 }} zIndex={4} tracksViewChanges={false}>
      <View style={styles.userRing}>
        <View style={styles.userDot} />
      </View>
    </Marker>
  );
}

function Legend() {
  const items: { level: Level; label: string }[] = [
    { level: "plenty", label: "3+" },
    { level: "few", label: "1–2" },
    { level: "none", label: "0" },
  ];
  return (
    <View style={styles.legend}>
      {items.map((i) => (
        <View key={i.level} style={styles.legendItem}>
          <View style={[styles.legendSwatch, LEVEL_FILL[i.level]]} />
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
  const [detailed, setDetailed] = useState(false);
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
      // Shift the centre down a little so the station sits above the card.
      {
        latitude: station.latitude - STREET_ZOOM.latitudeDelta * 0.2,
        longitude: station.longitude,
        ...STREET_ZOOM,
      },
      300,
    );
  }

  return (
    <View style={styles.container}>
      <MapView
        ref={mapRef}
        style={StyleSheet.absoluteFill}
        initialRegion={{ ...CITY_CENTRE, ...CITY_ZOOM }}
        userInterfaceStyle="dark"
        mapType="mutedStandard"
        showsPointsOfInterests={false}
        showsBuildings={false}
        showsCompass={false}
        showsScale={false}
        toolbarEnabled={false}
        onRegionChangeComplete={(r) => setDetailed(r.latitudeDelta < NUMBERS_FROM)}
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
            detailed={detailed}
            selected={s.id === selectedId}
            onPress={() => select(s)}
          />
        ))}
        {isReal ? <UserMarker coords={coords} /> : null}
      </MapView>

      {/* Neon header that breaks into pixel blocks over the map. */}
      <View style={styles.top} pointerEvents="box-none">
        <SafeAreaView edges={["top"]} style={styles.header}>
          <View style={styles.headRow}>
            <View>
              <Text style={styles.brand}>Velo</Text>
              <Text style={styles.brandSub}>Antwerpen</Text>
            </View>
            <View style={styles.countBox}>
              <Text style={styles.count}>{stations.length ? available : "–"}</Text>
              <Text style={styles.countText}>
                {mode === "bike" ? "stations\nmet fiets" : "stations\nmet plaats"}
              </Text>
            </View>
          </View>
          <ModeToggle />
          <View style={styles.metaRow}>
            <Legend />
            <Text style={styles.updated}>
              {lastFetched ? formatTime(lastFetched) : "laden"}
            </Text>
          </View>
          <StatusBanner />
          {denied ? (
            <Pressable onPress={request} style={styles.hint} accessibilityRole="button">
              <Text style={styles.hintText}>Locatie staat uit. Tik om aan te zetten.</Text>
            </Pressable>
          ) : null}
        </SafeAreaView>
        <View style={styles.edge} pointerEvents="none">
          <PixelEdge color={colors.neon} side="top" cell={18} rows={3} seed={3} />
        </View>
      </View>

      <View style={styles.bottom} pointerEvents="box-none">
        <Pressable
          onPress={locateMe}
          style={styles.locate}
          accessibilityRole="button"
          accessibilityLabel="Mijn locatie"
        >
          <SymbolView name="location.fill" tintColor={colors.neon} size={22} />
        </Pressable>

        {selected ? (
          <View style={styles.card}>
            <View style={styles.cardHead}>
              <Text style={styles.cardMeta}>
                N° {selected.number}
                {isReal ? ` · ${formatDistance(distance(coords, selected))}` : ""}
                {selected.isOpen ? "" : " · Gesloten"}
              </Text>
              <Pressable
                onPress={() => setSelectedId(null)}
                style={styles.close}
                accessibilityRole="button"
                accessibilityLabel="Sluiten"
              >
                <SymbolView name="xmark" tintColor={colors.black} size={18} />
              </Pressable>
            </View>
            <Text style={styles.cardName} numberOfLines={2}>
              {selected.name}
            </Text>

            <View style={styles.cardNumbers}>
              <View style={[styles.cardNumber, mode === "bike" && styles.cardNumberActive]}>
                <Text style={[styles.cardBig, mode === "bike" && styles.onBlack]}>
                  {selected.freeBikes}
                </Text>
                <Text style={[styles.cardUnit, mode === "bike" && styles.onBlack]}>
                  {selected.freeBikes === 1 ? "fiets" : "fietsen"}
                </Text>
              </View>
              <View style={[styles.cardNumber, mode === "slot" && styles.cardNumberActive]}>
                <Text style={[styles.cardBig, mode === "slot" && styles.onBlack]}>
                  {selected.emptySlots}
                </Text>
                <Text style={[styles.cardUnit, mode === "slot" && styles.onBlack]}>
                  {selected.emptySlots === 1 ? "plaats" : "plaatsen"}
                </Text>
              </View>
              <View style={styles.cardGrid}>
                <PixelGrid
                  bikes={selected.freeBikes}
                  capacity={selected.capacity}
                  size={9}
                  columns={9}
                />
              </View>
            </View>

            <Link href={{ pathname: "/station/[id]", params: { id: selected.id } }} asChild>
              <Pressable style={styles.cardButton} accessibilityRole="button">
                <Text style={styles.cardButtonText}>
                  {countFor(selected, mode) === 0 ? "Bekijk alternatief" : "Bekijk station"}
                </Text>
                <SymbolView name="arrow.right" tintColor={colors.neon} size={18} />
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

  top: { position: "absolute", top: 0, left: 0, right: 0 },
  header: { backgroundColor: colors.neon, paddingHorizontal: 16, paddingBottom: 12, gap: 10 },
  edge: { height: 54 },
  headRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-end",
    paddingTop: 4,
  },
  brand: {
    color: colors.black,
    fontFamily: fonts.extraBold,
    fontSize: 34,
    lineHeight: 34,
    letterSpacing: -1.2,
  },
  brandSub: { color: colors.black, fontFamily: fonts.bold, fontSize: 13, letterSpacing: 0.5 },
  countBox: { flexDirection: "row", alignItems: "center", gap: 6 },
  count: { color: colors.black, fontFamily: fonts.extraBold, fontSize: 34, lineHeight: 36 },
  countText: { color: colors.black, fontFamily: fonts.bold, fontSize: 12, lineHeight: 14 },
  metaRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  legend: { flexDirection: "row", alignItems: "center", gap: 12 },
  legendItem: { flexDirection: "row", alignItems: "center", gap: 5 },
  legendSwatch: { width: 14, height: 14, borderWidth: 2, borderColor: colors.black },
  legendText: { color: colors.black, fontFamily: fonts.bold, fontSize: 13 },
  updated: { color: colors.black, fontFamily: fonts.medium, fontSize: 13 },
  hint: { minHeight: TOUCH, justifyContent: "center" },
  hintText: { color: colors.black, fontFamily: fonts.bold, fontSize: 16, textDecorationLine: "underline" },

  marker: {
    minWidth: 30,
    height: 30,
    paddingHorizontal: 4,
    alignItems: "center",
    justifyContent: "center",
  },
  markerSelected: { transform: [{ scale: 1.4 }], borderWidth: 2, borderColor: colors.black },
  markerText: { fontFamily: fonts.extraBold, fontSize: 15 },
  pixel: { width: 11, height: 11 },
  pixelNone: { borderWidth: 1.5 },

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

  bottom: { position: "absolute", left: 12, right: 12, bottom: 12, gap: 10 },
  locate: {
    alignSelf: "flex-end",
    width: TOUCH + 8,
    height: TOUCH + 8,
    backgroundColor: colors.black,
    borderWidth: 2,
    borderColor: colors.neon,
    alignItems: "center",
    justifyContent: "center",
  },
  card: { backgroundColor: colors.neon, padding: 16, gap: 10 },
  cardHead: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  cardMeta: { color: colors.black, fontFamily: fonts.bold, fontSize: 13, letterSpacing: 0.3 },
  close: {
    width: TOUCH,
    height: TOUCH,
    alignItems: "center",
    justifyContent: "center",
    marginVertical: -10,
    marginRight: -10,
  },
  cardName: {
    color: colors.black,
    fontFamily: fonts.extraBold,
    fontSize: 32,
    lineHeight: 33,
    letterSpacing: -1.2,
  },
  cardNumbers: { flexDirection: "row", gap: 8, alignItems: "stretch" },
  cardNumber: {
    minWidth: 76,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderWidth: 2,
    borderColor: colors.black,
  },
  cardNumberActive: { backgroundColor: colors.black },
  cardBig: { color: colors.black, fontFamily: fonts.extraBold, fontSize: 32, lineHeight: 34 },
  cardUnit: { color: colors.black, fontFamily: fonts.medium, fontSize: 13 },
  onBlack: { color: colors.neon },
  cardGrid: { flex: 1, alignItems: "flex-end", justifyContent: "center" },
  cardButton: {
    minHeight: TOUCH + 8,
    backgroundColor: colors.black,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
  },
  cardButtonText: { color: colors.neon, fontFamily: fonts.bold, fontSize: 17 },
});
