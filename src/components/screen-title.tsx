import { StyleSheet, Text, View } from "react-native";

import { colors, fonts } from "@/constants/theme";

type Props = { kicker?: string; title: string; highlight?: string };

/** Big bold title; the highlighted word sits on a neon block. */
export function ScreenTitle({ kicker, title, highlight }: Props) {
  return (
    <View>
      {kicker ? <Text style={styles.kicker}>{kicker}</Text> : null}
      <Text style={styles.title}>{title}</Text>
      {highlight ? (
        <View style={styles.block}>
          <Text style={[styles.title, styles.onNeon]}>{highlight}</Text>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  kicker: {
    color: colors.muted,
    fontFamily: fonts.bold,
    fontSize: 13,
    letterSpacing: 1,
    textTransform: "uppercase",
    marginBottom: 4,
  },
  title: {
    color: colors.white,
    fontFamily: fonts.extraBold,
    fontSize: 44,
    lineHeight: 46,
    letterSpacing: -1.5,
  },
  block: { alignSelf: "flex-start", backgroundColor: colors.neon, paddingHorizontal: 6 },
  onNeon: { color: colors.black },
});
