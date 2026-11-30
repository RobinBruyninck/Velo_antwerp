import { BottomSheetScrollView } from "@gorhom/bottom-sheet";
import { SymbolView } from "expo-symbols";
import { useMemo } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";

import { Button } from "@/components/button";
import { IconButton } from "@/components/icon-button";
import { StatusDot } from "@/components/status-dot";
import { colors, radius, space, type } from "@/constants/theme";
import { formatDistance, walkMinutes } from "@/lib/geo";
import type { Place } from "@/lib/geocoding";
import { tick } from "@/lib/haptics";
import { slotsLabel, statusFor, stationsForDestination } from "@/lib/stations";
import { useNav } from "@/providers/navigation-provider";
import { useStations } from "@/providers/stations-provider";

/** One address in the search results. */
export function PlaceRow({ place, onPress }: { place: Place; onPress: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [styles.placeRow, pressed && styles.pressed]}
      accessibilityRole="button"
      accessibilityLabel={`Bestemming ${place.name}${place.address ? `, ${place.address}` : ""}`}
    >
      <View style={styles.placeIcon}>
        <SymbolView name="mappin" tintColor={colors.black} size={18} weight="semibold" />
      </View>
      <View style={styles.flex}>
        <Text style={styles.placeName} numberOfLines={1}>
          {place.name}
        </Text>
        {place.address ? (
          <Text style={styles.muted} numberOfLines={1}>
            {place.address}
          </Text>
        ) : null}
      </View>
    </Pressable>
  );
}

/** Draggable top of the sheet while a destination is set. */
export function TripHeader({ trip, onClose }: { trip: Place; onClose: () => void }) {
  return (
    <View style={styles.header}>
      <View style={styles.flex}>
        <Text style={styles.headerSub}>Bestemming</Text>
        <Text style={styles.headerTitle} numberOfLines={2} accessibilityRole="header">
          {trip.name}
        </Text>
      </View>
      <IconButton icon="xmark" label="Bestemming wissen" onPress={onClose} size={40} />
    </View>
  );
}

/** Where to leave your bike: the stations with free places closest to the destination. */
export function TripBody({ trip }: { trip: Place }) {
  const { stations } = useStations();
  const { preview } = useNav();
  const { recommended, options } = useMemo(
    () => stationsForDestination(trip, stations),
    [trip, stations],
  );

  function cycleTo(id: string) {
    const station = options.find((s) => s.id === id);
    if (!station) return;
    tick();
    preview(station, "cycling");
  }

  return (
    <BottomSheetScrollView contentContainerStyle={styles.body} showsVerticalScrollIndicator={false}>
      {recommended ? (
        <>
          <Text style={styles.lead}>
            Zet je fiets in {recommended.name}. Daarna nog {walkMinutes(recommended.distance)} min
            wandelen.
          </Text>
          <Button label="Fiets erheen" icon="bicycle" onPress={() => cycleTo(recommended.id)} />

          <Text style={styles.sectionLabel}>Stations bij je bestemming</Text>
          <View>
            {options.map((s, i) => (
              <Pressable
                key={s.id}
                onPress={() => cycleTo(s.id)}
                style={({ pressed }) => [styles.option, pressed && styles.pressed]}
                accessibilityRole="button"
                accessibilityLabel={`Fiets naar ${s.name}, ${slotsLabel(s.emptySlots)}, ${formatDistance(s.distance)} van je bestemming`}
              >
                <View style={styles.dot}>
                  <StatusDot status={statusFor(s)} size={22} />
                </View>
                <View style={styles.flex}>
                  {i === 0 ? (
                    <View style={styles.kicker}>
                      <Text style={styles.kickerText}>Aanrader</Text>
                    </View>
                  ) : null}
                  <Text style={styles.optionName} numberOfLines={1}>
                    {s.name}
                  </Text>
                  <Text style={styles.muted} numberOfLines={1}>
                    <Text style={styles.strong}>{slotsLabel(s.emptySlots)}</Text>
                    {` · ${formatDistance(s.distance)} tot je bestemming`}
                  </Text>
                </View>
                <SymbolView
                  name="chevron.right"
                  tintColor={colors.text3}
                  size={14}
                  weight="semibold"
                />
              </Pressable>
            ))}
          </View>
        </>
      ) : (
        <Text style={styles.lead}>
          Geen station met vrije plaatsen in de buurt van je bestemming.
        </Text>
      )}
    </BottomSheetScrollView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  pressed: { backgroundColor: colors.fill },
  muted: { ...type.callout, color: colors.text2 },
  strong: { fontWeight: "600", color: colors.black },

  placeRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: space.m,
    paddingHorizontal: space.l,
    paddingVertical: space.m,
    minHeight: 60,
  },
  placeIcon: {
    width: 32,
    height: 32,
    borderRadius: radius.s,
    backgroundColor: colors.fill,
    alignItems: "center",
    justifyContent: "center",
  },
  placeName: { ...type.headline, color: colors.black },

  header: { flexDirection: "row", alignItems: "flex-start", gap: space.s, paddingTop: space.xs },
  headerSub: { ...type.footnote, color: colors.text2 },
  headerTitle: { ...type.title2, color: colors.black },

  body: { paddingHorizontal: space.l, paddingBottom: space.xxl, gap: space.l },
  lead: { ...type.body, color: colors.black },
  sectionLabel: {
    ...type.label,
    color: colors.text2,
    textTransform: "uppercase",
    marginTop: space.s,
  },
  option: {
    flexDirection: "row",
    alignItems: "center",
    gap: space.m,
    paddingVertical: space.m,
    minHeight: 64,
  },
  dot: { width: 28, alignItems: "center" },
  kicker: {
    alignSelf: "flex-start",
    paddingHorizontal: space.s,
    paddingVertical: 2,
    marginBottom: 2,
    borderRadius: radius.s,
    backgroundColor: colors.neon,
  },
  kickerText: { ...type.label, color: colors.black },
  optionName: { ...type.headline, color: colors.black },
});
