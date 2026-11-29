import { Link, router, useLocalSearchParams } from "expo-router";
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
          <ActivityIndicator color={colors.neon} />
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

  return (
    <SafeAreaView style={styles.container} edges={["top", "bottom"]}>
      <View style={styles.bar}>
        <Pressable
          onPress={() => router.back()}
          style={styles.back}
          accessibilityRole="button"
          accessibilityLabel="Terug"
        >
          <SymbolView name="chevron.left" tintColor={colors.white} size={22} />
          <Text style={styles.backText}>Terug</Text>
        </Pressable>
        <Pressable
          onPress={toggleStar}
          style={styles.star}
          accessibilityRole="button"
          accessibilityLabel={favourite ? "Verwijder uit favorieten" : "Bewaar als favoriet"}
          accessibilityState={{ selected: favourite }}
        >
          <SymbolView
            name={favourite ? "star.fill" : "star"}
            tintColor={favourite ? colors.neon : colors.white}
            size={26}
          />
        </Pressable>
      </View>

      <ScrollView contentContainerStyle={styles.content}>
        <View>
          <Text style={styles.meta}>
            N° {station.number}
            {isReal ? ` · ${formatDistance(distance(coords, station))}` : ""}
          </Text>
          <Text style={styles.name}>{station.name}</Text>
          {station.address ? <Text style={styles.address}>{station.address}</Text> : null}
        </View>

        <StatusBanner />

        <View style={[styles.gridWrap, !station.isOpen && styles.dim]}>
          <PixelGrid bikes={station.freeBikes} capacity={station.capacity} size={22} columns={9} />
          {label ? (
            <View style={styles.label}>
              <Text style={styles.labelText}>{label}</Text>
            </View>
          ) : null}
        </View>

        <View style={styles.numbers}>
          <View style={styles.number}>
            <Text style={[styles.big, mode === "bike" && styles.bigActive]}>
              {station.freeBikes}
            </Text>
            <Text style={styles.unit}>{station.freeBikes === 1 ? "fiets" : "fietsen"}</Text>
          </View>
          <View style={styles.number}>
            <Text style={[styles.big, mode === "slot" && styles.bigActive]}>
              {station.emptySlots}
            </Text>
            <Text style={styles.unit}>
              {station.emptySlots === 1 ? "vrije plaats" : "vrije plaatsen"}
            </Text>
          </View>
        </View>

        {message ? <Text style={styles.message}>{message}</Text> : null}

        <View style={styles.checkins}>
          <Text style={styles.altKicker}>Je rit bijhouden</Text>
          <Button
            label="Ik nam hier een fiets"
            variant="outline"
            onPress={() => checkin("pickup")}
            loading={busy === "pickup"}
            disabled={busy !== null}
          />
          <Button
            label="Ik zette hier mijn fiets"
            variant="outline"
            onPress={() => checkin("dropoff")}
            loading={busy === "dropoff"}
            disabled={busy !== null}
          />
        </View>

        {alternative ? (
          <Link href={{ pathname: "/station/[id]", params: { id: alternative.id } }} asChild>
            <Pressable style={styles.alt} accessibilityRole="button">
              <Text style={styles.altKicker}>Dichtstbij met {mode === "bike" ? "fietsen" : "plaats"}</Text>
              <Text style={styles.altName}>
                {alternative.name} · {formatDistance(alternative.distance)}
              </Text>
              <Text style={styles.altCount}>
                {countFor(alternative, mode)} {mode === "bike" ? "fietsen" : "plaatsen"}
              </Text>
            </Pressable>
          </Link>
        ) : null}

        <Text style={styles.updated}>
          Laatst bijgewerkt om {formatTime(station.updatedAt)}
        </Text>
      </ScrollView>

      <View style={styles.footer}>
        <ModeToggle />
        <Button label="Route" onPress={() => openRoute(station)} />
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.black },
  center: { alignItems: "center", justifyContent: "center" },
  missing: { gap: 16, alignItems: "center" },
  bar: { paddingHorizontal: 16, flexDirection: "row", justifyContent: "space-between" },
  star: { width: TOUCH, height: TOUCH, alignItems: "center", justifyContent: "center" },
  checkins: { gap: 10 },
  message: {
    color: colors.black,
    backgroundColor: colors.neon,
    padding: 12,
    fontFamily: fonts.bold,
    fontSize: 16,
  },
  back: { minHeight: TOUCH, flexDirection: "row", alignItems: "center", gap: 4, alignSelf: "flex-start" },
  backText: { color: colors.white, fontFamily: fonts.bold, fontSize: 16 },
  content: { paddingHorizontal: 24, paddingBottom: 24, gap: 24 },
  meta: { color: colors.neon, fontFamily: fonts.bold, fontSize: 14, letterSpacing: 0.5 },
  name: {
    color: colors.white,
    fontFamily: fonts.extraBold,
    fontSize: 44,
    lineHeight: 46,
    letterSpacing: -1.5,
    marginTop: 4,
  },
  address: { color: colors.muted, fontFamily: fonts.medium, fontSize: 16, marginTop: 6 },
  gridWrap: { alignSelf: "flex-start" },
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
    color: colors.white,
    backgroundColor: colors.black,
    paddingHorizontal: 8,
    fontFamily: fonts.extraBold,
    fontSize: 48,
    letterSpacing: -1,
  },
  numbers: { flexDirection: "row", gap: 32 },
  number: { gap: 2 },
  big: { color: colors.white, fontFamily: fonts.extraBold, fontSize: 64, lineHeight: 66 },
  bigActive: { color: colors.neon },
  unit: { color: colors.white, fontFamily: fonts.medium, fontSize: 16 },
  alt: { borderWidth: 1.5, borderColor: colors.neon, padding: 16, gap: 4 },
  altKicker: {
    color: colors.neon,
    fontFamily: fonts.bold,
    fontSize: 13,
    textTransform: "uppercase",
    letterSpacing: 1,
  },
  altName: { color: colors.white, fontFamily: fonts.extraBold, fontSize: 20 },
  altCount: { color: colors.white, fontFamily: fonts.medium, fontSize: 16 },
  updated: { color: colors.muted, fontFamily: fonts.regular, fontSize: 14 },
  body: { color: colors.white, fontFamily: fonts.medium, fontSize: 16 },
  footer: { paddingHorizontal: 24, paddingTop: 12, gap: 12, borderTopWidth: 1, borderTopColor: colors.line },
});
