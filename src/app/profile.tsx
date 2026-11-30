import { Link, router } from "expo-router";
import { SymbolView } from "expo-symbols";
import { useMemo, useState } from "react";
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { Button } from "@/components/button";
import { ModeToggle } from "@/components/mode-toggle";
import { ScreenHeader } from "@/components/screen-header";
import { StationListItem } from "@/components/station-list-item";
import { colors, radius, TOUCH, type } from "@/constants/theme";
import type { Station } from "@/lib/citybikes";
import { success, warning } from "@/lib/haptics";
import { useAuth } from "@/providers/auth-provider";
import { useSelection } from "@/providers/selection-provider";
import { useStations } from "@/providers/stations-provider";
import { useUserData } from "@/providers/user-data-provider";

const TOTAL_FALLBACK = 323;

/** Visited stations as a row of blocks: same pixel language as the capacity bar. */
function Progress({ value, total }: { value: number; total: number }) {
  const blocks = 32;
  const filled = total
    ? Math.min(blocks, Math.ceil((value / total) * blocks))
    : 0;
  return (
    <View
      style={styles.progress}
      accessibilityLabel={`${value} van ${total} stations bezocht`}
    >
      {Array.from({ length: blocks }, (_, i) => (
        <View
          key={i}
          style={[styles.block, i < filled ? styles.blockOn : styles.blockOff]}
        />
      ))}
    </View>
  );
}

function Section({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <View style={styles.section}>
      <Text style={styles.sectionTitle} accessibilityRole="header">
        {title}
      </Text>
      {children}
    </View>
  );
}

export default function ProfileScreen() {
  const { session, guest, signOut } = useAuth();
  const { stations, getStation } = useStations();
  const { checkins, profile, updateProfile, canSave, favourites } =
    useUserData();
  const { select } = useSelection();
  const [name, setName] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  const total = stations.length || TOTAL_FALLBACK;

  const stats = useMemo(() => {
    const rides = checkins.filter((c) => c.kind === "pickup").length;
    const perStation = new Map<string, number>();
    for (const c of checkins)
      perStation.set(c.station_id, (perStation.get(c.station_id) ?? 0) + 1);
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
  const saved = useMemo(
    () =>
      stations
        .filter((s) => favourites.has(s.id))
        .sort((a, b) => a.name.localeCompare(b.name)),
    [stations, favourites],
  );

  function showOnMap(station: Station) {
    select(station.id);
    router.back();
  }

  async function saveName() {
    if (name === null) return;
    const error = await updateProfile({ display_name: name.trim() || null });
    if (error) warning();
    else success();
    setMessage(error ?? "Naam opgeslagen.");
    if (!error) setName(null);
  }

  return (
    <SafeAreaView style={styles.container} edges={["top"]}>
      <ScrollView
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
      >
        <ScreenHeader
          title={profile?.display_name || "Profiel"}
          subtitle={
            session?.user.email ?? (guest ? "Zonder account" : undefined)
          }
        />

        <View style={styles.stats}>
          <View style={styles.stat}>
            <Text style={styles.statNumber}>{stats.rides}</Text>
            <Text style={styles.statLabel}>
              {stats.rides === 1 ? "rit" : "ritten"}
            </Text>
          </View>
          <View style={styles.stat}>
            <Text style={styles.statNumber}>
              {stats.visited}
              <Text style={styles.statOf}> / {total}</Text>
            </Text>
            <Text style={styles.statLabel}>stations bezocht</Text>
          </View>
        </View>
        <View style={styles.pad}>
          <Progress value={stats.visited} total={total} />
        </View>

        {top ? (
          <Section title="Meest gebruikt">
            <StationListItem
              station={top}
              mode="bike"
              onPress={() => showOnMap(top)}
            />
            <Text style={[styles.caption, styles.pad]}>
              {stats.topCount} keer ingecheckt
            </Text>
          </Section>
        ) : (
          <Text style={[styles.caption, styles.pad]}>
            {canSave
              ? "Nog geen ritten. Open een station en tik op Fiets genomen."
              : "Log in om je ritten bij te houden."}
          </Text>
        )}

        <Section title="Opgeslagen">
          {saved.length ? (
            saved.map((s) => (
              <StationListItem
                key={s.id}
                station={s}
                mode="bike"
                onPress={() => showOnMap(s)}
              />
            ))
          ) : (
            <Text style={[styles.caption, styles.pad]}>
              Nog niets opgeslagen. Tik op het bladwijzer-icoon bij een station.
            </Text>
          )}
        </Section>

        <Section title="Bij openen tonen">
          <View style={styles.pad}>
            <ModeToggle
              hint={false}
              onChange={async (m) => {
                if (!canSave) return;
                const error = await updateProfile({ default_mode: m });
                setMessage(error);
              }}
            />
          </View>
        </Section>

        {canSave ? (
          <Section title="Naam">
            <View style={[styles.pad, styles.nameRow]}>
              <TextInput
                value={name ?? profile?.display_name ?? ""}
                onChangeText={setName}
                placeholder="Je naam"
                placeholderTextColor={colors.text3}
                style={styles.input}
                returnKeyType="done"
                onSubmitEditing={saveName}
                accessibilityLabel="Je naam"
              />
              {name !== null ? (
                <Button label="Bewaar" onPress={saveName} />
              ) : null}
            </View>
          </Section>
        ) : null}

        {message ? (
          <Text style={[styles.message, styles.pad]}>{message}</Text>
        ) : null}

        <View style={styles.links}>
          <Link href="/credits" asChild>
            <Pressable style={styles.linkRow} accessibilityRole="link">
              <Text style={styles.linkText}>Credits en bronnen</Text>
              <SymbolView
                name="chevron.right"
                tintColor={colors.text3}
                size={14}
                weight="semibold"
              />
            </Pressable>
          </Link>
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
  content: { paddingBottom: 48, gap: 20 },
  pad: { paddingHorizontal: 16 },
  stats: { flexDirection: "row", paddingHorizontal: 16, gap: 32 },
  stat: { gap: 0 },
  statNumber: {
    ...type.largeTitle,
    fontSize: 48,
    lineHeight: 52,
    color: colors.black,
  },
  statOf: { ...type.title1, color: colors.text3 },
  statLabel: { ...type.body, color: colors.text2 },
  progress: { flexDirection: "row", gap: 3 },
  block: { flex: 1, height: 14, borderRadius: 1.5 },
  blockOn: { backgroundColor: colors.black },
  blockOff: { backgroundColor: colors.fill },
  section: { gap: 4 },
  sectionTitle: {
    ...type.headline,
    color: colors.black,
    paddingHorizontal: 16,
    paddingBottom: 4,
  },
  caption: { ...type.body, color: colors.text2 },
  nameRow: { flexDirection: "row", gap: 8 },
  input: {
    ...type.body,
    flex: 1,
    minHeight: TOUCH + 10,
    paddingHorizontal: 14,
    borderRadius: radius.m,
    backgroundColor: colors.fill,
    color: colors.black,
  },
  message: { ...type.headline, color: colors.black },
  links: {
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.line,
  },
  linkRow: {
    minHeight: TOUCH + 12,
    paddingHorizontal: 16,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.line,
  },
  linkText: { ...type.headline, color: colors.black },
});
