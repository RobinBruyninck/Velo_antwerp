import { SegmentedControl } from "@expo/ui/community/segmented-control";
import { SymbolView } from "expo-symbols";
import { useState } from "react";
import { ActivityIndicator, StyleSheet, Text, View } from "react-native";

import { Button } from "@/components/button";
import { RideTimerLine } from "@/components/ride";
import { useTripPlan } from "@/hooks/use-trip-plan";
import { IconButton } from "@/components/icon-button";
import { colors, floating, radius, space, type } from "@/constants/theme";
import type { Profile } from "@/lib/directions";
import { success, tick, warning } from "@/lib/haptics";
import {
  arrivalTime,
  formatMinutes,
  formatNavDistance,
  directionToRoute,
  maneuverSymbol,
} from "@/lib/route-progress";
import { isPlace, useNav, type NavErrorKind, type NavState } from "@/providers/navigation-provider";
import { useRide } from "@/providers/ride-provider";
import { useStations } from "@/providers/stations-provider";
import { useUserData, type CheckinKind } from "@/providers/user-data-provider";

const PROFILES: { value: Profile; label: string }[] = [
  { value: "walking", label: "Te voet" },
  { value: "cycling", label: "Met de fiets" },
];

const ERROR_TEXT: Record<NavErrorKind, string> = {
  "not-configured": "Navigatie is nog niet ingesteld. Zet EXPO_PUBLIC_MAPBOX_TOKEN in .env.local.",
  "no-location": "We kennen je locatie niet. Zet locatie aan om een route te plannen.",
  offline: "Geen verbinding. De route kan niet geladen worden.",
  "no-route": "Geen route gevonden naar dit station.",
  server: "De route is even niet beschikbaar.",
};

/** Live numbers at the destination, from the shared station cache. */
function useDestination(id: string) {
  const { getStation } = useStations();
  return getStation(id);
}

/** Bikes and free places at the destination, right now. */
function DestinationCounts({ bikes, slots }: { bikes: number; slots: number }) {
  return (
    <View style={styles.dest} accessibilityLabel={`Nu ${bikes} fietsen en ${slots} vrije plaatsen`}>
      <Text style={styles.destLine}>
        <Text style={styles.destNumber}>{bikes}</Text> {bikes === 1 ? "fiets" : "fietsen"}
      </Text>
      <Text style={styles.destLine}>
        <Text style={styles.destNumber}>{slots}</Text> {slots === 1 ? "plaats" : "plaatsen"}
      </Text>
    </View>
  );
}

/** Draggable header of the sheet while a route is shown. */
export function NavHeader({ nav }: { nav: Exclude<NavState, { phase: "idle" }> }) {
  const { stop, done, trip, stage } = useNav();
  const how = nav.profile === "walking" ? "te voet" : "met de fiets";
  const step = trip ? `Stap ${["to-bike", "to-dock", "to-place"].indexOf(stage) + 1} van 3 · ` : "";
  const title =
    nav.phase === "arrived"
      ? "Je bent er"
      : nav.phase === "active"
        ? nav.destination.name
        : "Route";
  const sub =
    nav.phase === "preview"
      ? `Naar ${nav.destination.name}`
      : nav.phase === "arrived"
        ? nav.destination.name
        : null;
  return (
    <View style={styles.header}>
      <View style={styles.headerText}>
        {nav.phase === "active" ? (
          // Unmistakable: you are on a route now.
          <View style={styles.onRoute}>
            <SymbolView
              name={nav.profile === "walking" ? "figure.walk" : "bicycle"}
              tintColor={colors.black}
              size={16}
              weight="bold"
            />
            <Text style={styles.onRouteText}>
              {step}Onderweg {how}
            </Text>
          </View>
        ) : (
          <Text style={styles.headerSub} numberOfLines={1}>
            {sub}
          </Text>
        )}
        <Text style={styles.headerTitle} numberOfLines={1} accessibilityRole="header">
          {title}
        </Text>
      </View>
      <IconButton
        icon="xmark"
        label={nav.phase === "active" ? "Stop navigatie" : "Sluiten"}
        onPress={nav.phase === "arrived" ? done : stop}
        size={40}
      />
    </View>
  );
}

export function RoutePreviewPanel({ nav }: { nav: Extract<NavState, { phase: "preview" }> }) {
  const { setProfile, start, retry } = useNav();
  const station = useDestination(nav.destination.id);
  return (
    <View style={styles.panel}>
      <SegmentedControl
        values={PROFILES.map((p) => p.label)}
        selectedIndex={PROFILES.findIndex((p) => p.value === nav.profile)}
        onChange={(e) => {
          const next = PROFILES[e.nativeEvent.selectedSegmentIndex]?.value;
          if (next) {
            tick();
            setProfile(next);
          }
        }}
        appearance="light"
        style={styles.segmented}
        accessibilityLabel="Hoe ga je"
      />

      {nav.loading ? (
        <View style={styles.loading} accessibilityLabel="Route laden">
          <ActivityIndicator color={colors.black} />
          <Text style={styles.muted}>Route berekenen</Text>
        </View>
      ) : nav.error ? (
        <View style={styles.errorBox} accessibilityRole="alert">
          <Text style={styles.errorText}>{ERROR_TEXT[nav.error]}</Text>
          {nav.error !== "not-configured" ? (
            <Button label="Opnieuw" variant="secondary" onPress={retry} />
          ) : null}
        </View>
      ) : nav.route ? (
        <>
          <View style={styles.summary}>
            <View>
              <Text style={styles.figure}>{formatMinutes(nav.route.duration)}</Text>
              <Text style={styles.muted}>
                {formatNavDistance(nav.route.distance)} · aankomst {arrivalTime(nav.route.duration)}
              </Text>
            </View>
            {station ? (
              <DestinationCounts bikes={station.freeBikes} slots={station.emptySlots} />
            ) : null}
          </View>
          <Button
            label="Start"
            icon={nav.profile === "walking" ? "figure.walk" : "bicycle"}
            onPress={start}
          />
        </>
      ) : null}
    </View>
  );
}

/** "Rechtdoor", "Draai naar rechts", ...: from the angle between you and the route. */
function turnText(rel: number): string {
  if (rel <= 30 || rel >= 330) return "Rechtdoor";
  if (rel < 150) return "Draai naar rechts";
  if (rel <= 210) return "Draai je om";
  return "Draai naar links";
}

/** Not on the route yet (just started, or off it): show which way to face. */
const ORIENT_ALONG = 20;
const ORIENT_OFFSET = 20;

/**
 * Top banner during navigation. Normally: the next maneuver, big, with what comes after.
 * At the start or off the route: a neon arrow that turns with your phone and points to the route.
 */
export function NavBanner({
  nav,
  top,
}: {
  nav: Extract<NavState, { phase: "active" }>;
  top: number;
}) {
  const step = nav.route.steps[nav.progress.stepIndex];
  if (!step) return null;
  const then = nav.route.steps[nav.progress.stepIndex + 1];
  const orient =
    nav.heading !== null &&
    !nav.rerouting &&
    (nav.progress.along < ORIENT_ALONG || nav.progress.offset > ORIENT_OFFSET);
  const rel =
    orient && nav.heading !== null
      ? directionToRoute(nav.route, nav.user, nav.progress.along, nav.heading)
      : 0;

  return (
    <View
      style={[styles.banner, floating, { top }]}
      accessibilityRole="summary"
      accessibilityLiveRegion="polite"
    >
      <View style={styles.bannerMain}>
        {orient ? (
          <View style={styles.compass} accessibilityLabel={turnText(rel)}>
            <View style={{ transform: [{ rotate: `${Math.round(rel)}deg` }] }}>
              <SymbolView name="arrow.up" tintColor={colors.black} size={30} weight="black" />
            </View>
          </View>
        ) : (
          <SymbolView
            name={maneuverSymbol(step.maneuver.type, step.maneuver.modifier)}
            tintColor={colors.white}
            size={34}
            weight="bold"
          />
        )}
        <View style={styles.bannerText}>
          <Text style={styles.bannerDistance}>
            {orient ? turnText(rel) : formatNavDistance(nav.progress.toManeuver)}
          </Text>
          <Text style={styles.bannerInstruction} numberOfLines={2}>
            {nav.rerouting
              ? "Route wordt herberekend"
              : orient
                ? nav.progress.offset > ORIENT_OFFSET
                  ? "Volg de pijl terug naar de route."
                  : "Volg de pijl tot je op de route zit."
                : step.instruction}
          </Text>
        </View>
      </View>
      {!orient && !nav.rerouting && then && then.maneuver.type !== "arrive" ? (
        <View style={styles.then}>
          <Text style={styles.thenLabel}>Daarna</Text>
          <SymbolView
            name={maneuverSymbol(then.maneuver.type, then.maneuver.modifier)}
            tintColor={colors.white}
            size={18}
            weight="semibold"
          />
          <Text style={styles.thenText} numberOfLines={1}>
            {then.instruction}
          </Text>
        </View>
      ) : null}
    </View>
  );
}

export function ActiveNavPanel({ nav }: { nav: Extract<NavState, { phase: "active" }> }) {
  const { stop } = useNav();
  const station = useDestination(nav.destination.id);
  // Walking there means taking a bike; cycling there means returning one.
  const problem = !station
    ? null
    : nav.profile === "walking" && station.freeBikes === 0
      ? "Dit station is nu leeg."
      : nav.profile === "cycling" && station.emptySlots === 0
        ? "Dit station is nu vol."
        : null;
  return (
    <View style={styles.panel}>
      <View style={styles.summary}>
        <View>
          <Text style={styles.figure}>{formatMinutes(nav.progress.eta)}</Text>
          <Text style={styles.muted}>
            {formatNavDistance(nav.progress.remaining)} · aankomst {arrivalTime(nav.progress.eta)}
          </Text>
        </View>
        {station ? (
          <DestinationCounts bikes={station.freeBikes} slots={station.emptySlots} />
        ) : null}
      </View>
      {problem ? (
        <Text style={styles.warning} accessibilityRole="alert">
          {problem} Stop en kies een ander station.
        </Text>
      ) : null}
      <RideTimerLine />
      <Button label="Stop navigatie" variant="secondary" onPress={stop} />
    </View>
  );
}

export function ArrivedPanel({ nav }: { nav: Extract<NavState, { phase: "arrived" }> }) {
  const { done, trip, preview, stage, setStage } = useNav();
  const plan = useTripPlan();
  const { canSave } = useUserData();
  const { checkin: saveCheckin } = useRide();
  const station = useDestination(nav.destination.id);
  const [busy, setBusy] = useState<CheckinKind | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  // Walked there: you probably take a bike. Cycled there: you probably return one.
  const likely: CheckinKind = nav.profile === "walking" ? "pickup" : "dropoff";
  const other: CheckinKind = likely === "pickup" ? "dropoff" : "pickup";
  const labelFor = (k: CheckinKind) => (k === "pickup" ? "Fiets genomen" : "Fiets gezet");
  // On a trip, every arrival at a station leads straight into the next leg.
  const onTrip = Boolean(station && trip && !isPlace(nav.destination));
  const nextLeg =
    !onTrip || !trip
      ? null
      : stage === "to-bike" && plan?.dock
        ? {
            label: `Fiets naar ${plan.dock.name}`,
            icon: "bicycle" as const,
            run: () => {
              setStage("to-dock");
              if (plan.dock) preview(plan.dock, "cycling");
            },
          }
        : stage === "to-dock"
          ? {
              label: `Loop naar ${trip.name}`,
              icon: "figure.walk" as const,
              run: () => {
                setStage("to-place");
                preview(trip, "walking");
              },
            }
          : null;

  function next() {
    if (nextLeg) nextLeg.run();
    else done();
  }

  async function checkin(kind: CheckinKind) {
    setBusy(kind);
    const error = await saveCheckin(nav.destination.id, kind);
    setBusy(null);
    if (error) {
      warning();
      setMessage(error);
      return;
    }
    success();
    next();
  }

  return (
    <View style={styles.panel}>
      {station ? (
        <View style={styles.arrivedStats}>
          <View style={styles.stat}>
            <Text style={styles.figure}>{station.freeBikes}</Text>
            <Text style={styles.statLabel}>{station.freeBikes === 1 ? "fiets" : "fietsen"}</Text>
          </View>
          <View style={styles.stat}>
            <Text style={styles.figure}>{station.emptySlots}</Text>
            <Text style={styles.statLabel}>{station.emptySlots === 1 ? "plaats" : "plaatsen"}</Text>
          </View>
        </View>
      ) : null}
      {canSave && station ? (
        <>
          <Button
            label={labelFor(likely)}
            onPress={() => checkin(likely)}
            loading={busy === likely}
            disabled={busy !== null}
          />
          <Button
            label={labelFor(other)}
            variant="secondary"
            onPress={() => checkin(other)}
            loading={busy === other}
            disabled={busy !== null}
          />
        </>
      ) : null}
      {nextLeg ? (
        <Button label={nextLeg.label} icon={nextLeg.icon} variant="secondary" onPress={next} />
      ) : null}
      <Button label="Klaar" variant="secondary" onPress={done} />
      {message ? <Text style={styles.muted}>{message}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: "row",
    alignItems: "center",
    gap: space.s,
    paddingTop: space.xs,
  },
  headerText: { flex: 1 },
  headerSub: { ...type.footnote, color: colors.text2 },
  onRoute: {
    flexDirection: "row",
    alignItems: "center",
    alignSelf: "flex-start",
    gap: 6,
    paddingHorizontal: space.s + 2,
    paddingVertical: space.xs,
    marginBottom: space.xs,
    borderRadius: radius.s,
    backgroundColor: colors.neon,
  },
  onRouteText: { ...type.headline, color: colors.black },
  headerTitle: { ...type.title2, color: colors.black },

  panel: { paddingHorizontal: space.l, gap: space.l },
  segmented: { height: 44 },
  loading: {
    flexDirection: "row",
    alignItems: "center",
    gap: space.m,
    minHeight: 72,
  },
  muted: { ...type.callout, color: colors.text2 },
  errorBox: {
    gap: space.m,
    padding: space.l,
    borderRadius: radius.m,
    backgroundColor: colors.fill,
  },
  errorText: { ...type.callout, color: colors.black },

  summary: {
    flexDirection: "row",
    alignItems: "flex-end",
    justifyContent: "space-between",
  },
  figure: { ...type.figure, color: colors.black },
  dest: { alignItems: "flex-end" },
  destLine: { ...type.callout, color: colors.text2 },
  destNumber: {
    fontWeight: "700",
    color: colors.black,
    fontVariant: ["tabular-nums"],
  },
  warning: { ...type.callout, color: colors.black, fontWeight: "600" },

  banner: {
    position: "absolute",
    left: space.m,
    right: space.m,
    gap: space.m,
    padding: space.l,
    borderRadius: radius.m,
    backgroundColor: colors.black,
  },
  bannerMain: { flexDirection: "row", alignItems: "center", gap: space.l },
  compass: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: colors.neon,
    alignItems: "center",
    justifyContent: "center",
  },
  then: {
    flexDirection: "row",
    alignItems: "center",
    gap: space.s,
    paddingTop: space.m,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: "rgba(255,255,255,0.25)",
  },
  thenLabel: { ...type.callout, color: colors.white, opacity: 0.7 },
  thenText: { ...type.callout, color: colors.white, flex: 1 },
  bannerText: { flex: 1 },
  bannerDistance: {
    ...type.title1,
    color: colors.white,
    fontVariant: ["tabular-nums"],
  },
  bannerInstruction: { ...type.headline, color: colors.white },

  arrivedStats: { flexDirection: "row", gap: space.s },
  stat: {
    flex: 1,
    borderRadius: radius.m,
    padding: space.m + 2,
    backgroundColor: colors.fill,
  },
  statLabel: { ...type.headline, color: colors.black },
});
