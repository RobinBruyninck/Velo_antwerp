import { useEffect, useImperativeHandle, useRef, useState, type Ref } from "react";
import { StyleSheet, useWindowDimensions, View } from "react-native";
import MapView, { Marker, Polyline, type Region } from "react-native-maps";

import { colors } from "@/constants/theme";
import type { Station } from "@/lib/citybikes";
import { CITY_CENTRE, type Coords } from "@/lib/geo";
import type { RouteArrow } from "@/lib/route-progress";
import { StatusDot } from "@/components/status-dot";
import { bikesLabel, slotsLabel, STATUS_LABEL, statusFor } from "@/lib/stations";

export type StationMapHandle = {
  /** Centre on a point, keeping it in the part of the map above the sheet. */
  focus: (target: Coords, zoomedIn?: boolean) => void;
  /** Frame a whole route between the search bar and the sheet. */
  fitRoute: (coordinates: Coords[]) => void;
};

type Props = {
  ref?: Ref<StationMapHandle>;
  stations: Station[];
  selectedId: string | null;
  onSelect: (station: Station) => void;
  onPressMap: () => void;
  user: Coords | null;
  /** Address you are heading to: drawn as a black pin. */
  place: Coords | null;
  /** Route line to draw (preview or active navigation). */
  route: Coords[] | null;
  /** While navigating: the part of the route already behind you, drawn in grey. */
  routeDone?: Coords[] | null;
  /** While navigating: direction arrows on the route ahead. */
  arrows?: RouteArrow[];
  /** While navigating: where the next turn is, marked in neon. */
  turn?: Coords | null;
  /** While navigating: follow the user, heading up. */
  follow: { user: Coords; heading: number | null; speed?: number | null } | null;
  /** Height of the sheet covering the bottom of the map. */
  bottomInset: number;
  topInset: number;
};

const CITY_DELTA = 0.07;
const STREET_DELTA = 0.012;
/** Zoomed out further than this: smaller dots, so the city stays readable. */
const FAR_FROM = 0.035;
/** Only ever called from press handlers, never during render. */
const now = () => Date.now();
const INITIAL_REGION: Region = {
  ...CITY_CENTRE,
  latitudeDelta: CITY_DELTA,
  longitudeDelta: CITY_DELTA,
};

function StationMarker({
  station,
  selected,
  far,
  onPress,
}: {
  station: Station;
  selected: boolean;
  far: boolean;
  onPress: () => void;
}) {
  const status = statusFor(station);
  const size = selected ? 30 : far ? 16 : 22;
  return (
    <Marker
      // Re-mount when the look changes, so tracksViewChanges can stay off (fast with 323 markers).
      key={`${station.id}-${status}-${selected}-${far}`}
      coordinate={station}
      onPress={onPress}
      tracksViewChanges={false}
      anchor={{ x: 0.5, y: 0.5 }}
      zIndex={selected ? 10 : status === "closed" ? 1 : 2}
      accessibilityLabel={`${station.name}, ${STATUS_LABEL[status]}, ${bikesLabel(station.freeBikes)}, ${slotsLabel(station.emptySlots)}`}
    >
      {/* Transparent padding makes the small dot easier to tap. */}
      <View style={[styles.hit, far && !selected && styles.hitFar]}>
        <StatusDot status={status} size={size} selected={selected} />
      </View>
    </Marker>
  );
}

function PlaceMarker({ coords }: { coords: Coords }) {
  return (
    <Marker
      coordinate={coords}
      anchor={{ x: 0.5, y: 1 }}
      zIndex={15}
      tracksViewChanges={false}
      accessibilityLabel="Je bestemming"
    >
      <View style={styles.place}>
        <View style={styles.placeHead}>
          <View style={styles.placeCore} />
        </View>
        <View style={styles.placeTail} />
      </View>
    </Marker>
  );
}

/** White arrow on the black route line, pointing the way to go. */
function ArrowMarker({ arrow, mapHeading }: { arrow: RouteArrow; mapHeading: number }) {
  // Rotate against the map's own rotation, so the arrow follows the street on screen.
  const angle = Math.round((arrow.bearing - mapHeading + 360) % 360);
  return (
    <Marker
      key={`${arrow.latitude}-${angle}`}
      coordinate={arrow}
      anchor={{ x: 0.5, y: 0.5 }}
      zIndex={6}
      tracksViewChanges={false}
      tappable={false}
    >
      <View style={[styles.arrowBox, { transform: [{ rotate: `${angle}deg` }] }]}>
        <View style={styles.arrow} />
      </View>
    </Marker>
  );
}

/** A point some metres away in a compass direction (fine at street scale). */
function ahead(from: Coords, bearingDeg: number, metres: number): Coords {
  const b = (bearingDeg * Math.PI) / 180;
  return {
    latitude: from.latitude + (metres * Math.cos(b)) / 111_320,
    longitude:
      from.longitude +
      (metres * Math.sin(b)) / (111_320 * Math.cos((from.latitude * Math.PI) / 180)),
  };
}

function UserMarker({ coords, heading }: { coords: Coords; heading: number | null }) {
  return (
    <Marker
      coordinate={coords}
      anchor={{ x: 0.5, y: 0.5 }}
      zIndex={20}
      tracksViewChanges={false}
      // The map turns with your heading, so the arrow always points straight up: no rotation.
      key={heading === null ? "dot" : "arrow"}
    >
      {/* A plain neon dot in a soft neon glow: the one thing you find first on the map. */}
      <View style={styles.userHalo} accessibilityLabel="Jouw locatie">
        <View style={styles.userDot}>
          {heading === null ? null : <View style={styles.userArrow} />}
        </View>
      </View>
    </Marker>
  );
}

export function StationMap({
  ref,
  stations,
  selectedId,
  onSelect,
  onPressMap,
  user,
  place,
  route,
  routeDone,
  arrows,
  turn,
  follow,
  bottomInset,
  topInset,
}: Props) {
  const mapRef = useRef<MapView>(null);
  const { height } = useWindowDimensions();
  const [far, setFar] = useState(true);
  const centredOnUser = useRef(false);
  // iOS can also report a marker tap as a map tap: ignore map taps right after a marker tap,
  // otherwise the station opens and closes again.
  const lastMarkerPress = useRef(0);
  function pressMarker(station: Station) {
    lastMarkerPress.current = now();
    onSelect(station);
  }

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
      edgePadding: {
        top: topInset + 24,
        bottom: bottomInset + 24,
        left: 48,
        right: 48,
      },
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
  // Faster means zooming out and looking further ahead: on a bike you need to see the next turn.
  // Bucketed, so small speed changes do not move the camera.
  const followSpeed = follow?.speed ?? 0;
  const pace = followSpeed >= 5.5 ? 2 : followSpeed >= 3 ? 1 : 0;
  const wasFollowing = useRef(false);
  useEffect(() => {
    if (followLat === undefined || followLng === undefined) {
      // Navigation ended: turn the map back to north up.
      if (wasFollowing.current)
        mapRef.current?.animateCamera({ heading: 0, pitch: 0, altitude: 1200 }, { duration: 400 });
      wasFollowing.current = false;
      return;
    }
    wasFollowing.current = true;
    const user = { latitude: followLat, longitude: followLng };
    mapRef.current?.animateCamera(
      {
        // Look ahead: centre a bit in front of you, so you sit low on the screen
        // and see more of the street you are heading into.
        center: followHeading === null ? user : ahead(user, followHeading, [35, 55, 80][pace]),
        heading: followHeading ?? undefined,
        // Tilted and close, like a navigation screen: you see the street ahead of you.
        // Apple Maps ignores `zoom` and uses `altitude`: the camera height in metres.
        // Low and tilted, like a bike computer: you see the street and the next turn.
        pitch: 55,
        altitude: [160, 220, 300][pace],
        zoom: [18, 17.5, 17][pace],
      },
      { duration: 500 },
    );
  }, [followLat, followLng, followHeading, pace]);

  return (
    <MapView
      ref={mapRef}
      style={StyleSheet.absoluteFill}
      initialRegion={INITIAL_REGION}
      userInterfaceStyle="light"
      mapType="mutedStandard"
      showsPointsOfInterests={false}
      showsBuildings={false}
      showsTraffic={false}
      showsCompass={false}
      showsScale={false}
      toolbarEnabled={false}
      // iOS ignores the camera tilt when pitch is off: allow it only while navigating.
      pitchEnabled={Boolean(follow)}
      onRegionChangeComplete={(r: Region) => setFar(r.latitudeDelta > FAR_FROM)}
      onPress={(e) => {
        // iOS also fires the map press when a marker is tapped.
        if (e.nativeEvent.action === "marker-press") return;
        if (now() - lastMarkerPress.current < 400) return;
        onPressMap();
      }}
    >
      {routeDone && routeDone.length > 1 ? (
        <Polyline
          coordinates={routeDone}
          strokeColor="rgba(0,0,0,0.25)"
          strokeWidth={9}
          lineCap="round"
          lineJoin="round"
          zIndex={3}
        />
      ) : null}

      {route ? (
        <>
          <Polyline
            coordinates={route}
            strokeColor={colors.white}
            strokeWidth={14}
            lineCap="round"
            lineJoin="round"
            zIndex={4}
          />
          <Polyline
            coordinates={route}
            strokeColor={colors.black}
            strokeWidth={9}
            lineCap="round"
            lineJoin="round"
            zIndex={5}
          />
        </>
      ) : null}

      {/* With a route on screen only the destination stays: nothing else to look at. */}
      {(route ? stations.filter((s) => s.id === selectedId) : stations).map((s) => (
        <StationMarker
          key={s.id}
          station={s}
          selected={s.id === selectedId}
          far={far && !follow}
          onPress={() => pressMarker(s)}
        />
      ))}

      {(arrows ?? []).map((a, i) => (
        <ArrowMarker key={i} arrow={a} mapHeading={followHeading ?? 0} />
      ))}

      {turn ? (
        <Marker
          coordinate={turn}
          anchor={{ x: 0.5, y: 0.5 }}
          zIndex={8}
          tracksViewChanges={false}
          tappable={false}
          accessibilityLabel="Volgende afslag"
        >
          <View style={styles.turn} />
        </Marker>
      ) : null}

      {place ? <PlaceMarker coords={place} /> : null}

      {follow ? (
        <UserMarker coords={follow.user} heading={follow.heading} />
      ) : user ? (
        <UserMarker coords={user} heading={null} />
      ) : null}
    </MapView>
  );
}

const styles = StyleSheet.create({
  // 44 pt touch target; an almost invisible fill so iOS counts the whole area as tappable.
  hit: {
    width: 44,
    height: 44,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(255,255,255,0.01)",
  },
  hitFar: { width: 30, height: 30 },
  // Next turn: a neon disc with a black ring on the route.
  turn: {
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: colors.neon,
    borderWidth: 4,
    borderColor: colors.black,
  },
  arrowBox: { width: 14, height: 14, alignItems: "center", justifyContent: "center" },
  arrow: {
    width: 0,
    height: 0,
    borderLeftWidth: 5,
    borderRightWidth: 5,
    borderBottomWidth: 8,
    borderLeftColor: "transparent",
    borderRightColor: "transparent",
    borderBottomColor: colors.white,
  },
  place: { alignItems: "center" },
  placeHead: {
    width: 30,
    height: 30,
    borderRadius: 8,
    backgroundColor: colors.black,
    alignItems: "center",
    justifyContent: "center",
  },
  placeCore: { width: 10, height: 10, borderRadius: 2, backgroundColor: colors.white },
  placeTail: { width: 3, height: 10, backgroundColor: colors.black },
  userHalo: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: "rgba(212,255,30,0.35)",
    alignItems: "center",
    justifyContent: "center",
  },
  userDot: {
    width: 18,
    height: 18,
    borderRadius: 9,
    backgroundColor: colors.neon,
    alignItems: "center",
    justifyContent: "center",
    // A soft shadow instead of a ring, so the dot still stands out on the light map.
    shadowColor: colors.black,
    shadowOpacity: 0.35,
    shadowRadius: 3,
    shadowOffset: { width: 0, height: 1 },
  },
  // During navigation: a small black arrow inside the neon dot, turned with your heading.
  userArrow: {
    width: 0,
    height: 0,
    marginTop: -1,
    borderLeftWidth: 4,
    borderRightWidth: 4,
    borderBottomWidth: 8,
    borderLeftColor: "transparent",
    borderRightColor: "transparent",
    borderBottomColor: colors.black,
  },
});
