import { StyleSheet, View } from "react-native";

import { colors } from "@/constants/theme";

type Props = {
  bikes: number;
  capacity: number;
  /** Size of one block in points. */
  size?: number;
  columns?: number;
};

/** One block per dock: filled neon = bike, white outline = free place. */
export function PixelGrid({ bikes, capacity, size = 16, columns = 12 }: Props) {
  const gap = Math.max(2, Math.round(size / 4));
  return (
    <View
      style={[styles.grid, { gap, width: columns * size + (columns - 1) * gap }]}
      accessibilityLabel={`${bikes} fietsen, ${capacity - bikes} vrije plaatsen`}
    >
      {Array.from({ length: capacity }, (_, i) => (
        <View
          key={i}
          style={[
            { width: size, height: size },
            i < bikes ? styles.bike : styles.slot,
          ]}
        />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  grid: { flexDirection: "row", flexWrap: "wrap" },
  bike: { backgroundColor: colors.neon },
  slot: { borderWidth: 1.5, borderColor: colors.white },
});
