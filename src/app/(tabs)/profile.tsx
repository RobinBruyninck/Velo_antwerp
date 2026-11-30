import { router } from "expo-router";
import { SymbolView, type SFSymbol } from "expo-symbols";
import { useMemo, useState, type ReactNode } from "react";
import { ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { Button } from "@/components/button";
import { ScreenHeader } from "@/components/screen-header";
import { StationListItem } from "@/components/station-list-item";
import { WeekChart } from "@/components/week-chart";
import { colors, radius, space, TOUCH, type } from "@/constants/theme";
import type { Station } from "@/lib/citybikes";
import { success, warning } from "@/lib/haptics";
import { formatKm, formatRideTime, rideStats, type DayPart } from "@/lib/ride-stats";
import { useAuth } from "@/providers/auth-provider";
import { useSelection } from "@/providers/selection-provider";
import { useStations } from "@/providers/stations-provider";
import { useUserData } from "@/providers/user-data-provider";

const TOTAL_FALLBACK = 323;

const DAY_PART: Record<DayPart, string> = {
  ochtend: "'s Ochtends",
  middag: "'s Middags",
  avond: "'s Avonds",
  nacht: "'s Nachts",
};

/** Visited stations as a row of blocks. */
function Progress({ value, total }: { value: number; total: number }) {
  const blocks = 32;
  const filled = total ? Math.min(blocks, Math.ceil((value / total) * blocks)) : 0;
  return (
    <View style={styles.progress} accessibilityLabel={`${value} van ${total} stations bezocht`}>
      {Array.from({ length: blocks }, (_, i) => (
        <View key={i} style={[styles.block, i < filled ? styles.blockOn : styles.blockOff]} />
      ))}
    </View>
  );
}

/** Section with a neon tick before its title. */
function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <View style={styles.section}>
      <View style={styles.sectionHead}>
        <View style={styles.tick} />
        <Text style={styles.sectionTitle} accessibilityRole="header">
          {title}
        </Text>
      </View>
      {children}
    </View>
  );
}

/** One key number. The first tile is neon. */
function Tile({ value, label, accent }: { value: string; label: string; accent?: boolean }) {
  return (
    <View
      style={[styles.tile, accent && styles.tileAccent]}
      accessibilityLabel={`${value} ${label}`}
    >
      <Text style={styles.tileValue} numberOfLines={1} adjustsFontSizeToFit>
        {value}
      </Text>
      <Text style={styles.tileLabel}>{label}</Text>
    </View>
  );
}

/** A record: neon icon, what, how much. */
function Record({ icon, label, value }: { icon: SFSymbol; label: string; value: string }) {
  return (
    <View style={styles.record} accessibilityLabel={`${label}: ${value}`}>
      <View style={styles.recordIcon}>
        <SymbolView name={icon} tintColor={colors.black} size={17} weight="semibold" />
      </View>
      <Text style={styles.recordLabel}>{label}</Text>
      <Text style={styles.recordValue}>{value}</Text>
    </View>
  );
}

/** Profile tab: your numbers first, then records, stations, saved stations and your name. */
export default function ProfileScreen() {
  const { session, guest } = useAuth();
  const { stations, getStation } = useStations();
  const { checkins, profile, updateProfile, canSave, favourites } = useUserData();
  const { select } = useSelection();
  const [name, setName] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  const total = stations.length || TOTAL_FALLBACK;
  const stats = useMemo(() => rideStats(checkins, getStation), [checkins, getStation]);
  const top = stats.topStationId ? getStation(stats.topStationId) : undefined;
  const saved = useMemo(
    () => stations.filter((s) => favourites.has(s.id)).sort((a, b) => a.name.localeCompare(b.name)),
    [stations, favourites],
  );
  const hasRides = stats.rides > 0;

  function showOnMap(station: Station) {
    select(station.id);
    router.navigate("/");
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
        contentInsetAdjustmentBehavior="automatic"
      >
        <ScreenHeader
          back={false}
          title={profile?.display_name || "Profiel"}
          subtitle={session?.user.email ?? (guest ? "Zonder account" : undefined)}
        />

        {/* Key numbers */}
        <View style={styles.tiles}>
          <Tile accent value={`${stats.rides}`} label={stats.rides === 1 ? "rit" : "ritten"} />
          <Tile value={formatRideTime(stats.totalSeconds)} label="gefietst" />
          <Tile value={formatKm(stats.totalKm)} label="afgelegd" />
          <Tile value={`${stats.visited}/${total}`} label="stations" />
        </View>

        {hasRides ? (
          <View style={styles.pad}>
            <WeekChart week={stats.week} weekdays={stats.weekdays} />
          </View>
        ) : (
          <View style={[styles.pad, styles.empty]}>
            <Text style={styles.emptyTitle}>Nog geen ritten</Text>
            <Text style={styles.caption}>
              {canSave
                ? "Tik bij een station op Fiets nemen. Je ritten en cijfers komen hier."
                : "Log in om je ritten bij te houden."}
            </Text>
          </View>
        )}

        {stats.finished.length ? (
          <Section title="Records">
            <View style={styles.records}>
              <Record
                icon="timer"
                label="Langste rit"
                value={formatRideTime(stats.longestSeconds)}
              />
              <Record
                icon="clock"
                label="Gemiddelde rit"
                value={formatRideTime(stats.averageSeconds)}
              />
              <Record
                icon="flame.fill"
                label="Dagen op rij"
                value={`${stats.streak} ${stats.streak === 1 ? "dag" : "dagen"}`}
              />
              {stats.dayPart ? (
                <Record
                  icon="sun.max.fill"
                  label="Je fietst meestal"
                  value={DAY_PART[stats.dayPart]}
                />
              ) : null}
              <Record
                icon="leaf.fill"
                label="CO₂ minder dan met de auto"
                value={`± ${stats.co2Kg.toLocaleString("nl-BE", { maximumFractionDigits: 1 })} kg`}
              />
            </View>
            <Text style={[styles.note, styles.pad]}>
              Afstand in vogelvlucht tussen de stations. CO₂ tegenover een auto met 120 g per km.
            </Text>
          </Section>
        ) : null}

        <Section title="Stations">
          <View style={[styles.pad, styles.stationsHead]}>
            <Text style={styles.big}>
              {stats.visited}
              <Text style={styles.bigOf}> van {total} bezocht</Text>
            </Text>
            <Progress value={stats.visited} total={total} />
          </View>
          {top ? (
            <>
              <Text style={[styles.label, styles.pad]}>Meest gebruikt · {stats.topCount} keer</Text>
              <StationListItem station={top} onPress={() => showOnMap(top)} />
            </>
          ) : null}
        </Section>

        <Section title="Opgeslagen">
          {saved.length ? (
            saved.map((s) => (
              <StationListItem key={s.id} station={s} onPress={() => showOnMap(s)} />
            ))
          ) : (
            <Text style={[styles.caption, styles.pad]}>
              Nog niets opgeslagen. Tik op het bladwijzer-icoon bij een station.
            </Text>
          )}
        </Section>

        {canSave ? (
          <Section title="Je naam">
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
              {name !== null ? <Button label="Bewaar" onPress={saveName} /> : null}
            </View>
            {message ? <Text style={[styles.caption, styles.pad]}>{message}</Text> : null}
          </Section>
        ) : null}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.white },
  content: { paddingBottom: space.xxl, gap: space.xl },
  pad: { paddingHorizontal: space.l },
  caption: { ...type.callout, color: colors.text2 },
  note: { ...type.footnote, color: colors.text2 },
  label: { ...type.label, color: colors.text2, textTransform: "uppercase", marginTop: space.s },

  tiles: { flexDirection: "row", flexWrap: "wrap", gap: space.s, paddingHorizontal: space.l },
  tile: {
    flexBasis: "48%",
    flexGrow: 1,
    paddingVertical: space.m,
    paddingHorizontal: space.l,
    borderRadius: radius.m,
    backgroundColor: colors.fill,
  },
  tileAccent: { backgroundColor: colors.neon },
  tileValue: { ...type.title1, color: colors.black, fontVariant: ["tabular-nums"] },
  tileLabel: { ...type.callout, color: colors.black },

  empty: { gap: space.xs },
  emptyTitle: { ...type.headline, color: colors.black },

  section: { gap: space.s },
  sectionHead: {
    flexDirection: "row",
    alignItems: "center",
    gap: space.s,
    paddingHorizontal: space.l,
  },
  tick: { width: 4, height: 20, borderRadius: 2, backgroundColor: colors.neon },
  sectionTitle: { ...type.title3, color: colors.black },

  records: { paddingHorizontal: space.l },
  record: {
    flexDirection: "row",
    alignItems: "center",
    gap: space.m,
    minHeight: TOUCH + 4,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.line,
  },
  recordIcon: {
    width: 30,
    height: 30,
    borderRadius: radius.s,
    backgroundColor: colors.neon,
    alignItems: "center",
    justifyContent: "center",
  },
  recordLabel: { ...type.body, color: colors.black, flex: 1 },
  recordValue: { ...type.headline, color: colors.black, fontVariant: ["tabular-nums"] },

  stationsHead: { gap: space.s },
  big: { ...type.title2, color: colors.black },
  bigOf: { ...type.body, color: colors.text2 },
  progress: { flexDirection: "row", gap: 3 },
  block: { flex: 1, height: 14, borderRadius: 1.5 },
  // Black blocks: neon on white would be too faint to read as progress.
  blockOn: { backgroundColor: colors.black },
  blockOff: { backgroundColor: colors.fill },

  nameRow: { flexDirection: "row", gap: space.s },
  input: {
    ...type.body,
    flex: 1,
    minHeight: TOUCH + 10,
    paddingHorizontal: 14,
    borderRadius: radius.m,
    backgroundColor: colors.fill,
    color: colors.black,
  },
});
