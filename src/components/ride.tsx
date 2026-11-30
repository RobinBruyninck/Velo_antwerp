import { BottomSheetScrollView } from "@gorhom/bottom-sheet";
import { SymbolView } from "expo-symbols";
import { useEffect, useMemo, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";

import { Button } from "@/components/button";
import { IconButton } from "@/components/icon-button";
import { StationListItem } from "@/components/station-list-item";
import { colors, floating, radius, space, type } from "@/constants/theme";
import type { Station } from "@/lib/citybikes";
import { formatTime } from "@/lib/geo";
import { success, warning } from "@/lib/haptics";
import { sortByDistance } from "@/lib/stations";
import { useUserLocation } from "@/providers/location-provider";
import { formatDuration, useRide, type Ride } from "@/providers/ride-provider";
import { useStations } from "@/providers/stations-provider";

/** Closer than this to a station: offer "Fiets zetten" there in one tap. */
const AT_STATION_METRES = 60;

/** Seconds since the ride started, ticking once a second. */
function useElapsed(ride: Ride | null) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!ride) return;
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [ride]);
  return ride ? Math.max(0, (now - ride.startedAt) / 1000) : 0;
}

/** Floating neon bar over the map while a ride is going on. */
export function RideBar({ top, onPress }: { top: number; onPress: () => void }) {
  const { ride } = useRide();
  const elapsed = useElapsed(ride);
  if (!ride) return null;
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [styles.bar, floating, { top }, pressed && styles.pressed]}
      accessibilityRole="button"
      accessibilityLabel={`Rit bezig, ${formatDuration(elapsed)}. Toon je rit`}
    >
      <SymbolView name="bicycle" tintColor={colors.black} size={20} weight="bold" />
      <Text style={styles.barLabel}>Rit bezig</Text>
      <Text style={styles.barTime}>{formatDuration(elapsed)}</Text>
    </Pressable>
  );
}

/** Small timer line for other panels (navigation). */
export function RideTimerLine() {
  const { ride } = useRide();
  const elapsed = useElapsed(ride);
  if (!ride) return null;
  return (
    <View style={styles.line}>
      <SymbolView name="bicycle" tintColor={colors.black} size={16} weight="semibold" />
      <Text style={styles.lineText}>Rit {formatDuration(elapsed)}</Text>
    </View>
  );
}

/**
 * Everything about your ride, without a scroll container (the sheet and the Rit tab bring
 * their own). Riding: timer, start station, where to put the bike back. Not riding: where
 * to take a bike, with "Fiets nemen" in one tap when you stand at a station.
 */
export function RideContent({ onOpenStation }: { onOpenStation: (station: Station) => void }) {
  const { ride, checkin, cancelRide } = useRide();
  const { stations, getStation } = useStations();
  const { coords, isReal } = useUserLocation();
  const elapsed = useElapsed(ride);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  const riding = ride !== null;
  // Riding: stations with a free place. Not riding: stations with a bike.
  const nearby = useMemo(
    () =>
      sortByDistance(
        stations.filter((s) => s.isOpen && (riding ? s.emptySlots : s.freeBikes) > 0),
        coords,
      ).slice(0, 5),
    [stations, coords, riding],
  );
  const here = isReal && nearby[0] && nearby[0].distance < AT_STATION_METRES ? nearby[0] : null;
  const from = ride ? getStation(ride.stationId) : undefined;

  async function act(station: Station) {
    setBusy(true);
    const error = await checkin(station.id, riding ? "dropoff" : "pickup");
    setBusy(false);
    if (error) {
      warning();
      setMessage(error);
    } else {
      success();
      setMessage(null);
    }
  }

  return (
    <View style={styles.content}>
      <LastRideCard />

      {ride ? (
        <View style={styles.card} accessibilityLabel={`Rit bezig, ${formatDuration(elapsed)}`}>
          <View style={styles.cardTop}>
            <SymbolView name="bicycle" tintColor={colors.black} size={20} weight="bold" />
            <Text style={styles.cardLabel}>Rit bezig</Text>
          </View>
          <Text style={styles.cardTime}>{formatDuration(elapsed)}</Text>
          <Text style={styles.cardSub} numberOfLines={2}>
            Vertrokken {from ? `aan ${from.name} ` : ""}om {formatTime(new Date(ride.startedAt))}
          </Text>
        </View>
      ) : (
        <View style={styles.idle}>
          <Text style={styles.idleTitle}>Geen rit bezig</Text>
          <Text style={styles.hint}>
            Neem een fiets aan een station. Je rit start meteen, met een timer.
          </Text>
        </View>
      )}

      {here ? (
        <Button
          label={`${riding ? "Fiets zetten" : "Fiets nemen"} in ${here.name}`}
          icon="bicycle"
          onPress={() => act(here)}
          loading={busy}
          disabled={busy}
        />
      ) : (
        <Text style={styles.hint}>
          {riding
            ? "Ga naar een station met een vrije plaats om je fiets te zetten."
            : "Ga naar een station met fietsen om er een te nemen."}
        </Text>
      )}
      {message ? <Text style={styles.hint}>{message}</Text> : null}

      <View style={styles.list}>
        <Text style={styles.sectionLabel}>
          {riding ? "Vrije plaatsen dichtbij" : "Fietsen dichtbij"}
        </Text>
        {nearby.map((s) => (
          <StationListItem
            key={s.id}
            station={s}
            distance={isReal ? s.distance : undefined}
            onPress={() => onOpenStation(s)}
          />
        ))}
      </View>

      {riding ? (
        <Button label="Rit stoppen zonder op te slaan" variant="secondary" onPress={cancelRide} />
      ) : null}
    </View>
  );
}

/** The ride inside the map's bottom sheet. */
export function RidePanel({ onOpenStation }: { onOpenStation: (station: Station) => void }) {
  return (
    <BottomSheetScrollView contentContainerStyle={styles.body} showsVerticalScrollIndicator={false}>
      <RideContent onOpenStation={onOpenStation} />
    </BottomSheetScrollView>
  );
}

/** Short summary right after "Fiets zetten". */
export function LastRideCard() {
  const { lastRide, dismissLastRide } = useRide();
  const { getStation } = useStations();
  if (!lastRide) return null;
  const from = getStation(lastRide.from)?.name;
  const to = getStation(lastRide.to)?.name;
  const minutes = Math.max(1, Math.round(lastRide.seconds / 60));
  return (
    <View style={styles.done} accessibilityRole="summary">
      <View style={styles.flex}>
        <Text style={styles.doneTitle}>Rit klaar · {minutes} min</Text>
        {from && to ? (
          <Text style={styles.doneSub} numberOfLines={2}>
            Van {from} naar {to}
          </Text>
        ) : null}
      </View>
      <IconButton icon="xmark" label="Sluiten" onPress={dismissLastRide} size={40} />
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  pressed: { opacity: 0.85 },

  bar: {
    position: "absolute",
    alignSelf: "center",
    flexDirection: "row",
    alignItems: "center",
    gap: space.s,
    minHeight: 44,
    paddingHorizontal: space.l,
    borderRadius: 22,
    backgroundColor: colors.neon,
  },
  barLabel: { ...type.headline, color: colors.black },
  barTime: { ...type.headline, color: colors.black, fontVariant: ["tabular-nums"] },

  line: { flexDirection: "row", alignItems: "center", gap: 6 },
  lineText: {
    ...type.callout,
    color: colors.black,
    fontWeight: "600",
    fontVariant: ["tabular-nums"],
  },

  body: { paddingHorizontal: space.l, paddingBottom: space.xxl },
  content: { gap: space.l },
  idle: { padding: space.l, borderRadius: radius.m, backgroundColor: colors.fill, gap: space.xs },
  idleTitle: { ...type.headline, color: colors.black },
  card: { padding: space.l, borderRadius: radius.m, backgroundColor: colors.neon, gap: 2 },
  cardTop: { flexDirection: "row", alignItems: "center", gap: space.s },
  cardLabel: { ...type.headline, color: colors.black },
  cardTime: { ...type.figure, color: colors.black, fontVariant: ["tabular-nums"] },
  cardSub: { ...type.callout, color: colors.black },
  hint: { ...type.callout, color: colors.text2 },
  // List rows bring their own side padding.
  list: { marginHorizontal: -space.l },
  sectionLabel: {
    ...type.label,
    color: colors.text2,
    textTransform: "uppercase",
    marginBottom: space.xs,
    paddingHorizontal: space.l,
  },

  done: {
    flexDirection: "row",
    alignItems: "center",
    gap: space.m,
    padding: space.l,
    borderRadius: radius.m,
    backgroundColor: colors.black,
  },
  doneTitle: { ...type.headline, color: colors.white },
  doneSub: { ...type.callout, color: colors.white, opacity: 0.75 },
});
