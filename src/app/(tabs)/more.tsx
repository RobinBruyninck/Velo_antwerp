import Constants from "expo-constants";
import { router, type Href } from "expo-router";
import { SymbolView, type SFSymbol } from "expo-symbols";
import * as WebBrowser from "expo-web-browser";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { Button } from "@/components/button";
import { PassStatus } from "@/components/pass-status";
import { ScreenHeader } from "@/components/screen-header";
import { colors, radius, space, TOUCH, type } from "@/constants/theme";
import { tick } from "@/lib/haptics";
import { useAuth } from "@/providers/auth-provider";
import { useOnboarding } from "@/providers/onboarding-provider";

function Row({
  icon,
  label,
  detail,
  onPress,
}: {
  icon: SFSymbol;
  label: string;
  detail?: string;
  onPress: () => void;
}) {
  return (
    <Pressable
      onPress={() => {
        tick();
        onPress();
      }}
      style={({ pressed }) => [styles.row, pressed && styles.pressed]}
      accessibilityRole="button"
    >
      <View style={styles.rowIcon}>
        <SymbolView name={icon} tintColor={colors.black} size={18} weight="semibold" />
      </View>
      <View style={styles.flex}>
        <Text style={styles.rowLabel}>{label}</Text>
        {detail ? <Text style={styles.rowDetail}>{detail}</Text> : null}
      </View>
      <SymbolView name="chevron.right" tintColor={colors.text3} size={14} weight="semibold" />
    </Pressable>
  );
}

/** Meer tab: account, sources and credits, about the app. */
export default function MoreScreen() {
  const { session, guest, signOut } = useAuth();
  const { restart } = useOnboarding();
  const version = Constants.expoConfig?.version ?? "";

  return (
    <SafeAreaView style={styles.container} edges={["top"]}>
      <ScrollView contentContainerStyle={styles.content} contentInsetAdjustmentBehavior="automatic">
        <ScreenHeader title="Meer" back={false} />

        <View style={styles.group}>
          <Text style={styles.groupLabel}>Account</Text>
          <Text style={[styles.account, styles.pad]}>
            {session?.user.email ?? (guest ? "Je gebruikt de app zonder account." : "")}
          </Text>
        </View>

        <View style={styles.group}>
          <Text style={styles.groupLabel}>Abonnement</Text>
          <View style={styles.pad}>
            <PassStatus />
          </View>
        </View>

        <View style={styles.group}>
          <Text style={styles.groupLabel}>Over de app</Text>
          <View style={styles.list}>
            <Row
              icon="doc.text"
              label="Credits en bronnen"
              detail="Data, routes en foto's"
              onPress={() => router.push("/credits" as Href)}
            />
            <Row
              icon="sparkles"
              label="Intro opnieuw bekijken"
              detail="De drie startschermen"
              onPress={restart}
            />
            <Row
              icon="safari"
              label="Velo Antwerpen"
              detail="Abonnementen en klantendienst"
              onPress={() => WebBrowser.openBrowserAsync("https://www.velo-antwerpen.be")}
            />
          </View>
          <Text style={[styles.note, styles.pad]}>
            Schoolproject MONO-02, niet de officiële Velo-app.
            {version ? ` Versie ${version}.` : ""}
          </Text>
        </View>

        <View style={styles.pad}>
          <Button
            label={guest ? "Naar login" : "Uitloggen"}
            variant="secondary"
            onPress={signOut}
          />
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.white },
  content: { paddingBottom: space.xxl, gap: space.xl },
  flex: { flex: 1 },
  pad: { paddingHorizontal: space.l },
  group: { gap: space.s },
  groupLabel: {
    ...type.label,
    color: colors.text2,
    textTransform: "uppercase",
    paddingHorizontal: space.l,
  },
  account: { ...type.body, color: colors.black },
  list: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.line },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: space.m,
    minHeight: TOUCH + 16,
    paddingHorizontal: space.l,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.line,
  },
  pressed: { backgroundColor: colors.fill },
  rowIcon: {
    width: 32,
    height: 32,
    borderRadius: radius.s,
    backgroundColor: colors.neon,
    alignItems: "center",
    justifyContent: "center",
  },
  rowLabel: { ...type.headline, color: colors.black },
  rowDetail: { ...type.callout, color: colors.text2 },
  note: { ...type.callout, color: colors.text2 },
});
