import { Link } from "expo-router";
import { Pressable, StyleSheet, Text, View } from "react-native";

import { colors, fonts } from "@/constants/theme";
import type { Station } from "@/lib/citybikes";
import { formatDistance } from "@/lib/geo";
import { countFor, unitFor } from "@/lib/stations";
import type { Mode } from "@/providers/mode-provider";

type Props = { station: Station; index: number; mode: Mode; distance?: number };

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
          <Text style={[styles.name, none && styles.dim]} numberOfLines={1}>
            {station.name}
          </Text>
          <Text style={styles.meta} numberOfLines={1}>
            {meta}
          </Text>
        </View>
        <View style={[styles.badge, none ? styles.badgeEmpty : styles.badgeFull]}>
          <Text style={[styles.count, !none && styles.countOnNeon]}>{count}</Text>
          <Text style={[styles.unit, !none && styles.countOnNeon]}>{unitFor(count, mode)}</Text>
        </View>
      </Pressable>
    </Link>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
    alignItems: "center",
    minHeight: 72,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: colors.line,
    gap: 12,
  },
  pressed: { opacity: 0.6 },
  index: { color: colors.neon, fontFamily: fonts.bold, fontSize: 16, width: 28 },
  text: { flex: 1 },
  name: { color: colors.white, fontFamily: fonts.bold, fontSize: 18, letterSpacing: -0.3 },
  dim: { color: colors.muted },
  meta: { color: colors.muted, fontFamily: fonts.medium, fontSize: 13, marginTop: 2 },
  badge: {
    minWidth: 64,
    paddingHorizontal: 8,
    paddingVertical: 4,
    alignItems: "center",
  },
  badgeFull: { backgroundColor: colors.neon },
  badgeEmpty: { borderWidth: 1.5, borderColor: colors.white },
  count: { color: colors.white, fontFamily: fonts.extraBold, fontSize: 24, lineHeight: 26 },
  unit: { color: colors.white, fontFamily: fonts.medium, fontSize: 12 },
  countOnNeon: { color: colors.black },
});
