import { router } from "expo-router";
import { StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { Button } from "@/components/button";
import { PixelGrid } from "@/components/pixel-grid";
import { ScreenTitle } from "@/components/screen-title";
import { colors, fonts } from "@/constants/theme";

export default function FavouritesScreen() {
  return (
    <SafeAreaView style={styles.container} edges={["top"]}>
      <ScreenTitle kicker="Je vaste stations" title="Favo" highlight="rieten" />
      <View style={styles.empty}>
        <PixelGrid bikes={0} capacity={12} size={20} columns={6} />
        <Text style={styles.title}>Nog geen favorieten.</Text>
        <Text style={styles.body}>
          Open een station en tik op de ster. Het staat dan hier, met live aantallen.
        </Text>
        <Button label="Naar de kaart" onPress={() => router.navigate("/map")} />
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.black, paddingHorizontal: 24, paddingTop: 16 },
  empty: { marginTop: 48, gap: 16, alignItems: "flex-start" },
  title: { color: colors.white, fontFamily: fonts.extraBold, fontSize: 24 },
  body: { color: colors.white, fontFamily: fonts.regular, fontSize: 16, lineHeight: 22 },
});
