import { StyleSheet, Text, View } from "react-native";

import { colors, fonts } from "@/constants/theme";

type Props = { kicker?: string; title: string; highlight?: string; right?: string };

/** Huge black title on neon; the highlighted word sits on a black block. */
export function ScreenTitle({ kicker, title, highlight, right }: Props) {
  return (
    <View>
      <View style={styles.top}>
        {kicker ? <Text style={styles.kicker}>{kicker}</Text> : <View />}
        {right ? <Text style={styles.right}>{right}</Text> : null}
      </View>
      <Text style={styles.title}>{title}</Text>
      {highlight ? (
        <View style={styles.block}>
          <Text style={[styles.title, styles.onBlack]}>{highlight}</Text>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  top: { flexDirection: "row", justifyContent: "space-between", marginBottom: 6 },
  kicker: {
    color: colors.black,
    fontFamily: fonts.bold,
    fontSize: 13,
    letterSpacing: 0.5,
    textTransform: "uppercase",
    maxWidth: "70%",
  },
  right: { color: colors.black, fontFamily: fonts.bold, fontSize: 13, letterSpacing: 0.5 },
  title: {
    color: colors.black,
    fontFamily: fonts.extraBold,
    fontSize: 52,
    lineHeight: 54,
    letterSpacing: -2,
  },
  block: { alignSelf: "flex-start", backgroundColor: colors.black, paddingHorizontal: 8 },
  onBlack: { color: colors.neon },
});
