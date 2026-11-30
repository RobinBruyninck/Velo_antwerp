import { StyleSheet, Text, View } from "react-native";

import { colors, radius, space, type } from "@/constants/theme";

const DAYS = ["Ma", "Di", "Wo", "Do", "Vr", "Za", "Zo"];
const DAY_NAMES = ["maandag", "dinsdag", "woensdag", "donderdag", "vrijdag", "zaterdag", "zondag"];
const PLOT = 72;

/**
 * Rides per day for the last 7 days, today last. One series, so no legend: the title names it.
 * A neon card with black bars (neon bars on white would be too faint), rounded tops on a
 * baseline, a value above each day with rides.
 */
export function WeekChart({ week, weekdays }: { week: number[]; weekdays: number[] }) {
  const max = Math.max(1, ...week);
  const total = week.reduce((a, n) => a + n, 0);
  const summary = week
    .map((n, i) => `${i === week.length - 1 ? "vandaag" : DAY_NAMES[weekdays[i]]} ${n}`)
    .join(", ");

  return (
    <View
      style={styles.card}
      accessible
      accessibilityLabel={`Laatste 7 dagen, ${total} ritten: ${summary}`}
    >
      <View style={styles.head}>
        <Text style={styles.title}>Laatste 7 dagen</Text>
        <Text style={styles.total}>
          {total} {total === 1 ? "rit" : "ritten"}
        </Text>
      </View>
      <View style={styles.plot}>
        {week.map((n, i) => (
          <View key={i} style={styles.column}>
            {n > 0 ? <Text style={styles.value}>{n}</Text> : null}
            <View
              style={[
                styles.bar,
                n > 0 ? { height: Math.max(6, (n / max) * PLOT) } : styles.barEmpty,
              ]}
            />
          </View>
        ))}
      </View>
      <View style={styles.baseline} />
      <View style={styles.days}>
        {week.map((_, i) => {
          const today = i === week.length - 1;
          return (
            <Text key={i} style={[styles.day, today && styles.dayToday]}>
              {today ? "Nu" : DAYS[weekdays[i]]}
            </Text>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { padding: space.l, borderRadius: radius.m, backgroundColor: colors.neon, gap: space.s },
  head: { flexDirection: "row", justifyContent: "space-between", alignItems: "baseline" },
  title: { ...type.headline, color: colors.black },
  total: { ...type.callout, color: colors.black },
  plot: { height: PLOT + 22, flexDirection: "row", alignItems: "flex-end", marginTop: space.xs },
  column: { flex: 1, alignItems: "center", justifyContent: "flex-end", gap: 2 },
  value: {
    ...type.footnote,
    color: colors.black,
    fontWeight: "600",
    fontVariant: ["tabular-nums"],
  },
  bar: {
    width: 18,
    backgroundColor: colors.black,
    borderTopLeftRadius: 4,
    borderTopRightRadius: 4,
  },
  barEmpty: { height: 2, backgroundColor: "rgba(0,0,0,0.25)" },
  baseline: { height: StyleSheet.hairlineWidth, backgroundColor: "rgba(0,0,0,0.35)" },
  days: { flexDirection: "row" },
  day: { ...type.footnote, flex: 1, textAlign: "center", color: colors.black },
  dayToday: { fontWeight: "700" },
});
