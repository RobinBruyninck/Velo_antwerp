import { StyleSheet, View } from "react-native";

import { colors } from "@/constants/theme";
import type { Status } from "@/lib/stations";

type Props = { status: Status; size?: number; selected?: boolean };

/**
 * A station as a dot that fills up with bikes, same on the map, in the list and in the legend:
 * open ring = empty, half black = bikes and places, full black = full, faded = closed.
 */
export function StatusDot({ status, size = 16, selected = false }: Props) {
  const ring = Math.max(2, Math.round(size / 8));
  return (
    <View
      style={[
        styles.dot,
        {
          width: size,
          height: size,
          borderRadius: size / 2,
          borderWidth: ring,
        },
        status === "full" && styles.full,
        status === "closed" && styles.closed,
        selected && styles.selected,
      ]}
    >
      {status === "ok" && !selected ? (
        <View style={[styles.half, { height: (size - ring * 2) / 2 }]} />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  dot: {
    backgroundColor: colors.white,
    borderColor: colors.black,
    overflow: "hidden",
    justifyContent: "flex-end",
  },
  half: { width: "100%", backgroundColor: colors.black },
  full: { backgroundColor: colors.black },
  closed: { backgroundColor: colors.fill, borderColor: colors.text3 },
  selected: { backgroundColor: colors.neon, borderColor: colors.black },
});
