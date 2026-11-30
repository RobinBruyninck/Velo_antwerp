import { router, type Href } from "expo-router";
import { SymbolView } from "expo-symbols";
import { Pressable, StyleSheet, Text, View } from "react-native";

import { colors, radius, space, type } from "@/constants/theme";
import { tick } from "@/lib/haptics";
import { passOption, timeLeft } from "@/lib/passes";
import { usePass } from "@/providers/pass-provider";

/** Your pass in one row: neon when valid, grey with "Kopen" when you have none. Opens the shop. */
export function PassStatus() {
  const { pass } = usePass();
  const option = pass ? passOption(pass.type) : null;

  return (
    <Pressable
      onPress={() => {
        tick();
        router.push("/passes" as Href);
      }}
      style={({ pressed }) => [
        styles.row,
        pass ? styles.valid : styles.none,
        pressed && styles.pressed,
      ]}
      accessibilityRole="button"
      accessibilityLabel={
        pass && option
          ? `${option.name}, ${timeLeft(pass.validUntil)} geldig`
          : "Geen pas. Pas kopen"
      }
    >
      <View style={[styles.icon, pass ? styles.iconValid : styles.iconNone]}>
        <SymbolView
          name={option?.icon ?? "ticket.fill"}
          tintColor={pass ? colors.neon : colors.black}
          size={18}
          weight="semibold"
        />
      </View>
      <View style={styles.flex}>
        <Text style={styles.title}>{option ? option.name : "Geen pas"}</Text>
        <Text style={styles.sub}>
          {pass ? `${timeLeft(pass.validUntil)} geldig` : "Dagpas, weekpas of jaarkaart"}
        </Text>
      </View>
      <Text style={styles.action}>{pass ? "Bekijk" : "Kopen"}</Text>
      <SymbolView name="chevron.right" tintColor={colors.black} size={13} weight="semibold" />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: space.m,
    minHeight: 64,
    paddingHorizontal: space.l,
    borderRadius: radius.m,
  },
  valid: { backgroundColor: colors.neon },
  none: { backgroundColor: colors.fill },
  pressed: { opacity: 0.85 },
  flex: { flex: 1 },
  icon: {
    width: 36,
    height: 36,
    borderRadius: radius.s,
    alignItems: "center",
    justifyContent: "center",
  },
  iconValid: { backgroundColor: colors.black },
  iconNone: { backgroundColor: colors.neon },
  title: { ...type.headline, color: colors.black },
  sub: { ...type.callout, color: colors.black },
  action: { ...type.headline, color: colors.black },
});
