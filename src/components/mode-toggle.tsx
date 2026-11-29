import { Pressable, StyleSheet, Text, View } from "react-native";

import { colors, fonts, TOUCH } from "@/constants/theme";
import { useMode, type Mode } from "@/providers/mode-provider";

const OPTIONS: { value: Mode; label: string }[] = [
  { value: "bike", label: "Fiets" },
  { value: "slot", label: "Plaats" },
];

/** Bike / place switch, drawn on neon: active option is a black block. */
export function ModeToggle({ onChange }: { onChange?: (m: Mode) => void }) {
  const { mode, setMode } = useMode();
  return (
    <View style={styles.wrap} accessibilityRole="tablist">
      {OPTIONS.map((o) => {
        const active = o.value === mode;
        return (
          <Pressable
            key={o.value}
            onPress={() => {
              setMode(o.value);
              onChange?.(o.value);
            }}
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
    borderWidth: 2,
    borderColor: colors.black,
    backgroundColor: colors.neon,
  },
  option: { flex: 1, minHeight: TOUCH, alignItems: "center", justifyContent: "center" },
  active: { backgroundColor: colors.black },
  label: { color: colors.black, fontFamily: fonts.bold, fontSize: 16 },
  activeLabel: { color: colors.neon },
});
