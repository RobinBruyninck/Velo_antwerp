import { Pressable, StyleSheet, Text, View } from "react-native";

import { colors, fonts, TOUCH } from "@/constants/theme";
import { useMode, type Mode } from "@/providers/mode-provider";

const OPTIONS: { value: Mode; label: string }[] = [
  { value: "bike", label: "Fiets" },
  { value: "slot", label: "Plaats" },
];

export function ModeToggle() {
  const { mode, setMode } = useMode();
  return (
    <View style={styles.wrap} accessibilityRole="tablist">
      {OPTIONS.map((o) => {
        const active = o.value === mode;
        return (
          <Pressable
            key={o.value}
            onPress={() => setMode(o.value)}
            style={[styles.option, active && styles.active]}
            accessibilityRole="tab"
            accessibilityState={{ selected: active }}
          >
            <Text style={[styles.label, active && styles.activeLabel]}>{o.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    flexDirection: "row",
    borderWidth: 1.5,
    borderColor: colors.white,
    backgroundColor: colors.black,
  },
  option: { flex: 1, minHeight: TOUCH, alignItems: "center", justifyContent: "center" },
  active: { backgroundColor: colors.neon },
  label: { color: colors.white, fontFamily: fonts.bold, fontSize: 16 },
  activeLabel: { color: colors.black },
});
