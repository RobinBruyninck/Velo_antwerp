import { StyleSheet, Text, View } from "react-native";

import { StatusDot } from "@/components/status-dot";
import { colors, space, type } from "@/constants/theme";
import type { Status } from "@/lib/stations";

const ITEMS: { status: Status; label: string }[] = [
  { status: "ok", label: "Fietsen en plaatsen" },
  { status: "empty", label: "Leeg" },
  { status: "full", label: "Vol" },
];

/** What the dots on the map mean. */
export function MapLegend() {
  return (
    <View
      style={styles.row}
      accessible
      accessibilityLabel="Half gevuld: fietsen en plaatsen. Open: leeg, geen fietsen. Zwart: vol, geen plaatsen."
    >
      {ITEMS.map((item) => (
        <View key={item.status} style={styles.item}>
          <StatusDot status={item.status} size={16} />
          <Text style={styles.text}>{item.label}</Text>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    columnGap: space.l,
    rowGap: space.xs,
    minHeight: 28,
  },
  item: { flexDirection: "row", alignItems: "center", gap: space.s - 2 },
  text: { ...type.callout, color: colors.black },
});
