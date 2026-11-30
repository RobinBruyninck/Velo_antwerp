import { BottomSheetScrollView } from "@gorhom/bottom-sheet";
import { SymbolView, type SFSymbol } from "expo-symbols";
import { Pressable, StyleSheet, Text, View } from "react-native";

import { Button } from "@/components/button";
import { IconButton } from "@/components/icon-button";
import { StatusDot } from "@/components/status-dot";
import { colors, radius, space, type } from "@/constants/theme";
import { formatDistance, walkMinutes } from "@/lib/geo";
import type { Place } from "@/lib/geocoding";
import { useTripPlan } from "@/hooks/use-trip-plan";
import { tick } from "@/lib/haptics";
import { bikesLabel, slotsLabel, statusFor } from "@/lib/stations";
import type { Station } from "@/lib/citybikes";
import { useNav, type TripStage } from "@/providers/navigation-provider";
import { useRide } from "@/providers/ride-provider";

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

type StepState = "done" | "current" | "next";
const ORDER: TripStage[] = ["to-bike", "to-dock", "to-place"];

/** One leg of the trip: number (neon when it is the current one), what to do, the numbers. */
function Step({
  n,
  icon,
  title,
  detail,
  state,
}: {
  n: number;
  icon: SFSymbol;
  title: string;
  detail: string;
  state: StepState;
}) {
  return (
    <View
      style={[styles.step, state === "next" && styles.stepNext]}
      accessibilityLabel={`Stap ${n}${state === "done" ? ", klaar" : state === "current" ? ", nu" : ""}: ${title}. ${detail}`}
    >
      <View
        style={[
          styles.badge,
          state === "current" && styles.badgeCurrent,
          state === "done" && styles.badgeDone,
        ]}
      >
        {state === "done" ? (
          <SymbolView name="checkmark" tintColor={colors.black} size={14} weight="bold" />
        ) : (
          <Text style={styles.badgeText}>{n}</Text>
        )}
      </View>
      <View style={styles.flex}>
        <View style={styles.stepTitleRow}>
          <SymbolView name={icon} tintColor={colors.black} size={16} weight="semibold" />
          <Text style={styles.stepTitle} numberOfLines={2}>
            {title}
          </Text>
        </View>
        <Text style={styles.muted}>{detail}</Text>
      </View>
    </View>
  );
}

/**
 * The whole trip in three steps, following your ride: take a bike near you, cycle to the
 * recommended station near the destination, then the short walk (shown, not navigated).
 */
export function TripBody({
  trip,
  onOpenStation,
  onDone,
}: {
  trip: Place;
  onOpenStation: (station: Station) => void;
  onDone: () => void;
}) {
  const { preview, stage } = useNav();
  const { ride } = useRide();
  const plan = useTripPlan();
  if (!plan) return null;
  const { pickup, dock, options } = plan;

  // Riding always means step 2; after parking the provider moves the trip to step 3.
  const current: TripStage = ride ? "to-dock" : stage === "to-place" ? "to-place" : "to-bike";
  const stateOf = (step: TripStage): StepState =>
    ORDER.indexOf(step) < ORDER.indexOf(current) ? "done" : step === current ? "current" : "next";

  function cycleTo(station: Station) {
    tick();
    preview(station, "cycling");
  }

  const others = options.filter((s) => s.id !== dock?.id);

  return (
    <BottomSheetScrollView contentContainerStyle={styles.body} showsVerticalScrollIndicator={false}>
      <View style={styles.steps}>
        <Step
          n={1}
          icon="bicycle"
          state={stateOf("to-bike")}
          title={pickup ? `Neem een fiets in ${pickup.name}` : "Geen station met fietsen gevonden"}
          detail={
            pickup
              ? `${formatDistance(pickup.distance)} · ${bikesLabel(pickup.freeBikes)}`
              : "Probeer het straks opnieuw."
          }
        />
        <Step
          n={2}
          icon="bicycle"
          state={stateOf("to-dock")}
          title={dock ? `Fiets naar ${dock.name}` : "Geen station met vrije plaatsen gevonden"}
          detail={
            dock
              ? `${slotsLabel(dock.emptySlots)} · dichtst bij je bestemming`
              : "Kies hieronder een ander station."
          }
        />
        <Step
          n={3}
          icon="figure.walk"
          state={stateOf("to-place")}
          title={`Wandel naar ${trip.name}`}
          detail={dock ? `${walkMinutes(dock.distance)} min vanaf het station` : trip.address}
        />
      </View>

      {current === "to-bike" && pickup ? (
        <Button label="Toon station" icon="bicycle" onPress={() => onOpenStation(pickup)} />
      ) : null}
      {current === "to-dock" && dock ? (
        <Button label="Fiets erheen" icon="bicycle" onPress={() => cycleTo(dock)} />
      ) : null}
      {current === "to-place" ? (
        <>
          <Text style={styles.muted}>
            Je fiets staat. Nog {dock ? `${walkMinutes(dock.distance)} min` : "een stukje"} wandelen
            naar {trip.name}.
          </Text>
          <Button label="Klaar" onPress={onDone} />
        </>
      ) : null}

      {others.length && current === "to-dock" ? (
        <>
          <Text style={styles.sectionLabel}>Andere stations bij je bestemming</Text>
          <View>
            {others.map((s) => (
              <Pressable
                key={s.id}
                onPress={() => cycleTo(s)}
                style={({ pressed }) => [styles.option, pressed && styles.pressed]}
                accessibilityRole="button"
                accessibilityLabel={`Fiets naar ${s.name}, ${slotsLabel(s.emptySlots)}, ${formatDistance(s.distance)} van je bestemming`}
              >
                <View style={styles.dot}>
                  <StatusDot status={statusFor(s)} size={22} />
                </View>
                <View style={styles.flex}>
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
      ) : null}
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
  steps: { gap: space.m },
  step: { flexDirection: "row", alignItems: "flex-start", gap: space.m },
  stepNext: { opacity: 0.55 },
  badge: {
    width: 32,
    height: 32,
    borderRadius: 16,
    borderWidth: 1.5,
    borderColor: colors.black,
    alignItems: "center",
    justifyContent: "center",
  },
  badgeCurrent: { backgroundColor: colors.neon, borderColor: colors.neon },
  badgeDone: { backgroundColor: colors.fill, borderColor: colors.fill },
  badgeText: { ...type.headline, color: colors.black },
  stepTitleRow: { flexDirection: "row", alignItems: "center", gap: 6 },
  stepTitle: { ...type.headline, color: colors.black, flex: 1 },
  close: { gap: space.s },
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
