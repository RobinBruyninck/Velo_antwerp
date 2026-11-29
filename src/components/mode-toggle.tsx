import { Pressable, StyleSheet, Text, View } from "react-native";

import { colors, radius, TOUCH, type } from "@/constants/theme";
import { tick } from "@/lib/haptics";
import { useMode, type Mode } from "@/providers/mode-provider";

const OPTIONS: { value: Mode; label: string }[] = [
  { value: "bike", label: "Fiets nemen" },
  { value: "slot", label: "Fiets terugzetten" },
];

/** The one switch that drives the whole app: what are you looking for? */
export function ModeToggle({ onChange }: { onChange?: (m: Mode) => void }) {
  const { mode, setMode } = useMode();
  return (
    <View style={styles.track} accessibilityRole="tablist">
      {OPTIONS.map((o) => {
        const active = o.value === mode;
        return (
          <Pressable
            key={o.value}
            onPress={() => {
              if (o.value === mode) return;
              tick();
              setMode(o.value);
              onChange?.(o.value);
            }}
            style={[styles.option, active && styles.active]}
            accessibilityRole="tab"
            accessibilityState={{ selected: active }}
          >
            <Text style={[styles.label, active && styles.activeLabel]} numberOfLines={1}>
              {o.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  track: {
    flexDirection: "row",
    backgroundColor: colors.fill,
    borderRadius: radius.m,
    padding: 3,
  },
  option: {
    flex: 1,
    minHeight: TOUCH,
    borderRadius: radius.m - 3,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 6,
  },
  active: { backgroundColor: colors.black },
  label: { ...type.bodyStrong, color: colors.text2 },
  activeLabel: { color: colors.white },
});
