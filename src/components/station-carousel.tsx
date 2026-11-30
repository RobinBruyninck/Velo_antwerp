import { SymbolView } from "expo-symbols";
import { useRef } from "react";
import {
  FlatList,
  Pressable,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
} from "react-native";

import { StatusDot } from "@/components/status-dot";
import { colors, radius, space, type } from "@/constants/theme";
import { formatDistance, walkMinutes } from "@/lib/geo";
import { tick } from "@/lib/haptics";
import { bikesLabel, slotsLabel, statusFor, type StationWithDistance } from "@/lib/stations";

const SIDE = space.m;

/**
 * Nearby stations as one card each, swiped sideways. The first one is the best pick.
 * Swiping tells the map which station to show; tapping opens it.
 */
export function StationCarousel({
  stations,
  firstLabel,
  showDistance,
  riding = false,
  onPeek,
  onOpen,
}: {
  stations: StationWithDistance[];
  /** Neon label on the first card, e.g. "Dichtstbij". */
  firstLabel: string;
  showDistance: boolean;
  /** Riding: free places count, otherwise bikes. */
  riding?: boolean;
  /** The card now in view changed. */
  onPeek: (station: StationWithDistance) => void;
  onOpen: (station: StationWithDistance) => void;
}) {
  const { width } = useWindowDimensions();
  const cardWidth = width - SIDE * 2;
  const current = useRef(0);

  function onSettle(e: NativeSyntheticEvent<NativeScrollEvent>) {
    const index = Math.round(e.nativeEvent.contentOffset.x / cardWidth);
    if (index === current.current || !stations[index]) return;
    current.current = index;
    tick();
    onPeek(stations[index]);
  }

  return (
    <FlatList
      data={stations}
      keyExtractor={(s) => s.id}
      horizontal
      pagingEnabled
      showsHorizontalScrollIndicator={false}
      onMomentumScrollEnd={onSettle}
      getItemLayout={(_, index) => ({ length: cardWidth, offset: cardWidth * index, index })}
      renderItem={({ item, index }) => {
        const status = statusFor(item);
        return (
          <Pressable
            onPress={() => onOpen(item)}
            style={({ pressed }) => [styles.item, { width: cardWidth }, pressed && styles.pressed]}
            accessibilityRole="button"
            accessibilityLabel={`${index === 0 ? `${firstLabel}, ` : ""}${item.name}, ${bikesLabel(item.freeBikes)}, ${slotsLabel(item.emptySlots)}${showDistance ? `, ${formatDistance(item.distance)}` : ""}. Station ${index + 1} van ${stations.length}`}
            accessibilityHint="Veeg opzij voor het volgende station"
          >
            <View style={styles.top}>
              {index === 0 ? (
                <View style={styles.kicker}>
                  <Text style={styles.kickerText}>{firstLabel}</Text>
                </View>
              ) : (
                <Text style={styles.count}>
                  {index + 1} / {stations.length}
                </Text>
              )}
              {showDistance ? (
                <Text style={styles.distance}>
                  {walkMinutes(item.distance)} min · {formatDistance(item.distance)}
                </Text>
              ) : null}
            </View>
            <View style={styles.main}>
              <StatusDot status={status} size={22} />
              <Text style={styles.name} numberOfLines={1}>
                {item.name}
              </Text>
              {/* The number that counts, in neon. */}
              <View style={styles.pill}>
                <Text style={styles.pillNumber}>{riding ? item.emptySlots : item.freeBikes}</Text>
                <SymbolView
                  name={riding ? "parkingsign" : "bicycle"}
                  tintColor={colors.black}
                  size={16}
                  weight="semibold"
                />
              </View>
            </View>
            <Text style={styles.counts} numberOfLines={1}>
              <Text style={styles.strong}>{bikesLabel(item.freeBikes)}</Text>
              {" · "}
              <Text style={styles.strong}>{slotsLabel(item.emptySlots)}</Text>
            </Text>
          </Pressable>
        );
      }}
    />
  );
}

const styles = StyleSheet.create({
  item: { padding: space.l, gap: space.s, borderRadius: 20 },
  pressed: { backgroundColor: colors.fill },
  top: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  kicker: {
    paddingHorizontal: space.s,
    paddingVertical: 2,
    borderRadius: radius.s,
    backgroundColor: colors.neon,
  },
  kickerText: { ...type.label, color: colors.black },
  count: { ...type.footnote, color: colors.text2, fontVariant: ["tabular-nums"] },
  distance: { ...type.callout, color: colors.text2 },
  main: { flexDirection: "row", alignItems: "center", gap: space.s + 2 },
  name: { ...type.title3, color: colors.black, flex: 1 },
  pill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    minHeight: 32,
    paddingHorizontal: space.s + 2,
    borderRadius: 16,
    backgroundColor: colors.neon,
  },
  pillNumber: { ...type.headline, color: colors.black, fontVariant: ["tabular-nums"] },
  counts: { ...type.callout, color: colors.text2 },
  strong: { color: colors.black, fontWeight: "600" },
});
