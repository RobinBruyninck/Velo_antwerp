import { useState } from "react";
import { View, type ViewStyle } from "react-native";

type Props = {
  color: string;
  /** "bottom": blocks grow up from the bottom edge. "top": they hang from the top. */
  side: "top" | "bottom";
  cell?: number;
  rows?: number;
  seed?: number;
  style?: ViewStyle;
};

/** Small deterministic pseudo-random number in [0, 1). */
function rand(a: number, b: number, seed: number) {
  const x = Math.sin(a * 127.1 + b * 311.7 + seed * 74.7) * 43758.5453;
  return x - Math.floor(x);
}

/**
 * A ragged edge of square blocks, like the pixel transitions in the moodboard.
 * The row against the edge is solid; further rows thin out.
 */
export function PixelEdge({ color, side, cell = 22, rows = 3, seed = 1, style }: Props) {
  const [width, setWidth] = useState(0);
  const cols = Math.ceil(width / cell);
  const blocks: { c: number; r: number }[] = [];
  for (let r = 0; r < rows; r++) {
    // r = 0 is the row against the edge.
    const chance = r === 0 ? 1 : 0.55 / r;
    for (let c = 0; c < cols; c++) {
      if (rand(c, r, seed) < chance) blocks.push({ c, r });
    }
  }
  return (
    <View
      pointerEvents="none"
      onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
      style={[
        { position: "absolute", left: 0, right: 0, height: cell * rows },
        side === "bottom" ? { bottom: 0 } : { top: 0 },
        style,
      ]}
    >
      {blocks.map(({ c, r }) => (
        <View
          key={`${c}-${r}`}
          style={{
            position: "absolute",
            left: c * cell,
            width: cell,
            height: cell,
            backgroundColor: color,
            ...(side === "bottom" ? { bottom: r * cell } : { top: r * cell }),
          }}
        />
      ))}
    </View>
  );
}
