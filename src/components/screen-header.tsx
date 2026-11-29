import { router } from "expo-router";
import { StyleSheet, Text, View } from "react-native";

import { IconButton } from "@/components/icon-button";
import { colors, type } from "@/constants/theme";

type Props = { title: string; subtitle?: string };

/** Back button and a large title, like a native iOS pushed screen. */
export function ScreenHeader({ title, subtitle }: Props) {
  return (
    <View style={styles.wrap}>
      <IconButton icon="chevron.left" label="Terug" onPress={() => router.back()} />
      <Text style={styles.title} accessibilityRole="header" numberOfLines={2}>
        {title}
      </Text>
      {subtitle ? <Text style={styles.subtitle}>{subtitle}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { paddingHorizontal: 16, paddingTop: 4, paddingBottom: 8, gap: 12 },
  title: { ...type.largeTitle, color: colors.black },
  subtitle: { ...type.body, color: colors.text2, marginTop: -8 },
});
