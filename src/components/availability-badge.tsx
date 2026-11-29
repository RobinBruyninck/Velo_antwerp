import { StyleSheet, Text, View } from "react-native";

import { colors, fonts, radius } from "@/constants/theme";
import type { Level } from "@/lib/stations";

type Props = { count: number; level: Level; closed?: boolean; size?: number };

/**
 * Same visual code as the map markers:
 * black = 3 or more, white with border = 1-2, faded = 0 or closed.
 */
export function AvailabilityBadge({ count, level, closed, size = 48 }: Props) {
  return (
    <View
      style={[
        styles.box,
        { width: size, height: size },
        level === "plenty" && styles.plenty,
        level === "few" && styles.few,
        level === "none" && styles.none,
      ]}
    >
      <Text
        style={[
          styles.count,
          { fontSize: size * 0.42 },
          level === "plenty" ? styles.onBlack : level === "none" ? styles.faded : null,
        ]}
      >
        {closed ? "×" : count}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  box: { borderRadius: radius.s, alignItems: "center", justifyContent: "center" },
  plenty: { backgroundColor: colors.black },
  few: { backgroundColor: colors.white, borderWidth: 2, borderColor: colors.black },
  none: { backgroundColor: colors.fill },
  count: { fontFamily: fonts.extraBold, color: colors.black, letterSpacing: -0.5 },
  onBlack: { color: colors.white },
  faded: { color: colors.text3 },
});
