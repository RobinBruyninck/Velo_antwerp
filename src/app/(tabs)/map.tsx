import { Link } from "expo-router";
import { useMemo, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import MapView, { Marker } from "react-native-maps";
import { SafeAreaView } from "react-native-safe-area-context";

import { ModeToggle } from "@/components/mode-toggle";
import { PixelGrid } from "@/components/pixel-grid";
import { StatusBanner } from "@/components/status-banner";
import { colors, fonts, TOUCH } from "@/constants/theme";
import type { Station } from "@/lib/citybikes";
import { CITY_CENTRE, distance, formatDistance } from "@/lib/geo";
import { countFor, unitFor } from "@/lib/stations";
import { useUserLocation } from "@/providers/location-provider";
import { useMode, type Mode } from "@/providers/mode-provider";
import { useStations } from "@/providers/stations-provider";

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
  const none = count === 0 || !station.isOpen;
  return (
    <Marker
      coordinate={station}
      onPress={onPress}
      tracksViewChanges={false}
      key={`${station.id}-${mode}-${count}-${selected}`}
      anchor={{ x: 0.5, y: 0.5 }}
    >
      <View
        style={[
          styles.marker,
          none ? styles.markerEmpty : styles.markerFull,
          selected && styles.markerSelected,
        ]}
      >
        <Text style={[styles.markerText, !none && !selected && styles.onNeon]}>{count}</Text>
      </View>
    </Marker>
  );
}

export default function MapScreen() {
  const { stations } = useStations();
  const { mode } = useMode();
  const { coords, isReal } = useUserLocation();
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const selected = useMemo(
    () => stations.find((s) => s.id === selectedId),
    [stations, selectedId],
  );

  return (
    <View style={styles.container}>
      <MapView
        style={StyleSheet.absoluteFill}
        initialRegion={{ ...CITY_CENTRE, latitudeDelta: 0.06, longitudeDelta: 0.06 }}
        userInterfaceStyle="dark"
        mapType="mutedStandard"
        showsUserLocation
        showsPointsOfInterests={false}
        showsCompass={false}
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
            onPress={() => setSelectedId(s.id)}
          />
        ))}
      </MapView>

      <SafeAreaView style={styles.top} edges={["top"]} pointerEvents="box-none">
        <ModeToggle />
        <StatusBanner />
      </SafeAreaView>

      {selected ? (
        <View style={styles.card}>
          <View style={styles.cardHead}>
            <View style={styles.cardText}>
              <Text style={styles.cardMeta}>
                N° {selected.number}
                {isReal ? ` · ${formatDistance(distance(coords, selected))}` : ""}
              </Text>
              <Text style={styles.cardName} numberOfLines={2}>
                {selected.name}
              </Text>
            </View>
            <View style={styles.cardCount}>
              <Text style={styles.cardNumber}>{countFor(selected, mode)}</Text>
              <Text style={styles.cardUnit}>{unitFor(countFor(selected, mode), mode)}</Text>
            </View>
          </View>
          <PixelGrid bikes={selected.freeBikes} capacity={selected.capacity} size={12} columns={18} />
          <Link href={{ pathname: "/station/[id]", params: { id: selected.id } }} asChild>
            <Pressable style={styles.cardButton} accessibilityRole="button">
              <Text style={styles.cardButtonText}>Bekijk station</Text>
            </Pressable>
          </Link>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.black },
  top: { position: "absolute", top: 0, left: 16, right: 16, gap: 8, paddingTop: 8 },
  marker: {
    minWidth: 28,
    height: 28,
    paddingHorizontal: 4,
    alignItems: "center",
    justifyContent: "center",
  },
  markerFull: { backgroundColor: colors.neon },
  markerEmpty: { backgroundColor: colors.black, borderWidth: 1.5, borderColor: colors.white },
  markerSelected: { backgroundColor: colors.white, borderWidth: 0, transform: [{ scale: 1.3 }] },
  markerText: { color: colors.white, fontFamily: fonts.extraBold, fontSize: 14 },
  onNeon: { color: colors.black },
  card: {
    position: "absolute",
    left: 16,
    right: 16,
    bottom: 16,
    backgroundColor: colors.black,
    borderWidth: 1.5,
    borderColor: colors.white,
    padding: 16,
    gap: 16,
  },
  cardHead: { flexDirection: "row", gap: 12 },
  cardText: { flex: 1 },
  cardMeta: { color: colors.muted, fontFamily: fonts.bold, fontSize: 13 },
  cardName: {
    color: colors.white,
    fontFamily: fonts.extraBold,
    fontSize: 24,
    letterSpacing: -0.5,
  },
  cardCount: { alignItems: "flex-end" },
  cardNumber: { color: colors.neon, fontFamily: fonts.extraBold, fontSize: 36, lineHeight: 38 },
  cardUnit: { color: colors.white, fontFamily: fonts.medium, fontSize: 13 },
  cardButton: {
    minHeight: TOUCH + 4,
    backgroundColor: colors.neon,
    alignItems: "center",
    justifyContent: "center",
  },
  cardButtonText: { color: colors.black, fontFamily: fonts.bold, fontSize: 17 },
});
