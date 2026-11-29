import { useEffect } from "react";
import { StyleSheet, View } from "react-native";
import Animated, {
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withTiming,
} from "react-native-reanimated";

import { colors, radius } from "@/constants/theme";

/** Placeholder rows in the shape of the station list, so the sheet is never empty. */
export function ListSkeleton({ rows = 5 }: { rows?: number }) {
  const reduceMotion = useReducedMotion();
  const pulse = useSharedValue(1);

  useEffect(() => {
    if (!reduceMotion) pulse.set(withRepeat(withTiming(0.45, { duration: 700 }), -1, true));
  }, [pulse, reduceMotion]);

  const animated = useAnimatedStyle(() => ({ opacity: pulse.get() }));

  return (
    <Animated.View
      style={animated}
      accessible
      accessibilityLabel="Stations laden"
      accessibilityRole="progressbar"
    >
      {Array.from({ length: rows }, (_, i) => (
        <View key={i} style={styles.row}>
          <View style={styles.badge} />
          <View style={styles.lines}>
            <View style={[styles.line, { width: `${70 - i * 7}%` }]} />
            <View style={[styles.line, styles.short]} />
          </View>
        </View>
      ))}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center", gap: 14, padding: 16 },
  badge: { width: 48, height: 48, borderRadius: radius.s, backgroundColor: colors.fillStrong },
  lines: { flex: 1, gap: 8 },
  line: { height: 14, borderRadius: 4, backgroundColor: colors.fillStrong },
  short: { width: "35%", backgroundColor: colors.fill },
});
