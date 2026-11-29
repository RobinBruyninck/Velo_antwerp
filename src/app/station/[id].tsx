import { Link, router, useLocalSearchParams } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { SymbolView } from "expo-symbols";
import { useMemo, useState } from "react";
import {
  ActivityIndicator,
  Linking,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { Button } from "@/components/button";
import { ModeToggle } from "@/components/mode-toggle";
import { PixelEdge } from "@/components/pixel-edge";
import { PixelGrid } from "@/components/pixel-grid";
import { StatusBanner } from "@/components/status-banner";
import { colors, fonts, TOUCH } from "@/constants/theme";
import type { Station } from "@/lib/citybikes";
import { distance, formatDistance, formatTime } from "@/lib/geo";
import { countFor, emptyLabel, nearestAlternative } from "@/lib/stations";
import { useUserLocation } from "@/providers/location-provider";
import { useMode } from "@/providers/mode-provider";
import { useStations } from "@/providers/stations-provider";
import { useUserData, type CheckinKind } from "@/providers/user-data-provider";

function openRoute(station: Station) {
  const { latitude, longitude } = station;
  const url =
    Platform.OS === "ios"
      ? `maps://?daddr=${latitude},${longitude}&dirflg=w`
      : `https://www.google.com/maps/dir/?api=1&destination=${latitude},${longitude}&travelmode=walking`;
  Linking.openURL(url);
}

export default function StationScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { stations, getStation, loading } = useStations();
  const { coords, isReal } = useUserLocation();
  const { mode } = useMode();
  const station = getStation(id);
  const { isFavourite, toggleFavourite, addCheckin } = useUserData();
  const favourite = isFavourite(id);
  const [message, setMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState<CheckinKind | null>(null);

  async function toggleStar() {
    setMessage(await toggleFavourite(id));
  }

  async function checkin(kind: CheckinKind) {
    setBusy(kind);
    const error = await addCheckin(id, kind);
    setBusy(null);
    setMessage(
      error ?? (kind === "pickup" ? "Opgeslagen: fiets genomen." : "Opgeslagen: fiets teruggezet."),
    );
  }

  const alternative = useMemo(
    () =>
      station && (countFor(station, mode) === 0 || !station.isOpen)
        ? nearestAlternative(station, stations, mode)
        : undefined,
    [station, stations, mode],
  );

  if (!station) {
    return (
      <SafeAreaView style={[styles.container, styles.center]}>
        {loading ? (
          <ActivityIndicator color={colors.black} />
        ) : (
          <View style={styles.missing}>
            <Text style={styles.body}>Dit station bestaat niet meer.</Text>
            <Button label="Terug" onPress={() => router.back()} />
          </View>
        )}
      </SafeAreaView>
    );
  }

  const label = !station.isOpen ? "GESLOTEN" : emptyLabel(station);
  // Wide stations get more columns so the grid stays compact.
  const columns = station.capacity > 24 ? 12 : 8;

  return (
    <View style={styles.container}>
      <StatusBar style="light" />
      <ScrollView contentContainerStyle={styles.scroll} bounces={false}>
        {/* Black hero with the station as a big pixel grid, breaking into neon. */}
        <View style={styles.hero}>
          <SafeAreaView edges={["top"]}>
            <View style={styles.bar}>
              <Pressable
                onPress={() => router.back()}
                style={styles.iconButton}
                accessibilityRole="button"
                accessibilityLabel="Terug"
              >
                <SymbolView name="chevron.left" tintColor={colors.neon} size={22} />
              </Pressable>
              <Text style={styles.heroLabel}>N° {station.number}</Text>
              <Pressable
                onPress={toggleStar}
                style={styles.iconButton}
                accessibilityRole="button"
                accessibilityLabel={favourite ? "Verwijder uit favorieten" : "Bewaar als favoriet"}
                accessibilityState={{ selected: favourite }}
              >
                <SymbolView
                  name={favourite ? "star.fill" : "star"}
                  tintColor={colors.neon}
                  size={26}
                />
              </Pressable>
            </View>
          </SafeAreaView>
          <View style={[styles.heroGrid, !station.isOpen && styles.dim]}>
            <PixelGrid
              bikes={station.freeBikes}
              capacity={station.capacity}
              size={columns === 12 ? 20 : 28}
              columns={columns}
              tone="dark"
            />
            {label ? (
              <View style={styles.label}>
                <Text style={styles.labelText}>{label}</Text>
              </View>
            ) : null}
          </View>
          <View style={styles.heroEdge}>
            <PixelEdge color={colors.neon} side="bottom" cell={24} rows={3} seed={station.capacity} />
          </View>
        </View>

        <View style={styles.content}>
          <View>
            <Text style={styles.kicker}>
              {station.address || "Velo-station"}
              {isReal ? ` · ${formatDistance(distance(coords, station))}` : ""}
            </Text>
            <Text style={styles.name}>{station.name}</Text>
          </View>

          <StatusBanner />

          <View style={styles.numbers}>
            <View style={[styles.number, mode === "bike" && styles.numberActive]}>
              <Text style={[styles.big, mode === "bike" && styles.onBlack]}>
                {station.freeBikes}
              </Text>
              <Text style={[styles.unit, mode === "bike" && styles.onBlack]}>
                {station.freeBikes === 1 ? "fiets" : "fietsen"}
              </Text>
            </View>
            <View style={[styles.number, mode === "slot" && styles.numberActive]}>
              <Text style={[styles.big, mode === "slot" && styles.onBlack]}>
                {station.emptySlots}
              </Text>
              <Text style={[styles.unit, mode === "slot" && styles.onBlack]}>
                {station.emptySlots === 1 ? "vrije plaats" : "vrije plaatsen"}
              </Text>
            </View>
          </View>
          <Text style={styles.updated}>
            Laatst bijgewerkt om {formatTime(station.updatedAt)}
          </Text>

          {alternative ? (
            <Link href={{ pathname: "/station/[id]", params: { id: alternative.id } }} asChild>
              <Pressable style={styles.alt} accessibilityRole="button">
                <Text style={styles.altKicker}>
                  {label ?? "Leeg"}. Dichtstbij met {mode === "bike" ? "fietsen" : "plaats"}
                </Text>
                <Text style={styles.altName}>{alternative.name}</Text>
                <Text style={styles.altCount}>
                  {countFor(alternative, mode)} {mode === "bike" ? "fietsen" : "plaatsen"} ·{" "}
                  {formatDistance(alternative.distance)}
                </Text>
              </Pressable>
            </Link>
          ) : null}

          {message ? <Text style={styles.message}>{message}</Text> : null}

          <View style={styles.section}>
            <Text style={styles.sectionLabel}>01 · Je rit bijhouden</Text>
            <View style={styles.pills}>
              <Button
                label="Fiets genomen"
                variant="outline"
                onPress={() => checkin("pickup")}
                loading={busy === "pickup"}
                disabled={busy !== null}
                style={styles.pill}
              />
              <Button
                label="Fiets gezet"
                variant="outline"
                onPress={() => checkin("dropoff")}
                loading={busy === "dropoff"}
                disabled={busy !== null}
                style={styles.pill}
              />
            </View>
          </View>
        </View>
      </ScrollView>

      <SafeAreaView edges={["bottom"]} style={styles.footer}>
        <ModeToggle />
        <Button label="Route" onPress={() => openRoute(station)} />
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.neon },
  center: { alignItems: "center", justifyContent: "center" },
  missing: { gap: 16, alignItems: "center" },
  scroll: { paddingBottom: 24 },

  hero: { backgroundColor: colors.black, paddingBottom: 72 },
  bar: {
    paddingHorizontal: 8,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  iconButton: { width: TOUCH, height: TOUCH, alignItems: "center", justifyContent: "center" },
  heroLabel: { color: colors.neon, fontFamily: fonts.bold, fontSize: 14, letterSpacing: 1 },
  heroGrid: { alignSelf: "center", marginTop: 16 },
  heroEdge: { position: "absolute", left: 0, right: 0, bottom: 0, height: 72 },
  dim: { opacity: 0.4 },
  label: {
    position: "absolute",
    top: 0,
    bottom: 0,
    left: 0,
    right: 0,
    alignItems: "center",
    justifyContent: "center",
  },
  labelText: {
    color: colors.black,
    backgroundColor: colors.neon,
    paddingHorizontal: 10,
    fontFamily: fonts.extraBold,
    fontSize: 48,
    letterSpacing: -1.5,
  },

  content: { paddingHorizontal: 20, gap: 20 },
  kicker: { color: colors.black, fontFamily: fonts.bold, fontSize: 14 },
  name: {
    color: colors.black,
    fontFamily: fonts.extraBold,
    fontSize: 52,
    lineHeight: 52,
    letterSpacing: -2,
    marginTop: 6,
  },
  numbers: { flexDirection: "row", gap: 10 },
  number: { flex: 1, borderWidth: 2, borderColor: colors.black, padding: 12 },
  numberActive: { backgroundColor: colors.black },
  big: { color: colors.black, fontFamily: fonts.extraBold, fontSize: 56, lineHeight: 58 },
  unit: { color: colors.black, fontFamily: fonts.medium, fontSize: 16 },
  onBlack: { color: colors.neon },
  updated: { color: colors.muted, fontFamily: fonts.medium, fontSize: 14, marginTop: -10 },

  alt: { backgroundColor: colors.black, padding: 16, gap: 4 },
  altKicker: {
    color: colors.neon,
    fontFamily: fonts.bold,
    fontSize: 13,
    textTransform: "uppercase",
    letterSpacing: 0.5,
  },
  altName: { color: colors.white, fontFamily: fonts.extraBold, fontSize: 24, letterSpacing: -0.5 },
  altCount: { color: colors.white, fontFamily: fonts.medium, fontSize: 16 },

  message: {
    color: colors.neon,
    backgroundColor: colors.black,
    padding: 12,
    fontFamily: fonts.bold,
    fontSize: 16,
  },
  section: { gap: 10 },
  sectionLabel: {
    color: colors.black,
    fontFamily: fonts.bold,
    fontSize: 13,
    letterSpacing: 0.5,
    textTransform: "uppercase",
  },
  pills: { flexDirection: "row", gap: 10 },
  pill: { flex: 1, paddingHorizontal: 8 },
  body: { color: colors.black, fontFamily: fonts.medium, fontSize: 16 },
  footer: {
    paddingHorizontal: 20,
    paddingTop: 12,
    gap: 10,
    borderTopWidth: 2,
    borderTopColor: colors.black,
    backgroundColor: colors.neon,
  },
});
