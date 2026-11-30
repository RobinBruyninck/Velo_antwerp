import { useMemo, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";

import { Button } from "@/components/button";
import { IconButton } from "@/components/icon-button";
import { colors, radius, type } from "@/constants/theme";
import type { Station } from "@/lib/citybikes";
import { distance, formatDistance } from "@/lib/geo";
import { success, warning } from "@/lib/haptics";
import { StatusDot } from "@/components/status-dot";
import { nearestAlternative, STATUS_LABEL, statusFor } from "@/lib/stations";
import { useUserLocation } from "@/providers/location-provider";
import { useNav } from "@/providers/navigation-provider";
import { useRide } from "@/providers/ride-provider";
import { useSelection } from "@/providers/selection-provider";
import { useStations } from "@/providers/stations-provider";
import { useUserData, type CheckinKind } from "@/providers/user-data-provider";

/** Top of the station card: name, number, status, save and close. */
export function StationDetailHeader({
  station,
  onClose,
}: {
  station: Station;
  onClose: () => void;
}) {
  const { isFavourite, toggleFavourite } = useUserData();
  const favourite = isFavourite(station.id);
  const [error, setError] = useState<string | null>(null);

  async function toggle() {
    const e = await toggleFavourite(station.id);
    setError(e);
    if (e) warning();
    else success();
  }

  return (
    <View style={styles.header}>
      <View style={styles.headerText}>
        <Text style={styles.number}>
          N° {station.number}
          {station.address ? ` · ${station.address}` : ""}
        </Text>
        <Text style={styles.name} numberOfLines={2}>
          {station.name}
        </Text>
        <View style={styles.status}>
          <StatusDot status={statusFor(station)} size={16} />
          <Text style={styles.statusText}>{STATUS_LABEL[statusFor(station)]}</Text>
        </View>
        {error ? <Text style={styles.error}>{error}</Text> : null}
      </View>
      <IconButton
        icon={favourite ? "bookmark.fill" : "bookmark"}
        label={favourite ? "Verwijder uit opgeslagen" : "Bewaar station"}
        selected={favourite}
        onPress={toggle}
        size={40}
      />
      <IconButton icon="xmark" label="Sluiten" onPress={onClose} size={40} />
    </View>
  );
}

/** Compact body for the floating card: two numbers, a way out if it is empty or full, two actions. */
export function StationDetailBody({
  station,
  onSelect,
}: {
  station: Station;
  onSelect: (station: Station) => void;
}) {
  const { stations } = useStations();
  const { coords, isReal } = useUserLocation();
  const { canSave } = useUserData();
  const { checkin: saveCheckin, ride } = useRide();
  const riding = ride !== null;
  const { select } = useSelection();
  const { preview } = useNav();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  const status = statusFor(station);
  // Empty: point to bikes nearby. Full: point to free places nearby.
  const need = status === "full" ? "slot" : "bike";
  const alternative = useMemo(
    () => (status !== "ok" ? nearestAlternative(station, stations, need) : undefined),
    [status, station, stations, need],
  );
  const away = isReal ? distance(coords, station) : null;
  const kind: CheckinKind = riding ? "dropoff" : "pickup";
  const blockedReason = !canSave
    ? "Log in om je ritten bij te houden."
    : !station.isOpen
      ? "Dit station is gesloten."
      : riding && station.emptySlots === 0
        ? "Geen vrije plaats hier."
        : !riding && station.freeBikes === 0
          ? "Geen fietsen hier."
          : null;

  async function checkin() {
    setBusy(true);
    const error = await saveCheckin(station.id, kind);
    setBusy(false);
    if (error) {
      warning();
      setMessage(error);
    } else {
      success();
      // Close the station: the map shows the ride (or the summary) again.
      select(null);
    }
  }

  return (
    <View style={styles.body}>
      {/* The number that counts in neon: bikes to take, or (riding) places to put one back. */}
      <View style={styles.stats}>
        <View style={[styles.stat, !riding && styles.statKey]}>
          <Text style={styles.statNumber}>{station.freeBikes}</Text>
          <Text style={styles.statLabel}>{station.freeBikes === 1 ? "fiets" : "fietsen"}</Text>
        </View>
        <View style={[styles.stat, riding && styles.statKey]}>
          <Text style={styles.statNumber}>{station.emptySlots}</Text>
          <Text style={styles.statLabel}>
            {station.emptySlots === 1 ? "vrije plaats" : "vrije plaatsen"}
          </Text>
        </View>
      </View>

      {alternative ? (
        <Pressable
          onPress={() => onSelect(alternative)}
          style={({ pressed }) => [styles.alt, pressed && styles.altPressed]}
          accessibilityRole="button"
          accessibilityLabel={`${STATUS_LABEL[status]}. Ga naar ${alternative.name}`}
        >
          <View style={styles.altText}>
            <Text style={styles.altKicker}>
              Dichtstbij met {need === "bike" ? "fietsen" : "vrije plaatsen"}
            </Text>
            <Text style={styles.altName} numberOfLines={1}>
              {alternative.name}
            </Text>
          </View>
          <Text style={styles.altMeta}>{formatDistance(alternative.distance)}</Text>
        </Pressable>
      ) : null}

      <View style={styles.actions}>
        {/* One action: take a bike, or (while riding) put it back. */}
        <Button
          label={riding ? "Fiets zetten" : "Fiets nemen"}
          icon="bicycle"
          onPress={checkin}
          loading={busy}
          disabled={busy || blockedReason !== null}
          style={styles.action}
        />
        <Button
          label={away !== null ? formatDistance(away) : "Route"}
          icon="arrow.triangle.turn.up.right.diamond.fill"
          onPress={() => preview(station, "cycling")}
          variant="secondary"
          style={styles.action}
        />
      </View>
      {message || blockedReason ? (
        <Text style={styles.caption}>{message ?? blockedReason}</Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 8,
    paddingTop: 4,
  },
  headerText: { flex: 1, gap: 2 },
  number: { ...type.footnote, color: colors.text2 },
  name: { ...type.title2, color: colors.black },
  status: { flexDirection: "row", alignItems: "center", gap: 6, marginTop: 4 },
  statusText: { ...type.callout, color: colors.black },
  error: { ...type.footnote, color: colors.black, marginTop: 4 },

  body: { gap: 12 },
  stats: { flexDirection: "row", gap: 8 },
  stat: {
    flex: 1,
    borderRadius: radius.m,
    paddingVertical: 10,
    paddingHorizontal: 14,
    backgroundColor: colors.fill,
  },
  statKey: { backgroundColor: colors.neon },
  statNumber: { ...type.title1, color: colors.black, fontVariant: ["tabular-nums"] },
  statLabel: { ...type.callout, color: colors.black },
  caption: { ...type.callout, color: colors.text2 },
  alt: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingVertical: 10,
    paddingHorizontal: 14,
    borderRadius: radius.m,
    backgroundColor: colors.black,
  },
  altPressed: { opacity: 0.85 },
  altText: { flex: 1 },
  altKicker: { ...type.footnote, color: colors.white, opacity: 0.7 },
  altName: { ...type.headline, color: colors.white },
  altMeta: { ...type.callout, color: colors.white },
  actions: { flexDirection: "row", gap: 8 },
  action: { flex: 1, paddingHorizontal: 8 },
});
