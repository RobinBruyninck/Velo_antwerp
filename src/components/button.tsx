import { SymbolView, type SFSymbol } from "expo-symbols";
import type { ReactNode } from "react";
import { ActivityIndicator, Pressable, StyleSheet, Text, View, type ViewStyle } from "react-native";

import { colors, radius, TOUCH, type } from "@/constants/theme";

type Variant = "primary" | "secondary" | "outline";

type Props = {
  label: string;
  onPress: () => void;
  variant?: Variant;
  icon?: SFSymbol;
  /** Custom element before the label, e.g. a brand logo. */
  leading?: ReactNode;
  /** Small text on the right, e.g. "4 min". */
  trailing?: string;
  loading?: boolean;
  disabled?: boolean;
  style?: ViewStyle;
};

const FG: Record<Variant, string> = {
  primary: colors.black,
  secondary: colors.black,
  outline: colors.black,
};

/** Primary = neon block with black text: the one action that matters on a screen. */
export function Button({
  label,
  onPress,
  variant = "primary",
  icon,
  leading,
  trailing,
  loading,
  disabled,
  style,
}: Props) {
  const fg = FG[variant];
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled || loading}
      accessibilityRole="button"
      accessibilityState={{ disabled: disabled || loading, busy: loading }}
      style={({ pressed }) => [
        styles.base,
        styles[variant],
        pressed && styles.pressed,
        disabled && styles.disabled,
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator color={fg} />
      ) : (
        <View style={styles.row}>
          {leading}
          {icon ? <SymbolView name={icon} tintColor={fg} size={18} weight="semibold" /> : null}
          <Text style={[styles.label, { color: fg }]} numberOfLines={1}>
            {label}
          </Text>
          {trailing ? (
            <Text style={[styles.trailing, { color: fg }]} numberOfLines={1}>
              {trailing}
            </Text>
          ) : null}
        </View>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    minHeight: TOUCH + 10,
    paddingHorizontal: 18,
    borderRadius: radius.m,
    alignItems: "center",
    justifyContent: "center",
  },
  primary: { backgroundColor: colors.neon },
  secondary: { backgroundColor: colors.fill },
  outline: { borderWidth: 1.5, borderColor: colors.black },
  pressed: { transform: [{ scale: 0.98 }], opacity: 0.85 },
  disabled: { opacity: 0.4 },
  row: { flexDirection: "row", alignItems: "center", gap: 8 },
  label: { ...type.headline, fontSize: 17 },
  trailing: { ...type.body, opacity: 0.7 },
});
