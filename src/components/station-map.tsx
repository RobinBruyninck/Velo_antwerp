import { useEffect, useImperativeHandle, useMemo, useRef, useState, type Ref } from "react";
import { StyleSheet, Text, useWindowDimensions, View } from "react-native";
import MapView, { Marker, Polyline, type Region } from "react-native-maps";

import { colors } from "@/constants/theme";
import type { Station } from "@/lib/citybikes";
import { CITY_CENTRE, type Coords } from "@/lib/geo";
import { countFor, levelFor, unitFor, type Level } from "@/lib/stations";
import type { Mode } from "@/providers/mode-provider";

export type StationMapHandle = {
  /** Centre on a point, keeping it in the part of the map above the sheet. */
  focus: (target: Coords, zoomedIn?: boolean) => void;
  /** Frame a whole route between the search bar and the sheet. */
  fitRoute: (coordinates: Coords[]) => void;
};

type Props = {
  ref?: Ref<StationMapHandle>;
  stations: Station[];
  mode: Mode;
  selectedId: string | null;
  onSelect: (station: Station) => void;
  onPressMap: () => void;
  user: Coords | null;
  /** Route line to draw (preview or active navigation). */
  route: Coords[] | null;
  /** While navigating: follow the user, heading up. */
  follow: { user: Coords; heading: number | null } | null;
  /** Height of the sheet covering the bottom of the map. */
  bottomInset: number;
  topInset: number;
};

const CITY_DELTA = 0.07;
const STREET_DELTA = 0.012;
/** Zoomed out further than this: stations are grouped into clusters. */
const CLUSTER_FROM = 0.03;

type Cluster = { key: string; latitude: number; longitude: number; stations: Station[] };

/** Grid clustering in the current viewport: cheap and stable for 323 stations. */
function clusterStations(stations: Station[], region: Region): Cluster[] {
  const cellLat = region.latitudeDelta / 8;
  const cellLng = region.longitudeDelta / 5;
  const cells = new Map<string, Station[]>();
  for (const s of stations) {
    const key = `${Math.floor(s.latitude / cellLat)}:${Math.floor(s.longitude / cellLng)}`;
    const list = cells.get(key);
    if (list) list.push(s);
    else cells.set(key, [s]);
  }
  return [...cells.entries()].map(([key, list]) => ({
    key,
    stations: list,
    latitude: list.reduce((a, s) => a + s.latitude, 0) / list.length,
    longitude: list.reduce((a, s) => a + s.longitude, 0) / list.length,
  }));
}

function StationMarker({
  station,
  mode,
  selected,
  onPress,
}: {
  station: Station;
  mode: Mode;
  selected: boolean;
  onPress: () => void;
}) {
  const count = countFor(station, mode);
  const level: Level = levelFor(station, mode);
  return (
    <Marker
      // Re-mount when the look changes, so tracksViewChanges can stay off (fast with 323 markers).
      key={`${station.id}-${mode}-${count}-${selected}`}
      coordinate={station}
      onPress={onPress}
      tracksViewChanges={false}
      anchor={{ x: 0.5, y: 1 }}
      zIndex={selected ? 10 : level === "plenty" ? 3 : level === "few" ? 2 : 1}
      accessibilityLabel={`${station.name}, ${count} ${unitFor(count, mode)}`}
    >
      <View style={styles.pin}>
        <View style={[styles.pinBox, styles[level], selected && styles.selected]}>
          <Text
            style={[
              styles.pinText,
              level === "plenty" && !selected && styles.onBlack,
              level === "none" && !selected && styles.faded,
            ]}
          >
            {station.isOpen ? count : "×"}
          </Text>
        </View>
        <View style={[styles.tail, level === "none" && !selected && styles.tailFaded]} />
      </View>
    </Marker>
  );
}

function ClusterMarker({ cluster, mode, onPress }: { cluster: Cluster; mode: Mode; onPress: () => void }) {
  const total = cluster.stations.reduce((a, s) => a + (s.isOpen ? countFor(s, mode) : 0), 0);
  const size = Math.min(56, 30 + cluster.stations.length * 2);
  return (
    <Marker
      key={`${cluster.key}-${mode}-${total}`}
      coordinate={cluster}
      onPress={onPress}
      tracksViewChanges={false}
      anchor={{ x: 0.5, y: 0.5 }}
      accessibilityLabel={`${cluster.stations.length} stations, samen ${total} ${unitFor(total, mode)}`}
    >
      <View style={[styles.cluster, { width: size, height: size, borderRadius: size / 2 }]}>
        <Text style={styles.clusterText}>{total}</Text>
      </View>
    </Marker>
  );
}

function UserMarker({ coords, heading }: { coords: Coords; heading: number | null }) {
  return (
    <Marker
      coordinate={coords}
      anchor={{ x: 0.5, y: 0.5 }}
      zIndex={20}
      tracksViewChanges={false}
      flat
      rotation={heading ?? 0}
      key={heading === null ? "dot" : "arrow"}
    >
      <View style={styles.userHalo}>
        {heading === null ? <View style={styles.userDot} /> : <View style={styles.userArrow} />}
      </View>
    </Marker>
  );
}

export function StationMap({
  ref,
  stations,
  mode,
  selectedId,
  onSelect,
  onPressMap,
  user,
  route,
  follow,
  bottomInset,
  topInset,
}: Props) {
  const mapRef = useRef<MapView>(null);
  const { height } = useWindowDimensions();
  const [region, setRegion] = useState<Region>({
    ...CITY_CENTRE,
    latitudeDelta: CITY_DELTA,
    longitudeDelta: CITY_DELTA,
  });
  const centredOnUser = useRef(false);

  function shiftFor(delta: number) {
    // Move the centre so the target sits in the middle of the visible area.
    const visibleCentre = (topInset + (height - bottomInset)) / 2;
    return ((height / 2 - visibleCentre) / height) * delta;
  }

  function focus(target: Coords, zoomedIn = true) {
    const delta = zoomedIn ? STREET_DELTA : CITY_DELTA;
    mapRef.current?.animateToRegion(
      {
        latitude: target.latitude - shiftFor(delta),
        longitude: target.longitude,
        latitudeDelta: delta,
        longitudeDelta: delta,
      },
      350,
    );
  }

  function fitRoute(coordinates: Coords[]) {
    mapRef.current?.fitToCoordinates(coordinates, {
      edgePadding: { top: topInset + 24, bottom: bottomInset + 24, left: 48, right: 48 },
      animated: true,
    });
  }

  useImperativeHandle(ref, () => ({ focus, fitRoute }));

  // Fly to the user once, the first time GPS comes in.
  useEffect(() => {
    if (user && !centredOnUser.current && !follow) {
      centredOnUser.current = true;
      focus(user);
    }
  });

  // Navigation: follow the user, heading up. Depends on the numbers only, so
  // unrelated re-renders don't move the camera.
  const followLat = follow?.user.latitude;
  const followLng = follow?.user.longitude;
  const followHeading = follow?.heading ?? null;
  const wasFollowing = useRef(false);
  useEffect(() => {
    if (followLat === undefined || followLng === undefined) {
      // Navigation ended: turn the map back to north up.
      if (wasFollowing.current) mapRef.current?.animateCamera({ heading: 0 }, { duration: 400 });
      wasFollowing.current = false;
      return;
    }
    wasFollowing.current = true;
    mapRef.current?.animateCamera(
      {
        center: { latitude: followLat, longitude: followLng },
        heading: followHeading ?? undefined,
        pitch: 0,
        zoom: 17,
      },
      { duration: 600 },
    );
  }, [followLat, followLng, followHeading]);

  const clustered = region.latitudeDelta > CLUSTER_FROM && !follow;
  // The selected or destination station always stays visible on its own.
  const selectedStation = useMemo(
    () => (selectedId ? stations.find((s) => s.id === selectedId) : undefined),
    [stations, selectedId],
  );
  const clusters = useMemo(
    () => (clustered ? clusterStations(stations.filter((s) => s.id !== selectedId), region) : []),
    [clustered, stations, region, selectedId],
  );

  return (
    <MapView
      ref={mapRef}
      style={StyleSheet.absoluteFill}
      initialRegion={region}
      userInterfaceStyle="light"
      mapType="mutedStandard"
      showsPointsOfInterests={false}
      showsBuildings={false}
      showsTraffic={false}
      showsCompass={false}
      showsScale={false}
      toolbarEnabled={false}
      pitchEnabled={false}
      onRegionChangeComplete={setRegion}
      onPress={(e) => {
        // iOS also fires the map press when a marker is tapped.
        if (e.nativeEvent.action !== "marker-press") onPressMap();
      }}
    >
      {route ? (
        <>
          <Polyline
            coordinates={route}
            strokeColor={colors.white}
            strokeWidth={10}
            lineCap="round"
            lineJoin="round"
            zIndex={4}
          />
          <Polyline
            coordinates={route}
            strokeColor={colors.black}
            strokeWidth={6}
            lineCap="round"
            lineJoin="round"
            zIndex={5}
          />
        </>
      ) : null}

      {clustered
        ? clusters.map((c) =>
            c.stations.length === 1 ? (
              <StationMarker
                key={c.stations[0].id}
                station={c.stations[0]}
                mode={mode}
                selected={c.stations[0].id === selectedId}
                onPress={() => onSelect(c.stations[0])}
              />
            ) : (
              <ClusterMarker
                key={c.key}
                cluster={c}
                mode={mode}
                onPress={() =>
                  mapRef.current?.animateToRegion(
                    {
                      latitude: c.latitude,
                      longitude: c.longitude,
                      latitudeDelta: region.latitudeDelta / 3,
                      longitudeDelta: region.longitudeDelta / 3,
                    },
                    350,
                  )
                }
              />
            ),
          )
        : stations.map((s) => (
            <StationMarker
              key={s.id}
              station={s}
              mode={mode}
              selected={s.id === selectedId}
              onPress={() => onSelect(s)}
            />
          ))}

      {clustered && selectedStation ? (
        <StationMarker
          key={selectedStation.id}
          station={selectedStation}
          mode={mode}
          selected
          onPress={() => onSelect(selectedStation)}
        />
      ) : null}

      {follow ? (
        <UserMarker coords={follow.user} heading={follow.heading} />
      ) : user ? (
        <UserMarker coords={user} heading={null} />
      ) : null}
    </MapView>
  );
}

const styles = StyleSheet.create({
  plenty: { backgroundColor: colors.black },
  few: { backgroundColor: colors.white, borderWidth: 2, borderColor: colors.black },
  none: { backgroundColor: colors.white, borderWidth: 1.5, borderColor: "rgba(0,0,0,0.28)" },
  selected: {
    backgroundColor: colors.neon,
    borderWidth: 2,
    borderColor: colors.black,
    transform: [{ scale: 1.2 }],
  },
  pin: { alignItems: "center" },
  pinBox: {
    minWidth: 32,
    height: 32,
    paddingHorizontal: 6,
    borderRadius: 8,
    alignItems: "center",
    justifyContent: "center",
  },
  pinText: { fontSize: 15, fontWeight: "700", color: colors.black, fontVariant: ["tabular-nums"] },
  onBlack: { color: colors.white },
  faded: { color: colors.text3 },
  tail: { width: 2, height: 8, backgroundColor: colors.black },
  tailFaded: { backgroundColor: "rgba(0,0,0,0.28)" },
  cluster: {
    backgroundColor: colors.black,
    borderWidth: 3,
    borderColor: colors.white,
    alignItems: "center",
    justifyContent: "center",
  },
  clusterText: { color: colors.white, fontSize: 15, fontWeight: "700", fontVariant: ["tabular-nums"] },
  userHalo: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: "rgba(0,0,0,0.12)",
    alignItems: "center",
    justifyContent: "center",
  },
  userDot: {
    width: 16,
    height: 16,
    borderRadius: 8,
    backgroundColor: colors.black,
    borderWidth: 3,
    borderColor: colors.white,
  },
  userArrow: {
    width: 0,
    height: 0,
    borderLeftWidth: 8,
    borderRightWidth: 8,
    borderBottomWidth: 18,
    borderLeftColor: "transparent",
    borderRightColor: "transparent",
    borderBottomColor: colors.black,
  },
});
