import { Pressable, StyleSheet, Text, View } from "react-native";

import { StatusDot } from "@/components/status-dot";
import { colors, radius, space, type } from "@/constants/theme";
import type { Station } from "@/lib/citybikes";
import { formatDistance, walkMinutes } from "@/lib/geo";
import { bikesLabel, slotsLabel, STATUS_LABEL, statusFor } from "@/lib/stations";

type Props = {
  station: Station;
  distance?: number;
  onPress: () => void;
  /** Highlight as the best pick: neon label above the name. */
  highlight?: string;
};

/** One station per row: the same dot as on the map, both numbers, how far. */
export function StationListItem({ station, distance, onPress, highlight }: Props) {
  const status = statusFor(station);
  const counts =
    status === "closed"
      ? "Gesloten"
      : `${bikesLabel(station.freeBikes)} · ${slotsLabel(station.emptySlots)}`;

  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [styles.row, pressed && styles.pressed]}
      accessibilityRole="button"
      accessibilityLabel={`${station.name}, ${STATUS_LABEL[status]}, ${counts}${
        distance !== undefined ? `, ${formatDistance(distance)}` : ""
      }`}
    >
      <View style={styles.dot}>
        <StatusDot status={status} size={22} />
      </View>
      <View style={styles.text}>
        {highlight ? (
          <View style={styles.kicker}>
            <Text style={styles.kickerText}>{highlight}</Text>
          </View>
        ) : null}
        <Text style={styles.name} numberOfLines={1}>
          {station.name}
        </Text>
        <Text style={styles.counts} numberOfLines={1}>
          {status === "empty" || status === "full" ? (
            <Text style={styles.flag}>{STATUS_LABEL[status]} · </Text>
          ) : null}
          {counts}
        </Text>
      </View>
      {distance !== undefined ? (
        <View style={styles.right}>
          <Text style={styles.minutes}>{walkMinutes(distance)} min</Text>
          <Text style={styles.meters}>{formatDistance(distance)}</Text>
        </View>
      ) : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: space.m,
    paddingHorizontal: space.l,
    paddingVertical: space.m,
    minHeight: 72,
  },
  pressed: { backgroundColor: colors.fill },
  dot: { width: 28, alignItems: "center" },
  text: { flex: 1, gap: 2 },
  kicker: {
    alignSelf: "flex-start",
    paddingHorizontal: space.s,
    paddingVertical: 2,
    marginBottom: 2,
    borderRadius: radius.s,
    backgroundColor: colors.neon,
  },
  kickerText: { ...type.label, color: colors.black },
  name: { ...type.headline, color: colors.black },
  counts: { ...type.callout, color: colors.text2 },
  flag: { fontWeight: "600", color: colors.black },
  right: { alignItems: "flex-end" },
  minutes: { ...type.headline, color: colors.black },
  meters: { ...type.footnote, color: colors.text2 },
});
