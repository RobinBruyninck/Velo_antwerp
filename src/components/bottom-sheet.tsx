import { useEffect, useRef, type ReactNode } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { GestureDetector, usePanGesture } from "react-native-gesture-handler";
import Animated, {
  clamp,
  SnappySpringConfig,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSpring,
  withTiming,
} from "react-native-reanimated";
import { scheduleOnRN } from "react-native-worklets";

import { colors, radius } from "@/constants/theme";
import { bump } from "@/lib/haptics";

type Props = {
  /** Sheet heights in points, smallest first. */
  snapPoints: number[];
  index: number;
  onIndexChange: (index: number) => void;
  /** Draggable top part (handle is added automatically). */
  header: ReactNode;
  /** Scrollable content below the header. */
  children: ReactNode;
  /** Rendered just above the sheet's top edge, on the right; moves with the sheet. */
  accessory?: ReactNode;
};

/**
 * Map-first bottom sheet. Drag the header to move it; it springs to the
 * nearest snap point, taking the fling speed into account.
 */
export function BottomSheet({ snapPoints, index, onIndexChange, header, children, accessory }: Props) {
  const reduceMotion = useReducedMotion();
  const height = useSharedValue(snapPoints[index]);
  const startHeight = useSharedValue(0);
  const points = useSharedValue(snapPoints);

  useEffect(() => {
    points.set(snapPoints);
    const target = snapPoints[Math.min(index, snapPoints.length - 1)];
    height.set(reduceMotion ? withTiming(target, { duration: 0 }) : withSpring(target, SnappySpringConfig));
  }, [index, snapPoints, points, height, reduceMotion]);

  // The gesture may keep its first config: read the latest callback through a ref.
  const onIndexChangeRef = useRef(onIndexChange);
  useEffect(() => {
    onIndexChangeRef.current = onIndexChange;
  }, [onIndexChange]);

  function settle(next: number) {
    bump();
    onIndexChangeRef.current(next);
  }

  const pan = usePanGesture({
    activeOffsetY: [-6, 6],
    onBegin: () => {
      "worklet";
      startHeight.set(height.get());
    },
    onUpdate: (e) => {
      "worklet";
      const p = points.get();
      const min = p[0];
      const max = p[p.length - 1];
      const raw = startHeight.get() - e.translationY;
      // Rubber band past the ends.
      const over = raw > max ? (raw - max) * 0.25 : raw < min ? (raw - min) * 0.25 : 0;
      height.set(clamp(raw, min, max) + over);
    },
    onDeactivate: (e) => {
      "worklet";
      const p = points.get();
      const projected = height.get() - e.velocityY * 0.15;
      let best = 0;
      for (let i = 1; i < p.length; i++) {
        if (Math.abs(p[i] - projected) < Math.abs(p[best] - projected)) best = i;
      }
      height.set(withSpring(p[best], SnappySpringConfig));
      scheduleOnRN(settle, best);
    },
  });

  const animated = useAnimatedStyle(() => ({ height: height.get() }));

  function cycle() {
    const next = index < snapPoints.length - 1 ? index + 1 : 0;
    settle(next);
  }

  return (
    <Animated.View style={[styles.sheet, animated]}>
      {accessory ? (
        <View style={styles.accessory} pointerEvents="box-none">
          {accessory}
        </View>
      ) : null}
      <GestureDetector gesture={pan}>
        <View style={styles.header}>
          <Pressable
            onPress={cycle}
            style={styles.handleHit}
            accessibilityRole="adjustable"
            accessibilityLabel="Paneel groter of kleiner maken"
            accessibilityHint="Sleep omhoog of omlaag, of tik om te wisselen"
          >
            <View style={styles.handle} />
          </Pressable>
          {header}
        </View>
      </GestureDetector>
      <View style={styles.body}>{children}</View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  sheet: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: colors.white,
    borderTopLeftRadius: radius.sheet,
    borderTopRightRadius: radius.sheet,
    shadowColor: colors.black,
    shadowOpacity: 0.12,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: -2 },
    elevation: 12,
  },
  accessory: { position: "absolute", right: 16, top: -68 },
  header: { paddingHorizontal: 16, paddingBottom: 12 },
  handleHit: { alignSelf: "center", paddingVertical: 8, paddingHorizontal: 40 },
  handle: { width: 40, height: 5, borderRadius: 3, backgroundColor: colors.fillStrong },
  body: { flex: 1, overflow: "hidden" },
});
