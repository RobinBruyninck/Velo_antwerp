import { useState } from "react";
import { View } from "react-native";

import { colors } from "@/constants/theme";

type Props = { bikes: number; capacity: number };

/**
 * Capacity as a row of docks: black block = bike, outlined block = free place.
 * Blocks size themselves to fill the available width.
 */
export function CapacityBar({ bikes, capacity }: Props) {
  const [width, setWidth] = useState(0);
  const gap = 3;
  const size = capacity ? Math.max(4, (width - gap * (capacity - 1)) / capacity) : 0;
  return (
    <View
      onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
      style={{ flexDirection: "row", gap, height: Math.min(size * 2.2, 28) }}
      accessibilityLabel={`${bikes} fietsen en ${capacity - bikes} vrije plaatsen van ${capacity}`}
    >
      {width > 0 &&
        Array.from({ length: capacity }, (_, i) => (
          <View
            key={i}
            style={
              i < bikes
                ? { width: size, backgroundColor: colors.black, borderRadius: 1.5 }
                : {
                    width: size,
                    borderWidth: 1.5,
                    borderColor: colors.fillStrong,
                    borderRadius: 1.5,
                  }
            }
          />
        ))}
    </View>
  );
}
