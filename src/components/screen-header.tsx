import { router } from "expo-router";
import { StyleSheet, Text, View } from "react-native";

import { IconButton } from "@/components/icon-button";
import { colors, type } from "@/constants/theme";

type Props = { title: string; subtitle?: string; /** False on tab screens. */ back?: boolean };

/** Large title, with a back button on pushed screens (not on tabs). */
export function ScreenHeader({ title, subtitle, back = true }: Props) {
  return (
    <View style={styles.wrap}>
      {back ? <IconButton icon="chevron.left" label="Terug" onPress={() => router.back()} /> : null}
      {back ? null : <View style={styles.accent} />}
      <Text style={styles.title} accessibilityRole="header" numberOfLines={2}>
        {title}
      </Text>
      {subtitle ? <Text style={styles.subtitle}>{subtitle}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { paddingHorizontal: 16, paddingTop: 12, paddingBottom: 8, gap: 12 },
  // Small neon bar above the large title on tab screens: the brand colour on every page.
  accent: { width: 32, height: 6, borderRadius: 3, backgroundColor: colors.neon, marginBottom: -4 },
  title: { ...type.largeTitle, color: colors.black },
  subtitle: { ...type.body, color: colors.text2, marginTop: -8 },
});
