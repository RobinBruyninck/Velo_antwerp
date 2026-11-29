import { router } from "expo-router";
import { StyleSheet, Text, View } from "react-native";

import { Button } from "@/components/button";
import { PixelGrid } from "@/components/pixel-grid";
import { ScreenTitle } from "@/components/screen-title";
import { colors, fonts } from "@/constants/theme";

/** Web fallback: react-native-maps has no web support. */
export default function StationMapScreen() {
  return (
    <View style={styles.container}>
      <ScreenTitle kicker="Alleen op je gsm" title="De" highlight="kaart" />
      <PixelGrid bikes={5} capacity={12} size={20} columns={6} />
      <Text style={styles.body}>
        De kaart werkt in Expo Go op je iPhone. In de browser kan je de lijst gebruiken.
      </Text>
      <Button label="Naar de lijst" onPress={() => router.navigate("/nearby")} />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.black,
    padding: 24,
    paddingTop: 48,
    gap: 24,
    alignItems: "flex-start",
  },
  body: { color: colors.white, fontFamily: fonts.regular, fontSize: 16, maxWidth: 420 },
});
