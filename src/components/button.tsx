import { ActivityIndicator, Pressable, StyleSheet, Text, type ViewStyle } from "react-native";

import { colors, fonts, TOUCH } from "@/constants/theme";

type Variant = "black" | "outline" | "white" | "neon";

type Props = {
  label: string;
  onPress: () => void;
  variant?: Variant;
  loading?: boolean;
  disabled?: boolean;
  style?: ViewStyle;
};

const TEXT: Record<Variant, string> = {
  black: colors.neon,
  outline: colors.black,
  white: colors.black,
  neon: colors.black,
};

/** Default is a black block with neon text, for use on neon screens. */
export function Button({ label, onPress, variant = "black", loading, disabled, style }: Props) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled || loading}
      accessibilityRole="button"
      style={({ pressed }) => [
        styles.base,
        styles[variant],
        (pressed || disabled) && styles.pressed,
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator color={TEXT[variant]} />
      ) : (
        <Text style={[styles.label, { color: TEXT[variant] }]}>{label}</Text>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    minHeight: TOUCH + 8,
    paddingHorizontal: 20,
    alignItems: "center",
    justifyContent: "center",
  },
  black: { backgroundColor: colors.black },
  neon: { backgroundColor: colors.neon },
  white: { backgroundColor: colors.white },
  outline: { borderWidth: 2, borderColor: colors.black },
  pressed: { opacity: 0.6 },
  label: { fontFamily: fonts.bold, fontSize: 17 },
});
