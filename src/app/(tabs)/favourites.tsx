import { Link, router } from "expo-router";
import { useMemo } from "react";
import { FlatList, Pressable, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { Button } from "@/components/button";
import { ModeToggle } from "@/components/mode-toggle";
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
    () => stations.filter((s) => favourites.has(s.id)).sort((a, b) => a.name.localeCompare(b.name)),
    [stations, favourites],
  );

  const header = (
    <View style={styles.header}>
      <ScreenTitle kicker="Je vaste stations" title="Favo" highlight="rieten" />
      {list.length ? <ModeToggle /> : null}
      <StatusBanner />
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
          return (
            <Link href={{ pathname: "/station/[id]", params: { id: item.id } }} asChild>
              <Pressable style={({ pressed }) => [styles.card, pressed && styles.pressed]}>
                <View style={styles.cardHead}>
                  <Text style={styles.index}>{String(index + 1).padStart(2, "0")}</Text>
                  <View style={styles.cardText}>
                    <Text style={styles.name} numberOfLines={2}>
                      {item.name}
                    </Text>
                    <Text style={styles.meta}>
                      N° {item.number}
                      {isReal ? ` · ${formatDistance(distance(coords, item))}` : ""}
                      {label ? ` · ${label}` : ""}
                    </Text>
                  </View>
                  <View style={styles.count}>
                    <Text style={[styles.big, count > 0 && item.isOpen && styles.bigActive]}>
                      {count}
                    </Text>
                    <Text style={styles.unit}>{unitFor(count, mode)}</Text>
                  </View>
                </View>
                <PixelGrid bikes={item.freeBikes} capacity={item.capacity} size={12} columns={18} />
              </Pressable>
            </Link>
          );
        }}
        ListEmptyComponent={
          <View style={styles.empty}>
            <PixelGrid bikes={0} capacity={12} size={20} columns={6} />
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
  container: { flex: 1, backgroundColor: colors.black },
  content: { paddingHorizontal: 24, paddingBottom: 48, gap: 12 },
  header: { paddingTop: 16, gap: 16, marginBottom: 8 },
  card: { borderWidth: 1.5, borderColor: colors.white, padding: 16, gap: 14 },
  pressed: { opacity: 0.6 },
  cardHead: { flexDirection: "row", gap: 12 },
  index: { color: colors.neon, fontFamily: fonts.bold, fontSize: 16, width: 24 },
  cardText: { flex: 1 },
  name: { color: colors.white, fontFamily: fonts.extraBold, fontSize: 22, letterSpacing: -0.5 },
  meta: { color: colors.muted, fontFamily: fonts.medium, fontSize: 13, marginTop: 2 },
  count: { alignItems: "flex-end" },
  big: { color: colors.white, fontFamily: fonts.extraBold, fontSize: 40, lineHeight: 42 },
  bigActive: { color: colors.neon },
  unit: { color: colors.white, fontFamily: fonts.medium, fontSize: 13 },
  empty: { marginTop: 32, gap: 16, alignItems: "flex-start" },
  title: { color: colors.white, fontFamily: fonts.extraBold, fontSize: 24 },
  body: { color: colors.white, fontFamily: fonts.regular, fontSize: 16, lineHeight: 22 },
});
