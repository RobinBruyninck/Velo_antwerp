import { ActivityIndicator, Pressable, StyleSheet, Text, type ViewStyle } from "react-native";

import { colors, fonts, TOUCH } from "@/constants/theme";

type Props = {
  label: string;
  onPress: () => void;
  variant?: "neon" | "outline" | "white";
  loading?: boolean;
  disabled?: boolean;
  style?: ViewStyle;
};

export function Button({ label, onPress, variant = "neon", loading, disabled, style }: Props) {
  const textColor = variant === "outline" ? colors.white : colors.black;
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
        <ActivityIndicator color={textColor} />
      ) : (
        <Text style={[styles.label, { color: textColor }]}>{label}</Text>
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
  neon: { backgroundColor: colors.neon },
  white: { backgroundColor: colors.white },
  outline: { borderWidth: 1.5, borderColor: colors.white },
  pressed: { opacity: 0.6 },
  label: { fontFamily: fonts.bold, fontSize: 17 },
});
