import { ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { Button } from "@/components/button";
import { ModeToggle } from "@/components/mode-toggle";
import { ScreenTitle } from "@/components/screen-title";
import { colors, fonts } from "@/constants/theme";
import { useAuth } from "@/providers/auth-provider";
import { useStations } from "@/providers/stations-provider";

export default function ProfileScreen() {
  const { session, guest, signOut } = useAuth();
  const { stations } = useStations();
  const email = session?.user.email;

  return (
    <SafeAreaView style={styles.container} edges={["top"]}>
      <ScrollView contentContainerStyle={styles.content}>
        <ScreenTitle kicker={email ?? "Zonder account"} title="Pro" highlight="fiel" />

        <View style={styles.section}>
          <Text style={styles.label}>01 · Voortgang</Text>
          <View style={styles.stats}>
            <View style={styles.stat}>
              <Text style={styles.statNumber}>0</Text>
              <Text style={styles.statLabel}>ritten</Text>
            </View>
            <View style={styles.stat}>
              <Text style={styles.statNumber}>0</Text>
              <Text style={styles.statLabel}>/ {stations.length || 323} stations</Text>
            </View>
          </View>
          <Text style={styles.body}>Nog geen ritten. Tik op een station om te starten.</Text>
        </View>

        <View style={styles.section}>
          <Text style={styles.label}>02 · Standaard tonen</Text>
          <ModeToggle />
        </View>

        <View style={styles.section}>
          <Text style={styles.label}>03 · Account</Text>
          <Button
            label={guest ? "Naar login" : "Uitloggen"}
            variant="outline"
            onPress={signOut}
          />
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.black },
  content: { paddingHorizontal: 24, paddingTop: 16, paddingBottom: 48, gap: 32 },
  section: { gap: 12 },
  label: {
    color: colors.neon,
    fontFamily: fonts.bold,
    fontSize: 13,
    letterSpacing: 1,
    textTransform: "uppercase",
  },
  stats: { flexDirection: "row", gap: 32 },
  stat: { gap: 2 },
  statNumber: { color: colors.white, fontFamily: fonts.extraBold, fontSize: 56, lineHeight: 58 },
  statLabel: { color: colors.white, fontFamily: fonts.medium, fontSize: 16 },
  body: { color: colors.muted, fontFamily: fonts.regular, fontSize: 16 },
});
