import { router } from "expo-router";
import { ScrollView, StyleSheet, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { PassStatus } from "@/components/pass-status";
import { RideContent } from "@/components/ride";
import { ScreenHeader } from "@/components/screen-header";
import { colors, space } from "@/constants/theme";
import type { Station } from "@/lib/citybikes";
import { tick } from "@/lib/haptics";
import { useSelection } from "@/providers/selection-provider";

/** Rit tab: your ride now, or where to take a bike. */
export default function RideScreen() {
  const { select } = useSelection();

  function showOnMap(station: Station) {
    tick();
    select(station.id);
    router.navigate("/");
  }

  return (
    <SafeAreaView style={styles.container} edges={["top"]}>
      <ScrollView contentContainerStyle={styles.content} contentInsetAdjustmentBehavior="automatic">
        <ScreenHeader title="Rit" back={false} />
        <View style={[styles.pad, styles.stack]}>
          <PassStatus />
          <RideContent onOpenStation={showOnMap} />
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.white },
  content: { paddingBottom: space.xxl, gap: space.s },
  pad: { paddingHorizontal: space.l },
  stack: { gap: space.l },
});
