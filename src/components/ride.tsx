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

/** Sheet while riding: the timer, where you started, and where you can return the bike. */
export function RidePanel({ onOpenStation }: { onOpenStation: (station: Station) => void }) {
  const { ride, checkin, cancelRide } = useRide();
  const { stations, getStation } = useStations();
  const { coords, isReal } = useUserLocation();
  const elapsed = useElapsed(ride);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  const withPlace = useMemo(
    () =>
      sortByDistance(
        stations.filter((s) => s.isOpen && s.emptySlots > 0),
        coords,
      ).slice(0, 5),
    [stations, coords],
  );
  if (!ride) return null;

  const from = getStation(ride.stationId);
  const here =
    isReal && withPlace[0] && withPlace[0].distance < AT_STATION_METRES ? withPlace[0] : null;

  async function park(station: Station) {
    setBusy(true);
    const error = await checkin(station.id, "dropoff");
    setBusy(false);
    if (error) {
      warning();
      setMessage(error);
    } else success();
  }

  return (
    <BottomSheetScrollView contentContainerStyle={styles.body} showsVerticalScrollIndicator={false}>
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

      {here ? (
        <Button
          label={`Fiets zetten in ${here.name}`}
          onPress={() => park(here)}
          loading={busy}
          disabled={busy}
        />
      ) : (
        <Text style={styles.hint}>Zet je fiets in een station met een vrije plaats.</Text>
      )}
      {message ? <Text style={styles.hint}>{message}</Text> : null}

      <View style={styles.list}>
        <Text style={styles.sectionLabel}>Vrije plaatsen dichtbij</Text>
        {withPlace.map((s) => (
          <StationListItem
            key={s.id}
            station={s}
            distance={isReal ? s.distance : undefined}
            onPress={() => onOpenStation(s)}
          />
        ))}
      </View>

      <Button label="Rit stoppen zonder op te slaan" variant="secondary" onPress={cancelRide} />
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

  body: { paddingHorizontal: space.l, paddingBottom: space.xxl, gap: space.l },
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
