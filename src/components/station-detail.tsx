import { useMemo, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { BottomSheetScrollView } from "@gorhom/bottom-sheet";

import { Button } from "@/components/button";
import { CapacityBar } from "@/components/capacity-bar";
import { IconButton } from "@/components/icon-button";
import { StatusBanner } from "@/components/status-banner";
import { colors, radius, type } from "@/constants/theme";
import type { Station } from "@/lib/citybikes";
import { distance, formatDistance, formatTime, walkMinutes } from "@/lib/geo";
import { success, warning } from "@/lib/haptics";
import { StatusDot } from "@/components/status-dot";
import { nearestAlternative, STATUS_LABEL, statusFor } from "@/lib/stations";
import { useUserLocation } from "@/providers/location-provider";
import { useNav } from "@/providers/navigation-provider";
import { useRide } from "@/providers/ride-provider";
import { useSelection } from "@/providers/selection-provider";
import { useStations } from "@/providers/stations-provider";
import { useUserData, type CheckinKind } from "@/providers/user-data-provider";

/** Draggable top of the sheet when a station is open: name, number, close and save. */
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

/** Scrollable body: the numbers that decide, the route, and the check-in. */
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
  const { checkin: saveCheckin } = useRide();
  const { select } = useSelection();
  const { preview } = useNav();
  const [busy, setBusy] = useState<CheckinKind | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  const status = statusFor(station);
  // Empty: point to bikes nearby. Full: point to free places nearby.
  const need = status === "full" ? "slot" : "bike";
  const alternative = useMemo(
    () => (status !== "ok" ? nearestAlternative(station, stations, need) : undefined),
    [status, station, stations, need],
  );
  const away = isReal ? distance(coords, station) : null;

  async function checkin(kind: CheckinKind) {
    setBusy(kind);
    const error = await saveCheckin(station.id, kind);
    setBusy(null);
    if (error) {
      warning();
      setMessage(error);
    } else {
      success();
      // Close the station: the ride panel (or the ride summary) takes over the sheet.
      select(null);
    }
  }

  return (
    <BottomSheetScrollView contentContainerStyle={styles.body} showsVerticalScrollIndicator={false}>
      <StatusBanner />

      <View style={styles.stats}>
        <View style={styles.stat}>
          <Text style={styles.statNumber}>{station.freeBikes}</Text>
          <Text style={styles.statLabel}>{station.freeBikes === 1 ? "fiets" : "fietsen"}</Text>
        </View>
        <View style={styles.stat}>
          <Text style={styles.statNumber}>{station.emptySlots}</Text>
          <Text style={styles.statLabel}>
            {station.emptySlots === 1 ? "vrije plaats" : "vrije plaatsen"}
          </Text>
        </View>
      </View>

      <View style={styles.capacity}>
        <CapacityBar bikes={station.freeBikes} capacity={station.capacity} />
        <Text style={styles.caption}>
          {station.capacity} plaatsen · bijgewerkt {formatTime(station.updatedAt)}
        </Text>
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
              {STATUS_LABEL[status]}. Dichtstbij met{" "}
              {need === "bike" ? "fietsen" : "vrije plaatsen"}
            </Text>
            <Text style={styles.altName} numberOfLines={1}>
              {alternative.name}
            </Text>
          </View>
          <View style={styles.altRight}>
            <Text style={styles.altCount}>
              {need === "bike" ? alternative.freeBikes : alternative.emptySlots}
            </Text>
            <Text style={styles.altMeta}>{formatDistance(alternative.distance)}</Text>
          </View>
        </Pressable>
      ) : null}

      <Button
        label="Route"
        icon="arrow.triangle.turn.up.right.diamond.fill"
        trailing={away !== null ? `${walkMinutes(away)} min · ${formatDistance(away)}` : undefined}
        onPress={() => preview(station, "walking")}
        variant={status === "ok" ? "primary" : "secondary"}
      />

      <View style={styles.section}>
        <Text style={styles.sectionLabel}>Je rit</Text>
        <View style={styles.row}>
          <Button
            label="Fiets genomen"
            variant="secondary"
            onPress={() => checkin("pickup")}
            loading={busy === "pickup"}
            disabled={busy !== null || !canSave}
            style={styles.flex}
          />
          <Button
            label="Fiets gezet"
            variant="secondary"
            onPress={() => checkin("dropoff")}
            loading={busy === "dropoff"}
            disabled={busy !== null || !canSave}
            style={styles.flex}
          />
        </View>
        <Text style={styles.caption}>
          {message ??
            (canSave ? "Telt mee in je voortgang." : "Log in om je ritten bij te houden.")}
        </Text>
      </View>
    </BottomSheetScrollView>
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

  body: { paddingHorizontal: 16, paddingBottom: 40, gap: 16 },
  stats: { flexDirection: "row", gap: 8 },
  stat: {
    flex: 1,
    borderRadius: radius.m,
    padding: 14,
    gap: 0,
    backgroundColor: colors.fill,
  },
  statNumber: { ...type.figure, color: colors.black },
  statLabel: { ...type.headline, color: colors.black },
  capacity: { gap: 8 },
  caption: { ...type.footnote, color: colors.text2 },

  alt: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    padding: 14,
    borderRadius: radius.m,
    backgroundColor: colors.black,
  },
  altPressed: { opacity: 0.85 },
  altText: { flex: 1, gap: 2 },
  altKicker: { ...type.footnote, color: colors.white, opacity: 0.7 },
  altName: { ...type.headline, color: colors.white },
  altRight: { alignItems: "flex-end" },
  altCount: { ...type.title2, color: colors.white },
  altMeta: { ...type.footnote, color: colors.white, opacity: 0.7 },

  section: { gap: 8, marginTop: 4 },
  sectionLabel: {
    ...type.label,
    color: colors.text2,
    textTransform: "uppercase",
  },
  row: { flexDirection: "row", gap: 8 },
  flex: { flex: 1, paddingHorizontal: 8 },
});
