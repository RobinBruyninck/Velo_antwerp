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
  const other = mode === "bike" ? station.emptySlots : station.freeBikes;
  const otherUnit = mode === "bike" ? (other === 1 ? "plaats" : "plaatsen") : other === 1 ? "fiets" : "fietsen";
  const meta = [
    distance !== undefined ? `${walkMinutes(distance)} min` : null,
    distance !== undefined ? formatDistance(distance) : null,
    station.isOpen ? null : "Gesloten",
  ]
    .filter(Boolean)
    .join(" · ");

  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [styles.row, pressed && styles.pressed]}
      accessibilityRole="button"
      accessibilityLabel={`${station.name}, ${count} ${unitFor(count, mode)}${meta ? `, ${meta}` : ""}`}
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
          {meta || `N° ${station.number}`}
        </Text>
      </View>
      <View style={styles.right}>
        <Text style={styles.otherCount}>{other}</Text>
        <Text style={styles.otherUnit}>{otherUnit}</Text>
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
  meta: { ...type.footnote, color: colors.text2, fontSize: 14 },
  right: { alignItems: "flex-end", minWidth: 56 },
  otherCount: { ...type.headline, color: colors.text2 },
  otherUnit: { ...type.footnote, color: colors.text3 },
});
