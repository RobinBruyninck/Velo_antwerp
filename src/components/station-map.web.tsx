import { useImperativeHandle, type Ref } from "react";
import { StyleSheet, Text, View } from "react-native";

import { colors, type } from "@/constants/theme";
import type { Station } from "@/lib/citybikes";
import type { Coords } from "@/lib/geo";

export type StationMapHandle = {
  focus: (target: Coords, zoomedIn?: boolean) => void;
  fitRoute: (coordinates: Coords[]) => void;
};

type Props = {
  ref?: Ref<StationMapHandle>;
  stations: Station[];
  selectedId: string | null;
  onSelect: (station: Station) => void;
  onPressMap: () => void;
  user: Coords | null;
  place: Coords | null;
  route: Coords[] | null;
  routeDone?: Coords[] | null;
  arrows?: unknown[];
  turn?: Coords | null;
  follow: { user: Coords; heading: number | null } | null;
  bottomInset: number;
  topInset: number;
};

/** Web fallback: react-native-maps has no web support. The sheet and list still work. */
export function StationMap({ ref, topInset }: Props) {
  useImperativeHandle(ref, () => ({ focus: () => {}, fitRoute: () => {} }));
  return (
    <View style={[styles.wrap, { paddingTop: topInset + 24 }]}>
      <Text style={styles.text}>De kaart werkt in de app op je iPhone.</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    ...StyleSheet.absoluteFill,
    backgroundColor: colors.fill,
    alignItems: "center",
  },
  text: { ...type.body, color: colors.text2 },
});
