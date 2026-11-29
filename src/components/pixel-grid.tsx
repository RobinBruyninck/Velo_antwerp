import { View } from "react-native";

import { colors } from "@/constants/theme";

type Props = {
  bikes: number;
  capacity: number;
  /** Size of one block in points. */
  size?: number;
  columns?: number;
  /** "neon": drawn on neon (black blocks). "dark": drawn on black (neon blocks). */
  tone?: "neon" | "dark";
};

/** One block per dock: filled = bike, outline = free place. */
export function PixelGrid({ bikes, capacity, size = 16, columns = 12, tone = "neon" }: Props) {
  const gap = Math.max(2, Math.round(size / 4));
  const ink = tone === "neon" ? colors.black : colors.neon;
  const outline = tone === "neon" ? colors.black : colors.white;
  return (
    <View
      style={{
        flexDirection: "row",
        flexWrap: "wrap",
        gap,
        width: columns * size + (columns - 1) * gap,
      }}
      accessibilityLabel={`${bikes} fietsen, ${capacity - bikes} vrije plaatsen`}
    >
      {Array.from({ length: capacity }, (_, i) => (
        <View
          key={i}
          style={
            i < bikes
              ? { width: size, height: size, backgroundColor: ink }
              : { width: size, height: size, borderWidth: 1.5, borderColor: outline }
          }
        />
      ))}
    </View>
  );
}
