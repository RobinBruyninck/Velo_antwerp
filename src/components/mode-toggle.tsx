import { SegmentedControl } from "@expo/ui/community/segmented-control";
import { SymbolView } from "expo-symbols";
import { StyleSheet, Text, View } from "react-native";

import { colors, space, type } from "@/constants/theme";
import { tick } from "@/lib/haptics";
import { useMode, type Mode } from "@/providers/mode-provider";

const OPTIONS: { value: Mode; label: string }[] = [
  { value: "bike", label: "Fiets nemen" },
  { value: "slot", label: "Fiets terugzetten" },
];

/**
 * The one switch that drives the whole app: find a bike, or return one.
 * Native UISegmentedControl on iOS.
 */
export function ModeToggle({
  onChange,
  hint = true,
}: {
  onChange?: (m: Mode) => void;
  /** Explain what the numbers on the map mean. Off where no numbers are shown. */
  hint?: boolean;
}) {
  const { mode, setMode } = useMode();
  return (
    <View style={styles.wrap}>
      <SegmentedControl
        values={OPTIONS.map((o) => o.label)}
        selectedIndex={OPTIONS.findIndex((o) => o.value === mode)}
        onChange={(e) => {
          const next = OPTIONS[e.nativeEvent.selectedSegmentIndex]?.value;
          if (!next || next === mode) return;
          tick();
          setMode(next);
          onChange?.(next);
        }}
        appearance="light"
        style={styles.control}
        accessibilityLabel="Wat zoek je"
      />
      {hint ? (
        <View style={styles.hint}>
          <SymbolView
            name={mode === "bike" ? "bicycle" : "parkingsign"}
            tintColor={colors.black}
            size={18}
            weight="semibold"
          />
          <Text style={styles.hintText}>
            {mode === "bike"
              ? "De cijfers tonen hoeveel fietsen er staan."
              : "De cijfers tonen hoeveel plaatsen vrij zijn."}
          </Text>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: space.s },
  control: { height: 44 },
  hint: { flexDirection: "row", alignItems: "center", gap: space.s },
  hintText: { ...type.callout, flex: 1, color: colors.black },
});
