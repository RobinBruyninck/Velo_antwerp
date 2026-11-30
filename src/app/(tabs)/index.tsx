import BottomSheet, { BottomSheetFlatList, BottomSheetView } from "@gorhom/bottom-sheet";
import { SymbolView } from "expo-symbols";
import { useEffect, useMemo, useRef, useState, type ComponentRef } from "react";
import {
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  TextInput,
  useWindowDimensions,
  View,
} from "react-native";
import Animated, { useAnimatedStyle, useSharedValue } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Button } from "@/components/button";
import { IconButton } from "@/components/icon-button";
import { ListSkeleton } from "@/components/list-skeleton";
import { MapLegend } from "@/components/map-legend";
import {
  ActiveNavPanel,
  ArrivedPanel,
  NavBanner,
  NavHeader,
  RoutePreviewPanel,
} from "@/components/nav-panels";
import { StationDetailBody, StationDetailHeader } from "@/components/station-detail";
import { StationListItem } from "@/components/station-list-item";
import { LastRideCard, RideBar, RidePanel } from "@/components/ride";
import { PlaceRow, TripBody, TripHeader } from "@/components/trip-panel";
import { StationMap, type StationMapHandle } from "@/components/station-map";
import { StatusBanner } from "@/components/status-banner";
import { colors, floating, radius, space, TOUCH, type } from "@/constants/theme";
import type { Station } from "@/lib/citybikes";
import { formatTime } from "@/lib/geo";
import { arrowsAhead, splitAt } from "@/lib/route-progress";
import { isGeocodingConfigured, searchPlaces, type Place } from "@/lib/geocoding";
import { bump, tick } from "@/lib/haptics";
import {
  matchesQuery,
  pickupStation,
  sortByDistance,
  stationsForDestination,
  statusFor,
  type StationWithDistance,
} from "@/lib/stations";
import { useUserLocation } from "@/providers/location-provider";
import { useNav } from "@/providers/navigation-provider";
import { useRide } from "@/providers/ride-provider";
import { useSelection } from "@/providers/selection-provider";
import { useStations } from "@/providers/stations-provider";
import { useUserData } from "@/providers/user-data-provider";

function SectionTitle({ children, right }: { children: string; right?: string }) {
  return (
    <View style={styles.sectionTitle}>
      <Text style={styles.sectionText} accessibilityRole="header">
        {children}
      </Text>
      {right ? <Text style={styles.sectionRight}>{right}</Text> : null}
    </View>
  );
}

/** Height of the iOS tab bar above the home indicator. */
const TAB_BAR_HEIGHT = 49;

export default function HomeScreen() {
  const insets = useSafeAreaInsets();
  const { height } = useWindowDimensions();
  const { stations, loading, lastFetched, refresh } = useStations();
  const { coords, isReal, denied, request } = useUserLocation();
  const { favourites } = useUserData();
  const { selectedId, select } = useSelection();
  const { nav, trip, setTrip } = useNav();
  const { ride } = useRide();

  const mapRef = useRef<StationMapHandle>(null);
  const sheetRef = useRef<BottomSheet>(null);
  const searchRef = useRef<ComponentRef<typeof TextInput>>(null);
  const sheetPosition = useSharedValue(height);

  const [query, setQuery] = useState("");
  const [sheetIndex, setSheetIndex] = useState(0);
  const [refreshing, setRefreshing] = useState(false);
  // Address results belong to the query they were fetched for, so stale ones never show.
  const [placeResults, setPlaceResults] = useState<{ query: string; places: Place[] } | null>(null);
  const coordsRef = useRef(coords);
  useEffect(() => {
    coordsRef.current = coords;
  }, [coords]);

  const searchTop = insets.top + space.s;
  const topInset = searchTop + TOUCH + space.s;
  // The native tab bar covers the bottom of the screen, except while navigating (then it hides).
  const tabsVisible = nav.phase !== "active";
  const barSpace = tabsVisible ? TAB_BAR_HEIGHT + insets.bottom : 0;
  const snapPoints = useMemo(
    () => [
      tabsVisible ? 190 : 200 + insets.bottom,
      Math.round(height * 0.52) - barSpace,
      height - topInset - space.m - barSpace,
    ],
    [height, insets.bottom, topInset, tabsVisible, barSpace],
  );

  const navigating = nav.phase !== "idle";
  const selected = useMemo(
    () => (selectedId ? stations.find((s) => s.id === selectedId) : undefined),
    [stations, selectedId],
  );

  const sorted = useMemo(() => sortByDistance(stations, coords), [stations, coords]);
  const searching = query.trim().length > 0;
  const results = useMemo(
    () => (searching ? sorted.filter((s) => matchesQuery(s, query)) : []),
    [sorted, query, searching],
  );
  // Nearest station that is neither empty nor full: good to take or return a bike.
  const best = useMemo(() => sorted.find((s) => statusFor(s) === "ok"), [sorted]);
  const saved = useMemo(() => sorted.filter((s) => favourites.has(s.id)), [sorted, favourites]);
  const nearby = useMemo(() => sorted.filter((s) => s.id !== best?.id), [sorted, best]);

  // Addresses: wait until typing pauses, then ask Mapbox (at most one request per pause).
  const placeQuery = query.trim();
  useEffect(() => {
    if (placeQuery.length < 3 || !isGeocodingConfigured) return;
    let cancelled = false;
    const timer = setTimeout(() => {
      searchPlaces(placeQuery, coordsRef.current)
        .then((places) => {
          if (!cancelled) setPlaceResults({ query: placeQuery, places });
        })
        .catch(() => {
          if (!cancelled) setPlaceResults({ query: placeQuery, places: [] });
        });
    }, 350);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [placeQuery]);
  const places = placeResults?.query === placeQuery ? placeResults.places : [];

  // A destination was chosen: show it with the stations to leave your bike at.
  useEffect(() => {
    if (!trip) return;
    const { options } = stationsForDestination(trip, stations);
    const pickup = pickupStation(coords, stations);
    // Frame the whole trip: you (and your bike), the destination and where to park.
    mapRef.current?.fitRoute([
      trip,
      ...options,
      ...(pickup ? [pickup] : []),
      ...(isReal ? [coords] : []),
    ]);
    sheetRef.current?.snapToIndex(1);
    // Only when the destination changes, not on every data refresh.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [trip?.id]);

  function choosePlace(place: Place) {
    tick();
    searchRef.current?.blur();
    setQuery("");
    select(null);
    setTrip(place);
  }

  function clearTrip() {
    setTrip(null);
    sheetRef.current?.snapToIndex(0);
  }

  // Another screen (profile) can open a station: bring it into view.
  useEffect(() => {
    if (!selected) return;
    mapRef.current?.focus(selected);
    sheetRef.current?.snapToIndex(1);
    // Only when the selection itself changes, not on every data refresh.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedId]);

  // A ride just started: show the ride panel half open, so you see it happen.
  useEffect(() => {
    if (ride) sheetRef.current?.snapToIndex(1);
  }, [ride?.startedAt]); // eslint-disable-line react-hooks/exhaustive-deps

  // Route states drive the sheet height and the camera.
  const previewRoute = nav.phase === "preview" ? nav.route : null;
  useEffect(() => {
    if (nav.phase === "preview" || nav.phase === "arrived") sheetRef.current?.snapToIndex(1);
    if (nav.phase === "active") sheetRef.current?.snapToIndex(0);
  }, [nav.phase]);
  useEffect(() => {
    if (previewRoute) mapRef.current?.fitRoute(previewRoute.coordinates);
  }, [previewRoute]);

  function openStation(station: Station) {
    if (navigating) return;
    tick();
    searchRef.current?.blur();
    select(station.id);
    sheetRef.current?.snapToIndex(1);
    mapRef.current?.focus(station);
  }

  function closeStation() {
    select(null);
    sheetRef.current?.snapToIndex(trip ? 1 : 0);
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

  // The location button rides on top of the sheet and fades out near the top.
  const accessoryStyle = useAnimatedStyle(() => {
    const y = sheetPosition.get();
    return {
      transform: [{ translateY: y - TOUCH - space.l - space.s }],
      opacity: y < height * 0.4 ? 0 : 1,
    };
  });

  const listHeader = searching ? (
    <View>
      {places.length ? (
        <>
          <SectionTitle>Adressen</SectionTitle>
          {places.map((p) => (
            <PlaceRow key={p.id} place={p} onPress={() => choosePlace(p)} />
          ))}
        </>
      ) : !isGeocodingConfigured && placeQuery.length >= 3 ? (
        <Text style={styles.searchNote}>
          Adressen zoeken werkt zodra de Mapbox-token ingesteld is.
        </Text>
      ) : null}
      <SectionTitle right={`${results.length}`}>
        {results.length ? "Stations" : `Geen station voor '${placeQuery}'`}
      </SectionTitle>
    </View>
  ) : (
    <View>
      <View style={styles.notices}>
        <LastRideCard />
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
          distance={best.distance}
          onPress={() => openStation(best)}
          highlight={isReal ? "Dichtstbij" : "Dichtstbij Groenplaats"}
        />
      ) : null}

      {saved.length ? (
        <>
          <SectionTitle>Opgeslagen</SectionTitle>
          {saved.map((s) => (
            <StationListItem
              key={`fav-${s.id}`}
              station={s}
              distance={isReal ? s.distance : undefined}
              onPress={() => openStation(s)}
            />
          ))}
        </>
      ) : null}

      <SectionTitle right={lastFetched ? `Live · ${formatTime(lastFetched)}` : undefined}>
        In de buurt
      </SectionTitle>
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
        Geen stations geladen. Trek omlaag om opnieuw te proberen.
      </Text>
    </View>
  );

  function sheetContent() {
    if (nav.phase !== "idle") {
      return (
        <BottomSheetView style={styles.sheetBody}>
          <View style={styles.sheetHeader}>
            <NavHeader nav={nav} />
          </View>
          {nav.phase === "preview" ? <RoutePreviewPanel nav={nav} /> : null}
          {nav.phase === "active" ? <ActiveNavPanel nav={nav} /> : null}
          {nav.phase === "arrived" ? <ArrivedPanel nav={nav} /> : null}
        </BottomSheetView>
      );
    }
    if (selected) {
      return (
        <>
          <View style={styles.sheetHeader}>
            <StationDetailHeader station={selected} onClose={closeStation} />
          </View>
          <StationDetailBody station={selected} onSelect={openStation} />
        </>
      );
    }
    if (trip && !searching) {
      return (
        <>
          <View style={styles.sheetHeader}>
            <TripHeader trip={trip} onClose={clearTrip} />
          </View>
          <TripBody trip={trip} onOpenStation={openStation} onDone={clearTrip} />
        </>
      );
    }
    if (ride && !searching) {
      return <RidePanel onOpenStation={openStation} />;
    }
    return (
      <>
        <View style={styles.sheetHeader}>
          <MapLegend />
        </View>
        <BottomSheetFlatList<StationWithDistance>
          data={searching ? results : loading ? [] : nearby}
          keyExtractor={(s: StationWithDistance) => s.id}
          ListHeaderComponent={loading && !searching ? undefined : listHeader}
          ListEmptyComponent={listEmpty}
          renderItem={({ item }: { item: StationWithDistance }) => (
            <StationListItem
              station={item}
              distance={item.distance}
              onPress={() => openStation(item)}
            />
          )}
          contentContainerStyle={{ paddingBottom: space.xl }}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={onRefresh}
              tintColor={colors.black}
            />
          }
          initialNumToRender={12}
        />
      </>
    );
  }

  // Active navigation: split the route where you are (grey behind, black ahead) with arrows.
  // Rounded to 5 m so the lines are not rebuilt on every tiny GPS change.
  const activeRoute = nav.phase === "active" ? nav.route : null;
  const activeAlong = nav.phase === "active" ? Math.round(nav.progress.along / 5) * 5 : 0;
  const split = useMemo(
    () =>
      activeRoute
        ? { ...splitAt(activeRoute, activeAlong), arrows: arrowsAhead(activeRoute, activeAlong) }
        : null,
    [activeRoute, activeAlong],
  );
  const route =
    nav.phase === "preview" && nav.route ? nav.route.coordinates : (split?.ahead ?? null);
  const follow = nav.phase === "active" ? { user: nav.user, heading: nav.heading } : null;

  return (
    <View style={styles.container}>
      <StationMap
        ref={mapRef}
        stations={stations}
        selectedId={nav.phase === "idle" ? selectedId : nav.destination.id}
        onSelect={openStation}
        onPressMap={() => {
          searchRef.current?.blur();
          if (selected && !navigating) closeStation();
        }}
        user={isReal ? coords : null}
        place={trip}
        route={route}
        routeDone={split?.done ?? null}
        arrows={split?.arrows}
        follow={follow}
        bottomInset={(snapPoints[sheetIndex] ?? snapPoints[0]) + barSpace}
        topInset={topInset}
      />

      {nav.phase !== "active" ? (
        <RideBar
          top={navigating ? searchTop : topInset + space.xs}
          onPress={() => {
            tick();
            select(null);
            sheetRef.current?.snapToIndex(1);
          }}
        />
      ) : null}

      {nav.phase === "active" ? (
        <NavBanner nav={nav} top={searchTop} />
      ) : navigating ? null : (
        <View style={[styles.top, { top: searchTop }]} pointerEvents="box-none">
          <View style={[styles.search, floating]}>
            <SymbolView
              name="magnifyingglass"
              tintColor={colors.text2}
              size={18}
              weight="semibold"
            />
            <TextInput
              ref={searchRef}
              value={query}
              onChangeText={setQuery}
              onFocus={() => {
                if (selected) select(null);
                sheetRef.current?.snapToIndex(2);
              }}
              placeholder="Waar wil je naartoe"
              placeholderTextColor={colors.text2}
              style={styles.searchInput}
              autoCorrect={false}
              returnKeyType="search"
              clearButtonMode="while-editing"
              accessibilityLabel="Zoek een adres of station"
            />
          </View>
        </View>
      )}

      {nav.phase !== "active" ? (
        <Animated.View style={[styles.accessory, accessoryStyle]} pointerEvents="box-none">
          <IconButton
            icon={isReal ? "location.fill" : "location"}
            label="Mijn locatie"
            variant="floating"
            size={TOUCH + space.s}
            onPress={locate}
          />
        </Animated.View>
      ) : null}

      <BottomSheet
        ref={sheetRef}
        index={0}
        snapPoints={snapPoints}
        bottomInset={barSpace}
        enableDynamicSizing={false}
        animatedPosition={sheetPosition}
        onChange={(i) => {
          if (i >= 0) {
            setSheetIndex(i);
            bump();
          }
        }}
        keyboardBehavior="extend"
        backgroundStyle={styles.sheetBackground}
        handleIndicatorStyle={styles.handle}
        style={styles.sheetShadow}
      >
        {sheetContent()}
      </BottomSheet>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.white },
  top: {
    position: "absolute",
    left: space.m,
    right: space.m,
    flexDirection: "row",
    gap: space.s,
  },
  search: {
    flex: 1,
    height: TOUCH + space.s,
    flexDirection: "row",
    alignItems: "center",
    gap: space.s + 2,
    paddingLeft: space.l,
    paddingRight: space.s,
    backgroundColor: colors.white,
    borderRadius: radius.m,
  },
  searchInput: { ...type.body, flex: 1, color: colors.black, height: "100%" },
  accessory: { position: "absolute", top: 0, right: space.l },
  sheetBackground: {
    backgroundColor: colors.white,
    borderRadius: radius.sheet,
  },
  sheetShadow: {
    shadowColor: colors.black,
    shadowOpacity: 0.12,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: -2 },
    elevation: 12,
  },
  handle: { width: 36, height: 5, backgroundColor: colors.fillStrong },
  sheetHeader: { paddingHorizontal: space.l, paddingBottom: space.m },
  sheetBody: { flex: 1, paddingBottom: space.xl },
  notices: { paddingHorizontal: space.l, gap: space.s },
  notice: {
    flexDirection: "row",
    alignItems: "center",
    gap: space.s + 2,
    minHeight: TOUCH,
    paddingHorizontal: space.m,
    borderRadius: radius.m,
    backgroundColor: colors.fill,
  },
  noticeText: { ...type.callout, flex: 1, color: colors.black },
  noticeAction: {
    ...type.headline,
    color: colors.black,
    textDecorationLine: "underline",
  },
  sectionTitle: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "baseline",
    paddingHorizontal: space.l,
    paddingTop: space.l + space.xs,
    paddingBottom: space.s - 2,
  },
  sectionText: { ...type.title3, color: colors.black },
  sectionRight: { ...type.footnote, color: colors.text2 },
  empty: { padding: space.l, gap: space.m },
  searchNote: {
    ...type.callout,
    color: colors.text2,
    paddingHorizontal: space.l,
    paddingTop: space.l,
  },
  emptyText: { ...type.callout, color: colors.text2 },
});
