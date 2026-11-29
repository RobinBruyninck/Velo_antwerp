import { router } from "expo-router";
import { SymbolView } from "expo-symbols";
import { useEffect, useMemo, useRef, useState, type ComponentRef } from "react";
import {
  FlatList,
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  TextInput,
  useWindowDimensions,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { BottomSheet } from "@/components/bottom-sheet";
import { Button } from "@/components/button";
import { IconButton } from "@/components/icon-button";
import { ListSkeleton } from "@/components/list-skeleton";
import { ModeToggle } from "@/components/mode-toggle";
import { StationDetailBody, StationDetailHeader } from "@/components/station-detail";
import { StationListItem } from "@/components/station-list-item";
import { StationMap, type StationMapHandle } from "@/components/station-map";
import { StatusBanner } from "@/components/status-banner";
import { colors, floating, radius, TOUCH, type } from "@/constants/theme";
import type { Station } from "@/lib/citybikes";
import { formatTime } from "@/lib/geo";
import { tick } from "@/lib/haptics";
import { countFor, matchesQuery, sortByDistance, type StationWithDistance } from "@/lib/stations";
import { useUserLocation } from "@/providers/location-provider";
import { useMode } from "@/providers/mode-provider";
import { useSelection } from "@/providers/selection-provider";
import { useStations } from "@/providers/stations-provider";
import { useUserData } from "@/providers/user-data-provider";

const MIN_FILTERS = [
  { value: 0, label: "Alle" },
  { value: 1, label: "1+" },
  { value: 3, label: "3+" },
  { value: 5, label: "5+" },
];

function SectionTitle({ children, right }: { children: string; right?: string }) {
  return (
    <View style={styles.sectionTitle}>
      <Text style={styles.sectionText}>{children}</Text>
      {right ? <Text style={styles.sectionRight}>{right}</Text> : null}
    </View>
  );
}

export default function HomeScreen() {
  const insets = useSafeAreaInsets();
  const { height } = useWindowDimensions();
  const { stations, loading, lastFetched, refresh } = useStations();
  const { coords, isReal, denied, request } = useUserLocation();
  const { mode } = useMode();
  const { favourites } = useUserData();
  const { selectedId, select } = useSelection();
  const mapRef = useRef<StationMapHandle>(null);
  const searchRef = useRef<ComponentRef<typeof TextInput>>(null);

  const [query, setQuery] = useState("");
  const [minCount, setMinCount] = useState(0);
  const [browseIndex, setBrowseIndex] = useState(0);
  const [detailIndex, setDetailIndex] = useState(1);
  const [refreshing, setRefreshing] = useState(false);

  const searchTop = insets.top + 8;
  const snapPoints = useMemo(
    () => [
      196 + insets.bottom,
      Math.round(height * 0.52),
      height - (searchTop + TOUCH + 8 + 12),
    ],
    [height, insets.bottom, searchTop],
  );

  const selected = useMemo(
    () => (selectedId ? stations.find((s) => s.id === selectedId) : undefined),
    [stations, selectedId],
  );
  const sheetIndex = selected ? detailIndex : browseIndex;
  const setSheetIndex = selected ? setDetailIndex : setBrowseIndex;

  const sorted = useMemo(() => sortByDistance(stations, coords), [stations, coords]);
  const searching = query.trim().length > 0;
  const results = useMemo(
    () => (searching ? sorted.filter((s) => matchesQuery(s, query)) : []),
    [sorted, query, searching],
  );
  const best = useMemo(
    () => sorted.find((s) => s.isOpen && countFor(s, mode) >= Math.max(1, minCount)),
    [sorted, mode, minCount],
  );
  const saved = useMemo(() => sorted.filter((s) => favourites.has(s.id)), [sorted, favourites]);
  const nearby = useMemo(
    () => sorted.filter((s) => s.id !== best?.id && countFor(s, mode) >= minCount),
    [sorted, best, mode, minCount],
  );

  // Another screen (profile) can open a station: bring it into view.
  useEffect(() => {
    if (selected) mapRef.current?.focus(selected);
    // Only when the selection itself changes, not on every data refresh.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedId]);

  function openStation(station: Station) {
    tick();
    searchRef.current?.blur();
    setDetailIndex(1);
    select(station.id);
    mapRef.current?.focus(station);
  }

  function closeStation() {
    select(null);
  }

  function locate() {
    tick();
    if (isReal) mapRef.current?.focus(coords);
    else request();
  }

  async function onRefresh() {
    setRefreshing(true);
    await refresh();
    setRefreshing(false);
  }

  const browseHeader = (
    <View style={styles.browseHeader}>
      <ModeToggle />
    </View>
  );

  const listHeader = searching ? (
    <SectionTitle right={`${results.length}`}>
      {results.length ? "Resultaten" : `Niets gevonden voor '${query.trim()}'`}
    </SectionTitle>
  ) : (
    <View>
      <View style={styles.notices}>
        <StatusBanner />
        {denied ? (
          <Pressable onPress={request} style={styles.notice} accessibilityRole="button">
            <SymbolView name="location.slash" tintColor={colors.black} size={18} />
            <Text style={styles.noticeText}>Locatie staat uit. We tonen vanaf Groenplaats.</Text>
            <Text style={styles.noticeAction}>Aanzetten</Text>
          </Pressable>
        ) : null}
      </View>

      {best ? (
        <StationListItem
          station={best}
          mode={mode}
          distance={best.distance}
          onPress={() => openStation(best)}
          highlight={isReal ? "Dichtstbij voor jou" : "Dichtstbij Groenplaats"}
        />
      ) : null}

      {saved.length ? (
        <>
          <SectionTitle>Opgeslagen</SectionTitle>
          {saved.map((s) => (
            <StationListItem
              key={`fav-${s.id}`}
              station={s}
              mode={mode}
              distance={isReal ? s.distance : undefined}
              onPress={() => openStation(s)}
            />
          ))}
        </>
      ) : null}

      <SectionTitle right={lastFetched ? `Live · ${formatTime(lastFetched)}` : undefined}>
        In de buurt
      </SectionTitle>
      <View style={styles.chips} accessibilityRole="radiogroup">
        {MIN_FILTERS.map((f) => {
          const active = f.value === minCount;
          return (
            <Pressable
              key={f.value}
              onPress={() => {
                tick();
                setMinCount(f.value);
              }}
              style={[styles.chip, active && styles.chipActive]}
              hitSlop={4}
              accessibilityRole="radio"
              accessibilityState={{ selected: active }}
              accessibilityLabel={
                f.value === 0 ? "Alle stations" : `Minstens ${f.value} ${mode === "bike" ? "fietsen" : "plaatsen"}`
              }
            >
              <Text style={[styles.chipText, active && styles.chipTextActive]}>{f.label}</Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );

  const listEmpty = loading ? (
    <ListSkeleton />
  ) : searching ? (
    <View style={styles.empty}>
      <Text style={styles.emptyText}>Zoek op naam, straat of stationsnummer.</Text>
      <Button label="Zoekterm wissen" variant="secondary" onPress={() => setQuery("")} />
    </View>
  ) : (
    <View style={styles.empty}>
      <Text style={styles.emptyText}>
        Geen stations met minstens {minCount} {mode === "bike" ? "fietsen" : "plaatsen"}.
      </Text>
      <Button label="Toon alle stations" variant="secondary" onPress={() => setMinCount(0)} />
    </View>
  );

  return (
    <View style={styles.container}>
      <StationMap
        ref={mapRef}
        stations={stations}
        mode={mode}
        selectedId={selectedId}
        onSelect={openStation}
        onPressMap={() => {
          if (selected) closeStation();
          searchRef.current?.blur();
        }}
        user={isReal ? coords : null}
        bottomInset={snapPoints[sheetIndex]}
        topInset={searchTop + TOUCH + 8}
      />

      {/* Floating search bar with the profile button. */}
      <View style={[styles.top, { top: searchTop }]} pointerEvents="box-none">
        <IconButton
          icon="person.fill"
          label="Profiel"
          variant="floating"
          size={TOUCH + 8}
          onPress={() => router.push("/profile")}
        />
        <View style={[styles.search, floating]}>
          <SymbolView name="magnifyingglass" tintColor={colors.black} size={18} weight="semibold" />
          <TextInput
            ref={searchRef}
            value={query}
            onChangeText={setQuery}
            onFocus={() => {
              if (selected) closeStation();
              setBrowseIndex(2);
            }}
            placeholder="Waar wil je naartoe?"
            placeholderTextColor={colors.text2}
            style={styles.searchInput}
            autoCorrect={false}
            returnKeyType="search"
            accessibilityLabel="Zoek een station"
          />
          {query ? (
            <IconButton
              icon="xmark"
              label="Zoekterm wissen"
              size={28}
              onPress={() => setQuery("")}
            />
          ) : null}
        </View>
      </View>

      <BottomSheet
        snapPoints={snapPoints}
        index={sheetIndex}
        onIndexChange={setSheetIndex}
        accessory={
          sheetIndex < 2 ? (
            <IconButton
              icon={isReal ? "location.fill" : "location"}
              label="Mijn locatie"
              variant="floating"
              size={TOUCH + 8}
              onPress={locate}
            />
          ) : null
        }
        header={
          selected ? (
            <StationDetailHeader station={selected} onClose={closeStation} />
          ) : (
            browseHeader
          )
        }
      >
        {selected ? (
          <StationDetailBody station={selected} onSelect={openStation} />
        ) : (
          <FlatList<StationWithDistance>
            data={searching ? results : loading ? [] : nearby}
            keyExtractor={(s) => s.id}
            ListHeaderComponent={loading && !searching ? undefined : listHeader}
            ListEmptyComponent={listEmpty}
            renderItem={({ item }) => (
              <StationListItem
                station={item}
                mode={mode}
                distance={item.distance}
                onPress={() => openStation(item)}
              />
            )}
            contentContainerStyle={{ paddingBottom: insets.bottom + 24 }}
            keyboardShouldPersistTaps="handled"
            keyboardDismissMode="on-drag"
            refreshControl={
              <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.black} />
            }
            initialNumToRender={12}
          />
        )}
      </BottomSheet>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.white },
  top: { position: "absolute", left: 12, right: 12, flexDirection: "row", gap: 8 },
  search: {
    flex: 1,
    height: TOUCH + 8,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingLeft: 16,
    paddingRight: 8,
    backgroundColor: colors.white,
    borderRadius: radius.m,
  },
  searchInput: { ...type.bodyStrong, flex: 1, color: colors.black, height: "100%" },
  browseHeader: { paddingTop: 4 },
  notices: { paddingHorizontal: 16, gap: 8 },
  notice: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    minHeight: TOUCH,
    paddingHorizontal: 12,
    borderRadius: radius.m,
    backgroundColor: colors.fill,
  },
  noticeText: { ...type.caption, flex: 1, color: colors.black, fontSize: 14 },
  noticeAction: { ...type.bodyStrong, color: colors.black, textDecorationLine: "underline" },
  sectionTitle: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "baseline",
    paddingHorizontal: 16,
    paddingTop: 20,
    paddingBottom: 6,
  },
  sectionText: { ...type.headline, color: colors.black },
  sectionRight: { ...type.caption, color: colors.text2 },
  chips: { flexDirection: "row", gap: 8, paddingHorizontal: 16, paddingBottom: 4 },
  chip: {
    minHeight: 36,
    minWidth: 52,
    paddingHorizontal: 14,
    borderRadius: 18,
    backgroundColor: colors.fill,
    alignItems: "center",
    justifyContent: "center",
  },
  chipActive: { backgroundColor: colors.black },
  chipText: { ...type.bodyStrong, fontSize: 15, color: colors.black },
  chipTextActive: { color: colors.white },
  empty: { padding: 16, gap: 12 },
  emptyText: { ...type.body, color: colors.text2 },
});
