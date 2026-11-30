import { activateKeepAwakeAsync, deactivateKeepAwake } from "expo-keep-awake";
import { SymbolView } from "expo-symbols";
import { useEffect, useMemo, useRef, useState, type ComponentRef } from "react";
import {
  FlatList,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  useWindowDimensions,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Button } from "@/components/button";
import { FloatingCard } from "@/components/floating-card";
import { IconButton } from "@/components/icon-button";
import {
  ActiveNavPanel,
  ArrivedPanel,
  NavBanner,
  NavHeader,
  RoutePreviewPanel,
} from "@/components/nav-panels";
import { LastRideCard, RideBar } from "@/components/ride";
import { StationCarousel } from "@/components/station-carousel";
import { StationDetailBody, StationDetailHeader } from "@/components/station-detail";
import { StationListItem } from "@/components/station-list-item";
import { StationMap, type StationMapHandle } from "@/components/station-map";
import { StatusBanner } from "@/components/status-banner";
import { PlaceRow, TripBody, TripHeader } from "@/components/trip-panel";
import { colors, floating, radius, space, TOUCH, type } from "@/constants/theme";
import type { Station } from "@/lib/citybikes";
import { formatTime } from "@/lib/geo";
import { isGeocodingConfigured, searchPlaces, type Place } from "@/lib/geocoding";
import { tick } from "@/lib/haptics";
import { arrowsAhead, splitAt } from "@/lib/route-progress";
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

/** Height of the iOS tab bar above the home indicator. */
const TAB_BAR_HEIGHT = 49;
/** Space between the floating card and the tab bar. Negative: the tab bar has its own margin. */
const CARD_GAP = -6;
/** While navigating (no tab bar): a little room above the home indicator. */
const CARD_GAP_NO_TABS = space.s;
/** How many nearby stations the swipe card holds. */
const CAROUSEL_SIZE = 8;

function SectionTitle({ children, right }: { children: string; right?: string }) {
  return (
    <View style={styles.sectionTitle}>
      <View style={styles.sectionLeft}>
        <View style={styles.tick} />
        <Text style={styles.sectionText} accessibilityRole="header">
          {children}
        </Text>
      </View>
      {right ? <Text style={styles.sectionRight}>{right}</Text> : null}
    </View>
  );
}

/**
 * The map tab: the map, a search bar on top and one floating card above the tab bar.
 * The card shows nearby stations (swipe), an opened station, a route, or a trip.
 */
export default function MapScreen() {
  const insets = useSafeAreaInsets();
  const { height } = useWindowDimensions();
  const { stations, loading, lastFetched } = useStations();
  const { coords, isReal, denied, request } = useUserLocation();
  const { favourites } = useUserData();
  const { selectedId, select } = useSelection();
  const { nav, trip, setTrip } = useNav();
  const { ride } = useRide();

  const mapRef = useRef<StationMapHandle>(null);
  const searchRef = useRef<ComponentRef<typeof TextInput>>(null);

  const [query, setQuery] = useState("");
  const [searchOpen, setSearchOpen] = useState(false);
  /** Station of the swipe card now in view: shown in neon on the map. */
  const [peekId, setPeekId] = useState<string | null>(null);
  const [cardHeight, setCardHeight] = useState(150);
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
  const barSpace = tabsVisible ? TAB_BAR_HEIGHT + insets.bottom : insets.bottom;
  const cardBottom = barSpace + (tabsVisible ? CARD_GAP : CARD_GAP_NO_TABS);

  const navigating = nav.phase !== "idle";
  const riding = ride !== null;
  const selected = useMemo(
    () => (selectedId ? stations.find((s) => s.id === selectedId) : undefined),
    [stations, selectedId],
  );

  const sorted = useMemo(() => sortByDistance(stations, coords), [stations, coords]);
  const placeQuery = query.trim();
  const searching = placeQuery.length > 0;
  const results = useMemo(
    () => (searching ? sorted.filter((s) => matchesQuery(s, placeQuery)) : []),
    [sorted, placeQuery, searching],
  );
  const saved = useMemo(() => sorted.filter((s) => favourites.has(s.id)), [sorted, favourites]);

  // The swipe card: riding → where to put the bike back, otherwise → where to take one.
  // Not riding, the first card is the nearest station that is neither empty nor full.
  const carousel = useMemo(() => {
    if (riding) {
      return sorted.filter((s) => s.isOpen && s.emptySlots > 0).slice(0, CAROUSEL_SIZE);
    }
    const best = sorted.find((s) => statusFor(s) === "ok");
    const rest = sorted.filter((s) => s.id !== best?.id && s.isOpen && s.freeBikes > 0);
    return (best ? [best, ...rest] : rest).slice(0, CAROUSEL_SIZE);
  }, [sorted, riding]);

  // Addresses: wait until typing pauses, then ask Mapbox (at most one request per pause).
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

  // A destination was chosen: frame the whole trip.
  useEffect(() => {
    if (!trip) return;
    const { options } = stationsForDestination(trip, stations);
    const pickup = pickupStation(coords, stations);
    mapRef.current?.fitRoute([
      trip,
      ...options,
      ...(pickup ? [pickup] : []),
      ...(isReal ? [coords] : []),
    ]);
    // Only when the destination changes, not on every data refresh.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [trip?.id]);

  // Another tab (Rit, Profiel) can open a station: bring it into view.
  useEffect(() => {
    if (selected) mapRef.current?.focus(selected);
    // Only when the selection itself changes, not on every data refresh.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedId]);

  const previewRoute = nav.phase === "preview" ? nav.route : null;
  useEffect(() => {
    if (previewRoute) mapRef.current?.fitRoute(previewRoute.coordinates);
  }, [previewRoute]);

  function closeSearch() {
    searchRef.current?.blur();
    setQuery("");
    setSearchOpen(false);
  }

  function openStation(station: Station) {
    if (navigating) return;
    tick();
    closeSearch();
    select(station.id);
    mapRef.current?.focus(station);
  }

  function closeStation() {
    select(null);
  }

  function choosePlace(place: Place) {
    tick();
    closeSearch();
    select(null);
    setTrip(place);
  }

  function clearTrip() {
    setTrip(null);
  }

  function locate() {
    tick();
    if (isReal) mapRef.current?.focus(coords);
    else request();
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
  const follow =
    nav.phase === "active" ? { user: nav.user, heading: nav.heading, speed: nav.speed } : null;

  // The next turn, marked in neon on the route (not the arrival: the station shows that).
  const nextStep = nav.phase === "active" ? nav.route.steps[nav.progress.stepIndex] : undefined;
  const nextTurn =
    nextStep && nextStep.maneuver.type !== "arrive" ? nextStep.maneuver.location : null;

  // Navigating: keep the screen on, it sits on the handlebar.
  const navActive = nav.phase === "active";
  useEffect(() => {
    if (!navActive) return;
    activateKeepAwakeAsync("navigation").catch(() => {});
    return () => {
      deactivateKeepAwake("navigation").catch(() => {});
    };
  }, [navActive]);

  /** The one floating card, depending on what you are doing. */
  function card() {
    const onLayout = (e: { nativeEvent: { layout: { height: number } } }) =>
      setCardHeight(e.nativeEvent.layout.height);

    if (nav.phase !== "idle") {
      return (
        <FloatingCard key={`nav-${nav.phase}`} bottom={cardBottom} onLayout={onLayout}>
          <NavHeader nav={nav} />
          {nav.phase === "preview" ? <RoutePreviewPanel nav={nav} /> : null}
          {nav.phase === "active" ? <ActiveNavPanel nav={nav} /> : null}
          {nav.phase === "arrived" ? <ArrivedPanel nav={nav} /> : null}
        </FloatingCard>
      );
    }
    if (selected) {
      return (
        <FloatingCard key={`station-${selected.id}`} bottom={cardBottom} onLayout={onLayout}>
          <StationDetailHeader station={selected} onClose={closeStation} />
          <StationDetailBody station={selected} onSelect={openStation} />
        </FloatingCard>
      );
    }
    if (trip) {
      return (
        <FloatingCard
          key={`trip-${trip.id}`}
          bottom={cardBottom}
          onLayout={onLayout}
          style={{ maxHeight: height * 0.55 }}
        >
          <TripHeader trip={trip} onClose={clearTrip} />
          <TripBody trip={trip} onOpenStation={openStation} onDone={clearTrip} />
        </FloatingCard>
      );
    }
    if (loading || !carousel.length) {
      return (
        <FloatingCard key="empty" bottom={cardBottom} onLayout={onLayout}>
          <Text style={styles.muted}>
            {loading ? "Stations laden" : "Geen stations gevonden. We proberen het zo opnieuw."}
          </Text>
        </FloatingCard>
      );
    }
    return (
      <FloatingCard key={`carousel-${riding}`} bottom={cardBottom} onLayout={onLayout} flush>
        <StationCarousel
          stations={carousel}
          firstLabel={riding ? "Dichtstbij om te zetten" : "Dichtstbij"}
          showDistance={isReal}
          riding={riding}
          onPeek={(s) => {
            setPeekId(s.id);
            mapRef.current?.focus(s);
          }}
          onOpen={openStation}
        />
      </FloatingCard>
    );
  }

  const nearbyList = searching ? results : sorted.slice(0, 30);

  return (
    <View style={styles.container}>
      <StationMap
        ref={mapRef}
        stations={stations}
        selectedId={
          nav.phase === "idle" ? (selectedId ?? (trip ? null : peekId)) : nav.destination.id
        }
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
        turn={nextTurn}
        follow={follow}
        bottomInset={cardBottom + cardHeight}
        topInset={topInset}
      />

      {searchOpen ? null : card()}

      {nav.phase === "active" ? <NavBanner nav={nav} top={searchTop} /> : null}

      {/* Search: a white screen with addresses and stations, over the map. */}
      {searchOpen ? (
        <View style={[styles.searchScreen, { paddingTop: topInset }]}>
          <FlatList<StationWithDistance>
            data={nearbyList}
            keyExtractor={(s) => s.id}
            keyboardShouldPersistTaps="handled"
            keyboardDismissMode="on-drag"
            contentContainerStyle={{ paddingBottom: barSpace + space.xl }}
            ListHeaderComponent={
              searching ? (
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
                  <SectionTitle
                    right={lastFetched ? `Live · ${formatTime(lastFetched)}` : undefined}
                  >
                    In de buurt
                  </SectionTitle>
                </View>
              )
            }
            ListEmptyComponent={
              searching ? (
                <View style={styles.empty}>
                  <Text style={styles.muted}>Zoek op adres, naam, straat of stationsnummer.</Text>
                  <Button
                    label="Zoekterm wissen"
                    variant="secondary"
                    onPress={() => setQuery("")}
                  />
                </View>
              ) : undefined
            }
            renderItem={({ item }) => (
              <StationListItem
                station={item}
                distance={isReal ? item.distance : undefined}
                onPress={() => openStation(item)}
              />
            )}
          />
        </View>
      ) : null}

      {/* Top: search bar, then small notices and the location button. */}
      {navigating ? null : (
        <View style={[styles.top, { top: searchTop }]} pointerEvents="box-none">
          <View style={styles.searchRow}>
            <View style={[styles.search, !searchOpen && floating, searchOpen && styles.searchOpen]}>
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
                  select(null);
                  setSearchOpen(true);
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
            {searchOpen ? (
              <Pressable
                onPress={closeSearch}
                style={styles.cancel}
                accessibilityRole="button"
                hitSlop={8}
              >
                <Text style={styles.cancelText}>Annuleer</Text>
              </Pressable>
            ) : null}
          </View>

          {searchOpen ? null : (
            <View style={styles.underSearch} pointerEvents="box-none">
              <View style={styles.notices} pointerEvents="box-none">
                {riding ? <RideBar onPress={() => select(null)} /> : null}
                <LastRideCard />
                <StatusBanner />
                {denied ? (
                  <Pressable
                    onPress={request}
                    style={[styles.notice, floating]}
                    accessibilityRole="button"
                  >
                    <SymbolView name="location.slash" tintColor={colors.black} size={18} />
                    <Text style={styles.noticeText}>Locatie staat uit</Text>
                    <Text style={styles.noticeAction}>Aanzetten</Text>
                  </Pressable>
                ) : null}
              </View>
              <IconButton
                icon={isReal ? "location.fill" : "location"}
                label="Mijn locatie"
                variant="floating"
                size={TOUCH + space.s}
                onPress={locate}
              />
            </View>
          )}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.white },
  muted: { ...type.callout, color: colors.text2 },

  top: { position: "absolute", left: space.m, right: space.m, gap: space.s },
  searchRow: { flexDirection: "row", alignItems: "center", gap: space.m },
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
  searchOpen: { backgroundColor: colors.fill },
  searchInput: { ...type.body, flex: 1, color: colors.black, height: "100%" },
  cancel: { minHeight: TOUCH, justifyContent: "center" },
  cancelText: { ...type.body, color: colors.black, fontWeight: "600" },
  underSearch: { flexDirection: "row", alignItems: "flex-start", gap: space.s },
  notices: { flex: 1, gap: space.s },
  notice: {
    flexDirection: "row",
    alignItems: "center",
    gap: space.s,
    minHeight: TOUCH,
    paddingHorizontal: space.m,
    borderRadius: 22,
    backgroundColor: colors.white,
    alignSelf: "flex-start",
  },
  noticeText: { ...type.callout, color: colors.black },
  noticeAction: { ...type.headline, color: colors.black, textDecorationLine: "underline" },

  searchScreen: { ...StyleSheet.absoluteFill, backgroundColor: colors.white },
  sectionTitle: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "baseline",
    paddingHorizontal: space.l,
    paddingTop: space.l + space.xs,
    paddingBottom: space.s - 2,
  },
  sectionLeft: { flexDirection: "row", alignItems: "center", gap: space.s, flexShrink: 1 },
  tick: { width: 4, height: 20, borderRadius: 2, backgroundColor: colors.neon },
  sectionText: { ...type.title3, color: colors.black },
  sectionRight: { ...type.footnote, color: colors.text2 },
  searchNote: {
    ...type.callout,
    color: colors.text2,
    paddingHorizontal: space.l,
    paddingTop: space.l,
  },
  empty: { padding: space.l, gap: space.m },
});
