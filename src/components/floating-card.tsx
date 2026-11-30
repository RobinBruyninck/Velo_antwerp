import type { ReactNode } from "react";
import { StyleSheet, type LayoutChangeEvent, type ViewStyle } from "react-native";
import Animated, { FadeInDown, FadeOutDown } from "react-native-reanimated";

import { colors, floating, space } from "@/constants/theme";

/**
 * White card floating over the map, just above the tab bar. One card at a time:
 * nearby stations, a station, a route or a trip. Fades in from below when it changes.
 */
export function FloatingCard({
  children,
  bottom,
  onLayout,
  style,
  flush = false,
}: {
  children: ReactNode;
  /** Distance from the bottom of the screen (tab bar and home indicator). */
  bottom: number;
  onLayout?: (e: LayoutChangeEvent) => void;
  style?: ViewStyle;
  /** No inner padding: for content that scrolls sideways edge to edge. */
  flush?: boolean;
}) {
  return (
    <Animated.View
      entering={FadeInDown.duration(220)}
      exiting={FadeOutDown.duration(150)}
      onLayout={onLayout}
      style={[styles.card, floating, !flush && styles.padded, { bottom }, style]}
    >
      {children}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  card: {
    position: "absolute",
    left: space.m,
    right: space.m,
    borderRadius: 20,
    backgroundColor: colors.white,
    overflow: "visible",
  },
  padded: { padding: space.l, gap: space.m },
});
