import { SymbolView } from "expo-symbols";
import { useState } from "react";
import { ActivityIndicator, StyleSheet, Text, View } from "react-native";

import { Button } from "@/components/button";
import { RideTimerLine } from "@/components/ride";
import { IconButton } from "@/components/icon-button";
import { colors, floating, radius, space, TOUCH, type } from "@/constants/theme";
import { success, warning } from "@/lib/haptics";
import {
  arrivalTime,
  formatMinutes,
  formatNavDistance,
  directionToRoute,
  maneuverSymbol,
} from "@/lib/route-progress";
import { useNav, type NavErrorKind, type NavState } from "@/providers/navigation-provider";
import { useRide } from "@/providers/ride-provider";
import { useStations } from "@/providers/stations-provider";
import { useUserData, type CheckinKind } from "@/providers/user-data-provider";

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
  const { stop, done, trip } = useNav();
  const how = "met de fiets";
  const step = trip ? "Stap 2 van 3 · " : "";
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
            <SymbolView name="bicycle" tintColor={colors.black} size={16} weight="bold" />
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

/**
 * Take a bike at the destination (or, riding, put it back) right away, also before the GPS
 * says you arrived: you may already stand there. Ends the route afterwards.
 */
function CheckinButton({
  stationId,
  variant = "primary",
  onDone,
}: {
  stationId: string;
  variant?: "primary" | "secondary";
  onDone: () => void;
}) {
  const { canSave } = useUserData();
  const { checkin, ride } = useRide();
  const station = useDestination(stationId);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  if (!station || !canSave) return null;

  const kind: CheckinKind = ride ? "dropoff" : "pickup";
  const blocked =
    !station.isOpen || (kind === "pickup" ? station.freeBikes : station.emptySlots) === 0;

  async function go() {
    setBusy(true);
    const error = await checkin(stationId, kind);
    setBusy(false);
    if (error) {
      warning();
      setMessage(error);
      return;
    }
    success();
    onDone();
  }

  return (
    <View style={styles.checkin}>
      <Button
        label={kind === "dropoff" ? "Fiets zetten" : "Fiets nemen"}
        icon="bicycle"
        variant={variant}
        onPress={go}
        loading={busy}
        disabled={busy || blocked}
      />
      {message || blocked ? (
        <Text style={styles.muted}>
          {message ?? (kind === "dropoff" ? "Geen vrije plaats hier." : "Geen fietsen hier.")}
        </Text>
      ) : null}
    </View>
  );
}

export function RoutePreviewPanel({ nav }: { nav: Extract<NavState, { phase: "preview" }> }) {
  const { start, retry, stop } = useNav();
  const station = useDestination(nav.destination.id);
  return (
    <View style={styles.panel}>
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
          <Button label="Start" icon="bicycle" onPress={start} />
        </>
      ) : null}
      {/* Already at the station? No need to navigate first. */}
      <CheckinButton stationId={nav.destination.id} variant="secondary" onDone={stop} />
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
            {orient
              ? turnText(rel)
              : nav.progress.toManeuver <= 15
                ? "Nu"
                : formatNavDistance(nav.progress.toManeuver)}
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
  const { stop, voiceOn, setVoiceOn } = useNav();
  const kmh = nav.speed !== null && nav.speed >= 1 ? Math.round(nav.speed * 3.6) : null;
  const { ride } = useRide();
  const station = useDestination(nav.destination.id);
  // Riding: you need a free place there. Not riding: you need a bike there.
  const problem = !station
    ? null
    : !ride && station.freeBikes === 0
      ? "Dit station is nu leeg."
      : ride && station.emptySlots === 0
        ? "Dit station is nu vol."
        : null;
  return (
    <View style={styles.panel}>
      <View style={styles.summary}>
        <View>
          <Text style={styles.figure}>{formatMinutes(nav.progress.eta)}</Text>
          <Text style={styles.muted}>
            {formatNavDistance(nav.progress.remaining)} · aankomst {arrivalTime(nav.progress.eta)}
            {kmh !== null ? ` · ${kmh} km/u` : ""}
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
      <View style={styles.navActions}>
        <View style={styles.flex}>
          <CheckinButton stationId={nav.destination.id} onDone={stop} />
        </View>
        {/* Spoken directions: neon when on. */}
        <IconButton
          icon={voiceOn ? "speaker.wave.2.fill" : "speaker.slash.fill"}
          label={voiceOn ? "Stem uitzetten" : "Stem aanzetten"}
          selected={voiceOn}
          onPress={() => setVoiceOn(!voiceOn)}
          size={TOUCH + 10}
        />
      </View>
    </View>
  );
}

export function ArrivedPanel({ nav }: { nav: Extract<NavState, { phase: "arrived" }> }) {
  const { done } = useNav();
  const { ride } = useRide();
  const station = useDestination(nav.destination.id);
  // Riding means you came to put the bike back, otherwise to take one.
  const kind: CheckinKind = ride ? "dropoff" : "pickup";

  return (
    <View style={styles.panel}>
      {station ? (
        <View style={styles.arrivedStats}>
          <View style={[styles.stat, kind === "pickup" && styles.statKey]}>
            <Text style={styles.figure}>{station.freeBikes}</Text>
            <Text style={styles.statLabel}>{station.freeBikes === 1 ? "fiets" : "fietsen"}</Text>
          </View>
          <View style={[styles.stat, kind === "dropoff" && styles.statKey]}>
            <Text style={styles.figure}>{station.emptySlots}</Text>
            <Text style={styles.statLabel}>{station.emptySlots === 1 ? "plaats" : "plaatsen"}</Text>
          </View>
        </View>
      ) : null}
      <CheckinButton stationId={nav.destination.id} onDone={done} />
      <Button label="Klaar" variant="secondary" onPress={done} />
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

  panel: { gap: space.l },
  navActions: { flexDirection: "row", alignItems: "center", gap: space.s },
  flex: { flex: 1 },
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

  checkin: { gap: space.s },
  arrivedStats: { flexDirection: "row", gap: space.s },
  stat: {
    flex: 1,
    borderRadius: radius.m,
    padding: space.m + 2,
    backgroundColor: colors.fill,
  },
  statKey: { backgroundColor: colors.neon },
  statLabel: { ...type.headline, color: colors.black },
});
