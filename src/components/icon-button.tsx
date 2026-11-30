import { SymbolView, type SFSymbol } from "expo-symbols";
import { Pressable, StyleSheet, type ViewStyle } from "react-native";

import { colors, floating as floatingStyle, TOUCH } from "@/constants/theme";

type Props = {
  icon: SFSymbol;
  label: string;
  onPress: () => void;
  /** "floating": white with shadow, over the map. "plain": light grey, inside the sheet. */
  variant?: "floating" | "plain" | "dark";
  size?: number;
  style?: ViewStyle;
  selected?: boolean;
};

export function IconButton({
  icon,
  label,
  onPress,
  variant = "plain",
  size = TOUCH,
  style,
  selected,
}: Props) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={selected === undefined ? undefined : { selected }}
      hitSlop={size < TOUCH ? (TOUCH - size) / 2 : 0}
      style={({ pressed }) => [
        styles.base,
        { width: size, height: size, borderRadius: size / 2 },
        variant === "floating" && [styles.floating, floatingStyle],
        variant === "plain" && styles.plain,
        variant === "dark" && styles.dark,
        selected && styles.selected,
        pressed && styles.pressed,
        style,
      ]}
    >
      <SymbolView
        name={icon}
        tintColor={variant === "dark" && !selected ? colors.white : colors.black}
        size={Math.round(size * 0.42)}
        weight="semibold"
      />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: { alignItems: "center", justifyContent: "center" },
  floating: { backgroundColor: colors.white },
  plain: { backgroundColor: colors.fill },
  dark: { backgroundColor: colors.black },
  // Saved, on: neon with a black icon.
  selected: { backgroundColor: colors.neon },
  pressed: { transform: [{ scale: 0.94 }] },
});
