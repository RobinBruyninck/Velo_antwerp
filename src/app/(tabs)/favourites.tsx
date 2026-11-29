import { Link, router } from "expo-router";
import { useMemo } from "react";
import { FlatList, Pressable, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { Button } from "@/components/button";
import { ModeToggle } from "@/components/mode-toggle";
import { PhotoBand } from "@/components/photo-band";
import { PixelGrid } from "@/components/pixel-grid";
import { ScreenTitle } from "@/components/screen-title";
import { StatusBanner } from "@/components/status-banner";
import { colors, fonts } from "@/constants/theme";
import { distance, formatDistance } from "@/lib/geo";
import { countFor, emptyLabel, unitFor } from "@/lib/stations";
import { useUserLocation } from "@/providers/location-provider";
import { useMode } from "@/providers/mode-provider";
import { useStations } from "@/providers/stations-provider";
import { useUserData } from "@/providers/user-data-provider";

export default function FavouritesScreen() {
  const { stations } = useStations();
  const { favourites, canSave } = useUserData();
  const { mode } = useMode();
  const { coords, isReal } = useUserLocation();

  const list = useMemo(
    () =>
      stations
        .filter((s) => favourites.has(s.id))
        .sort((a, b) => a.name.localeCompare(b.name)),
    [stations, favourites],
  );

  const header = (
    <View>
      <View style={styles.pad}>
        <ScreenTitle
          kicker="Je vaste stations"
          right={list.length ? `${list.length}` : undefined}
          title="Favo"
          highlight="rieten"
        />
      </View>
      <View style={styles.band}>
        <PhotoBand photo="kathedraal" height={150} seed={5} focusY={35} />
      </View>
      <View style={[styles.pad, styles.controls]}>
        {list.length ? <ModeToggle /> : null}
        <StatusBanner />
      </View>
    </View>
  );

  return (
    <SafeAreaView style={styles.container} edges={["top"]}>
      <FlatList
        data={list}
        keyExtractor={(s) => s.id}
        ListHeaderComponent={header}
        contentContainerStyle={styles.content}
        renderItem={({ item, index }) => {
          const count = countFor(item, mode);
          const label = !item.isOpen ? "GESLOTEN" : emptyLabel(item);
          const none = count === 0 || !item.isOpen;
          return (
            <View style={styles.pad}>
              <Link href={{ pathname: "/station/[id]", params: { id: item.id } }} asChild>
                <Pressable style={({ pressed }) => [styles.item, pressed && styles.pressed]}>
                  <View style={styles.itemHead}>
                    <Text style={styles.index}>{String(index + 1).padStart(2, "0")}</Text>
                    <Text style={styles.meta}>
                      N° {item.number}
                      {isReal ? ` · ${formatDistance(distance(coords, item))}` : ""}
                    </Text>
                  </View>
                  <Text style={styles.name} numberOfLines={2}>
                    {item.name}
                  </Text>
                  <View style={styles.itemFoot}>
                    <PixelGrid bikes={item.freeBikes} capacity={item.capacity} size={10} columns={12} />
                    <View style={[styles.badge, none ? styles.badgeEmpty : styles.badgeFull]}>
                      <Text style={[styles.big, !none && styles.onBlack]}>{label ?? count}</Text>
                      {label ? null : (
                        <Text style={[styles.unit, styles.onBlack]}>{unitFor(count, mode)}</Text>
                      )}
                    </View>
                  </View>
                </Pressable>
              </Link>
            </View>
          );
        }}
        ListEmptyComponent={
          <View style={[styles.pad, styles.empty]}>
            <Text style={styles.title}>
              {canSave ? "Nog geen favorieten." : "Log in om favorieten te bewaren."}
            </Text>
            <Text style={styles.body}>
              Open een station en tik op de ster. Het staat dan hier, met live aantallen.
            </Text>
            <Button label="Naar de kaart" onPress={() => router.navigate("/")} />
          </View>
        }
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.neon },
  content: { paddingBottom: 48 },
  pad: { paddingHorizontal: 20 },
  band: { marginTop: 16 },
  controls: { gap: 12, paddingVertical: 12 },
  item: { borderTopWidth: 2, borderTopColor: colors.black, paddingVertical: 16, gap: 8 },
  pressed: { opacity: 0.5 },
  itemHead: { flexDirection: "row", justifyContent: "space-between" },
  index: { color: colors.black, fontFamily: fonts.extraBold, fontSize: 16 },
  meta: { color: colors.black, fontFamily: fonts.bold, fontSize: 13 },
  name: {
    color: colors.black,
    fontFamily: fonts.extraBold,
    fontSize: 34,
    lineHeight: 35,
    letterSpacing: -1.2,
  },
  itemFoot: { flexDirection: "row", alignItems: "flex-end", justifyContent: "space-between", gap: 12 },
  badge: { minWidth: 76, paddingHorizontal: 10, paddingVertical: 6, alignItems: "center" },
  badgeFull: { backgroundColor: colors.black },
  badgeEmpty: { borderWidth: 2, borderColor: colors.black },
  big: { color: colors.black, fontFamily: fonts.extraBold, fontSize: 28, lineHeight: 30 },
  unit: { color: colors.black, fontFamily: fonts.medium, fontSize: 12 },
  onBlack: { color: colors.neon },
  empty: { marginTop: 8, gap: 16, alignItems: "flex-start" },
  title: { color: colors.black, fontFamily: fonts.extraBold, fontSize: 28, letterSpacing: -0.8 },
  body: { color: colors.black, fontFamily: fonts.regular, fontSize: 16, lineHeight: 22 },
});
