import { Pressable, StyleSheet, Text, View } from "react-native";

import { AvailabilityBadge } from "@/components/availability-badge";
import { colors, type } from "@/constants/theme";
import type { Station } from "@/lib/citybikes";
import { formatDistance, walkMinutes } from "@/lib/geo";
import { countFor, levelFor, unitFor } from "@/lib/stations";
import type { Mode } from "@/providers/mode-provider";

type Props = {
  station: Station;
  mode: Mode;
  distance?: number;
  onPress: () => void;
  /** Highlight as the best pick: neon badge. */
  highlight?: string;
};

/** One decision per row: how many, how far. */
export function StationListItem({ station, mode, distance, onPress, highlight }: Props) {
  const count = countFor(station, mode);
  // The number that counts, always with its unit: "7 fietsen" or "3 vrije plaatsen".
  const what = station.isOpen
    ? `${count} ${mode === "bike" ? unitFor(count, mode) : count === 1 ? "vrije plaats" : "vrije plaatsen"}`
    : "Gesloten";
  // Walking time only when you walk there (to take a bike). Returning one, you cycle.
  const away =
    distance === undefined
      ? null
      : mode === "bike"
        ? `${walkMinutes(distance)} min · ${formatDistance(distance)}`
        : formatDistance(distance);

  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [styles.row, pressed && styles.pressed]}
      accessibilityRole="button"
      accessibilityLabel={`${station.name}, ${what}${away ? `, ${away}` : ""}`}
    >
      {highlight ? (
        <View style={styles.neon}>
          <Text style={styles.neonCount}>{count}</Text>
        </View>
      ) : (
        <AvailabilityBadge
          count={count}
          level={levelFor(station, mode)}
          closed={!station.isOpen}
        />
      )}
      <View style={styles.text}>
        {highlight ? <Text style={styles.kicker}>{highlight}</Text> : null}
        <Text style={styles.name} numberOfLines={1}>
          {station.name}
        </Text>
        <Text style={styles.meta} numberOfLines={1}>
          <Text style={[styles.what, count === 0 && styles.whatEmpty]}>{what}</Text>
          {away ? ` · ${away}` : ""}
        </Text>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    paddingHorizontal: 16,
    paddingVertical: 12,
    minHeight: 72,
  },
  pressed: { backgroundColor: colors.fill },
  neon: {
    width: 48,
    height: 48,
    borderRadius: 6,
    backgroundColor: colors.neon,
    alignItems: "center",
    justifyContent: "center",
  },
  neonCount: { ...type.title1, fontSize: 20, color: colors.black },
  text: { flex: 1, gap: 2 },
  kicker: { ...type.label, color: colors.black },
  name: { ...type.headline, color: colors.black },
  meta: { ...type.callout, color: colors.text2 },
  what: { fontWeight: "600", color: colors.black },
  whatEmpty: { color: colors.text2 },
});
