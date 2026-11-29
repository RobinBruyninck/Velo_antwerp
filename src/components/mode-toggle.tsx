import { SegmentedControl } from "@expo/ui/community/segmented-control";
import { StyleSheet } from "react-native";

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
export function ModeToggle({ onChange }: { onChange?: (m: Mode) => void }) {
  const { mode, setMode } = useMode();
  return (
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
  );
}

const styles = StyleSheet.create({
  control: { height: 36 },
});
