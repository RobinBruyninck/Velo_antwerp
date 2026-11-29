import { useEffect, useImperativeHandle, useRef, useState, type Ref } from "react";
import { StyleSheet, Text, useWindowDimensions, View } from "react-native";
import MapView, { Marker } from "react-native-maps";

import { colors, fonts } from "@/constants/theme";
import type { Station } from "@/lib/citybikes";
import { CITY_CENTRE, type Coords } from "@/lib/geo";
import { countFor, levelFor, unitFor, type Level } from "@/lib/stations";
import type { Mode } from "@/providers/mode-provider";

export type StationMapHandle = {
  /** Centre on a point, keeping it in the part of the map above the sheet. */
  focus: (target: Coords, zoomedIn?: boolean) => void;
};

type Props = {
  ref?: Ref<StationMapHandle>;
  stations: Station[];
  mode: Mode;
  selectedId: string | null;
  onSelect: (station: Station) => void;
  onPressMap: () => void;
  user: Coords | null;
  /** Height of the sheet covering the bottom of the map. */
  bottomInset: number;
  topInset: number;
};

const CITY_DELTA = 0.07;
const STREET_DELTA = 0.012;
/** Below this latitudeDelta markers show numbers; above, they are small pixels. */
const DETAIL_FROM = 0.03;

function StationMarker({
  station,
  mode,
  selected,
  detailed,
  onPress,
}: {
  station: Station;
  mode: Mode;
  selected: boolean;
  detailed: boolean;
  onPress: () => void;
}) {
  const count = countFor(station, mode);
  const level: Level = levelFor(station, mode);
  const big = detailed || selected;
  return (
    <Marker
      // Re-mount when the look changes, so tracksViewChanges can stay off (fast with 323 markers).
      key={`${station.id}-${mode}-${count}-${selected}-${big}`}
      coordinate={station}
      onPress={onPress}
      tracksViewChanges={false}
      anchor={{ x: 0.5, y: big ? 1 : 0.5 }}
      zIndex={selected ? 10 : level === "plenty" ? 3 : level === "few" ? 2 : 1}
      accessibilityLabel={`${station.name}, ${count} ${unitFor(count, mode)}`}
    >
      {big ? (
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
          <View
            style={[
              styles.tail,
              level === "plenty" && styles.tailBlack,
              level === "few" && styles.tailBlack,
              level === "none" && styles.tailFaded,
              selected && styles.tailBlack,
            ]}
          />
        </View>
      ) : (
        <View style={[styles.dot, styles[level]]} />
      )}
    </Marker>
  );
}

function UserMarker({ coords }: { coords: Coords }) {
  return (
    <Marker coordinate={coords} anchor={{ x: 0.5, y: 0.5 }} zIndex={20} tracksViewChanges={false}>
      <View style={styles.userHalo}>
        <View style={styles.userDot} />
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
  bottomInset,
  topInset,
}: Props) {
  const mapRef = useRef<MapView>(null);
  const { height } = useWindowDimensions();
  const [detailed, setDetailed] = useState(false);
  const centredOnUser = useRef(false);

  function focus(target: Coords, zoomedIn = true) {
    const delta = zoomedIn ? STREET_DELTA : CITY_DELTA;
    // Shift the centre down so the target sits in the middle of the visible area.
    const visibleCentre = (topInset + (height - bottomInset)) / 2;
    const shift = ((height / 2 - visibleCentre) / height) * delta;
    mapRef.current?.animateToRegion(
      {
        latitude: target.latitude - shift,
        longitude: target.longitude,
        latitudeDelta: delta,
        longitudeDelta: delta,
      },
      350,
    );
  }

  useImperativeHandle(ref, () => ({ focus }));

  // Fly to the user once, the first time GPS comes in.
  useEffect(() => {
    if (user && !centredOnUser.current) {
      centredOnUser.current = true;
      focus(user);
    }
  });

  return (
    <MapView
      ref={mapRef}
      style={StyleSheet.absoluteFill}
      initialRegion={{ ...CITY_CENTRE, latitudeDelta: CITY_DELTA, longitudeDelta: CITY_DELTA }}
      userInterfaceStyle="light"
      mapType="mutedStandard"
      showsPointsOfInterests={false}
      showsBuildings={false}
      showsTraffic={false}
      showsCompass={false}
      showsScale={false}
      toolbarEnabled={false}
      pitchEnabled={false}
      onRegionChangeComplete={(r) => setDetailed(r.latitudeDelta < DETAIL_FROM)}
      onPress={(e) => {
        // iOS also fires the map press when a marker is tapped.
        if (e.nativeEvent.action !== "marker-press") onPressMap();
      }}
    >
      {stations.map((s) => (
        <StationMarker
          key={s.id}
          station={s}
          mode={mode}
          detailed={detailed}
          selected={s.id === selectedId}
          onPress={() => onSelect(s)}
        />
      ))}
      {user ? <UserMarker coords={user} /> : null}
    </MapView>
  );
}

const styles = StyleSheet.create({
  dot: { width: 12, height: 12, borderRadius: 3 },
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
    borderRadius: 6,
    alignItems: "center",
    justifyContent: "center",
  },
  pinText: { fontFamily: fonts.extraBold, fontSize: 15, color: colors.black },
  onBlack: { color: colors.white },
  faded: { color: colors.text3 },
  tail: { width: 2, height: 8 },
  tailBlack: { backgroundColor: colors.black },
  tailFaded: { backgroundColor: "rgba(0,0,0,0.28)" },
  userHalo: {
    width: 28,
    height: 28,
    borderRadius: 14,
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
});
