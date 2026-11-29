import { Link } from "expo-router";
import { Pressable, StyleSheet, Text, View } from "react-native";

import { colors, fonts } from "@/constants/theme";
import type { Station } from "@/lib/citybikes";
import { formatDistance } from "@/lib/geo";
import { countFor, unitFor } from "@/lib/stations";
import type { Mode } from "@/providers/mode-provider";

type Props = { station: Station; index: number; mode: Mode; distance?: number };

/** Numbered item on neon, like "01 Millenium Cosmo" in the moodboard. */
export function StationRow({ station, index, mode, distance }: Props) {
  const count = countFor(station, mode);
  const none = count === 0 || !station.isOpen;
  const meta = [
    `N° ${station.number}`,
    distance !== undefined ? formatDistance(distance) : null,
    station.isOpen ? null : "Gesloten",
  ]
    .filter(Boolean)
    .join(" · ");

  return (
    <Link href={{ pathname: "/station/[id]", params: { id: station.id } }} asChild>
      <Pressable style={({ pressed }) => [styles.row, pressed && styles.pressed]}>
        <Text style={styles.index}>{String(index + 1).padStart(2, "0")}</Text>
        <View style={styles.text}>
          <Text style={[styles.name, none && styles.dim]} numberOfLines={2}>
            {station.name}
          </Text>
          <Text style={styles.meta} numberOfLines={1}>
            {meta}
          </Text>
        </View>
        <View style={[styles.badge, none ? styles.badgeEmpty : styles.badgeFull]}>
          <Text style={[styles.count, !none && styles.onBlack]}>{count}</Text>
          <Text style={[styles.unit, !none && styles.onBlack]}>{unitFor(count, mode)}</Text>
        </View>
      </Pressable>
    </Link>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
    alignItems: "center",
    minHeight: 80,
    paddingVertical: 14,
    borderTopWidth: 2,
    borderTopColor: colors.black,
    gap: 12,
  },
  pressed: { opacity: 0.5 },
  index: { color: colors.black, fontFamily: fonts.extraBold, fontSize: 16, width: 28 },
  text: { flex: 1 },
  name: { color: colors.black, fontFamily: fonts.extraBold, fontSize: 22, lineHeight: 24, letterSpacing: -0.6 },
  dim: { color: colors.muted },
  meta: { color: colors.muted, fontFamily: fonts.medium, fontSize: 13, marginTop: 4 },
  badge: { minWidth: 68, paddingHorizontal: 8, paddingVertical: 6, alignItems: "center" },
  badgeFull: { backgroundColor: colors.black },
  badgeEmpty: { borderWidth: 2, borderColor: colors.black },
  count: { color: colors.black, fontFamily: fonts.extraBold, fontSize: 26, lineHeight: 28 },
  unit: { color: colors.black, fontFamily: fonts.medium, fontSize: 12 },
  onBlack: { color: colors.neon },
});
