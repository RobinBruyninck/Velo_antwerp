import { Link } from "expo-router";
import { useMemo, useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { Button } from "@/components/button";
import { ScreenTitle } from "@/components/screen-title";
import { colors, fonts, TOUCH } from "@/constants/theme";
import { useAuth } from "@/providers/auth-provider";
import { useMode, type Mode } from "@/providers/mode-provider";
import { useStations } from "@/providers/stations-provider";
import { useUserData } from "@/providers/user-data-provider";

const TOTAL_FALLBACK = 323;

/** Visited stations as a bar of blocks: one block per ~3%. */
function ProgressBar({ value, total }: { value: number; total: number }) {
  const blocks = 30;
  const filled = total ? Math.round((value / total) * blocks) : 0;
  return (
    <View style={styles.bar} accessibilityLabel={`${value} van ${total} stations bezocht`}>
      {Array.from({ length: blocks }, (_, i) => (
        <View key={i} style={[styles.barBlock, i < filled || (i === 0 && value > 0) ? styles.barOn : styles.barOff]} />
      ))}
    </View>
  );
}

export default function ProfileScreen() {
  const { session, guest, signOut } = useAuth();
  const { stations, getStation } = useStations();
  const { checkins, profile, updateProfile, canSave } = useUserData();
  const { mode, setMode } = useMode();
  const [name, setName] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  const total = stations.length || TOTAL_FALLBACK;

  const stats = useMemo(() => {
    const rides = checkins.filter((c) => c.kind === "pickup").length;
    const perStation = new Map<string, number>();
    for (const c of checkins) perStation.set(c.station_id, (perStation.get(c.station_id) ?? 0) + 1);
    let topId: string | null = null;
    let topCount = 0;
    for (const [id, n] of perStation) {
      if (n > topCount) {
        topId = id;
        topCount = n;
      }
    }
    return { rides, visited: perStation.size, topId, topCount };
  }, [checkins]);

  const top = stats.topId ? getStation(stats.topId) : undefined;
  const shownName = name ?? profile?.display_name ?? "";

  async function chooseMode(next: Mode) {
    setMode(next);
    if (canSave) setMessage(await updateProfile({ default_mode: next }));
  }

  async function saveName() {
    if (name === null) return;
    const error = await updateProfile({ display_name: name.trim() || null });
    setMessage(error ?? "Naam opgeslagen.");
    if (!error) setName(null);
  }

  return (
    <SafeAreaView style={styles.container} edges={["top"]}>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <ScreenTitle
          kicker={session?.user.email ?? "Zonder account"}
          title={profile?.display_name || "Pro"}
          highlight={profile?.display_name ? undefined : "fiel"}
        />

        {message ? <Text style={styles.message}>{message}</Text> : null}

        <View style={styles.section}>
          <Text style={styles.label}>01 · Voortgang</Text>
          <View style={styles.stats}>
            <View>
              <Text style={styles.statNumber}>{stats.rides}</Text>
              <Text style={styles.statLabel}>{stats.rides === 1 ? "rit" : "ritten"}</Text>
            </View>
            <View>
              <Text style={styles.statNumber}>{stats.visited}</Text>
              <Text style={styles.statLabel}>/ {total} stations</Text>
            </View>
          </View>
          <ProgressBar value={stats.visited} total={total} />
          {top ? (
            <Link href={{ pathname: "/station/[id]", params: { id: top.id } }} asChild>
              <Pressable style={styles.top} accessibilityRole="button">
                <Text style={styles.topKicker}>Meest gebruikt · {stats.topCount}×</Text>
                <Text style={styles.topName}>{top.name}</Text>
              </Pressable>
            </Link>
          ) : (
            <Text style={styles.body}>
              {canSave
                ? "Nog geen ritten. Tik op een station om te starten."
                : "Log in om je ritten bij te houden."}
            </Text>
          )}
        </View>

        <View style={styles.section}>
          <Text style={styles.label}>02 · Standaard tonen</Text>
          <View style={styles.switch}>
            {(["bike", "slot"] as const).map((m) => (
              <Pressable
                key={m}
                onPress={() => chooseMode(m)}
                style={[styles.switchItem, mode === m && styles.switchActive]}
                accessibilityRole="tab"
                accessibilityState={{ selected: mode === m }}
              >
                <Text style={[styles.switchText, mode === m && styles.switchTextActive]}>
                  {m === "bike" ? "Fiets" : "Plaats"}
                </Text>
              </Pressable>
            ))}
          </View>
          <Text style={styles.body}>Zo opent de app de volgende keer.</Text>
        </View>

        {canSave ? (
          <View style={styles.section}>
            <Text style={styles.label}>03 · Naam</Text>
            <TextInput
              value={shownName}
              onChangeText={setName}
              placeholder="Je naam"
              placeholderTextColor={colors.muted}
              style={styles.input}
              returnKeyType="done"
              onSubmitEditing={saveName}
            />
            {name !== null ? <Button label="Naam opslaan" onPress={saveName} /> : null}
          </View>
        ) : null}

        <View style={styles.section}>
          <Text style={styles.label}>{canSave ? "04" : "03"} · Account</Text>
          <Button label={guest ? "Naar login" : "Uitloggen"} variant="outline" onPress={signOut} />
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
  statNumber: { color: colors.white, fontFamily: fonts.extraBold, fontSize: 56, lineHeight: 58 },
  statLabel: { color: colors.white, fontFamily: fonts.medium, fontSize: 16 },
  bar: { flexDirection: "row", gap: 3 },
  barBlock: { flex: 1, height: 14 },
  barOn: { backgroundColor: colors.neon },
  barOff: { borderWidth: 1, borderColor: colors.line },
  top: { borderWidth: 1.5, borderColor: colors.white, padding: 14, gap: 2 },
  topKicker: { color: colors.neon, fontFamily: fonts.bold, fontSize: 13 },
  topName: { color: colors.white, fontFamily: fonts.extraBold, fontSize: 20 },
  body: { color: colors.muted, fontFamily: fonts.regular, fontSize: 16 },
  switch: { flexDirection: "row", borderWidth: 1.5, borderColor: colors.white },
  switchItem: { flex: 1, minHeight: TOUCH, alignItems: "center", justifyContent: "center" },
  switchActive: { backgroundColor: colors.neon },
  switchText: { color: colors.white, fontFamily: fonts.bold, fontSize: 16 },
  switchTextActive: { color: colors.black },
  input: {
    minHeight: TOUCH + 8,
    borderWidth: 1.5,
    borderColor: colors.white,
    paddingHorizontal: 14,
    color: colors.white,
    fontFamily: fonts.medium,
    fontSize: 17,
  },
  message: {
    color: colors.black,
    backgroundColor: colors.neon,
    padding: 12,
    fontFamily: fonts.bold,
    fontSize: 16,
  },
});
