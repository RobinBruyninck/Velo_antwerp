import * as Sharing from "expo-sharing";
import { SymbolView } from "expo-symbols";
import { useRef, useState, type ComponentRef } from "react";
import { Modal, Share, StyleSheet, Text, useWindowDimensions, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { captureRef } from "react-native-view-shot";

import { Button } from "@/components/button";
import { IconButton } from "@/components/icon-button";
import { PhotoBand } from "@/components/photo-band";
import { colors, space, type } from "@/constants/theme";
import { distance } from "@/lib/geo";
import { success, warning } from "@/lib/haptics";
import { formatKm } from "@/lib/ride-stats";
import type { FinishedRide } from "@/providers/ride-provider";
import { useStations } from "@/providers/stations-provider";

/**
 * A finished ride as a picture for friends: black card, Antwerp photo, the minutes big,
 * from → to and the distance, with a neon Velo strip. Shared as a PNG via the iOS share sheet.
 */
export function ShareRideSheet({
  ride,
  visible,
  onClose,
}: {
  ride: FinishedRide;
  visible: boolean;
  onClose: () => void;
}) {
  const { width } = useWindowDimensions();
  const { getStation } = useStations();
  const card = useRef<ComponentRef<typeof View>>(null);
  const [busy, setBusy] = useState(false);

  const from = getStation(ride.from);
  const to = getStation(ride.to);
  const minutes = Math.max(1, Math.round(ride.seconds / 60));
  const km = from && to && from.id !== to.id ? distance(from, to) / 1000 : null;
  const date = new Date(ride.endedAt).toLocaleDateString("nl-BE", {
    weekday: "long",
    day: "numeric",
    month: "long",
  });
  const cardWidth = Math.min(width - space.l * 2, 360);
  const message =
    `Ik fietste ${minutes} min met Velo` +
    (from && to ? `: ${from.name} → ${to.name}` : "") +
    (km ? ` (${formatKm(km)}).` : ".");

  async function share() {
    setBusy(true);
    try {
      const uri = await captureRef(card, { format: "png", quality: 1, result: "tmpfile" });
      if (await Sharing.isAvailableAsync()) {
        await Sharing.shareAsync(uri, {
          mimeType: "image/png",
          UTI: "public.png",
          dialogTitle: "Rit delen",
        });
      } else {
        await Share.share({ message });
      }
      success();
    } catch {
      // No picture possible: share the ride as text instead.
      warning();
      await Share.share({ message }).catch(() => {});
    } finally {
      setBusy(false);
    }
  }

  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle="pageSheet"
      onRequestClose={onClose}
    >
      <SafeAreaView style={styles.sheet} edges={["bottom"]}>
        <View style={styles.header}>
          <Text style={styles.title} accessibilityRole="header">
            Rit delen
          </Text>
          <IconButton icon="xmark" label="Sluiten" onPress={onClose} size={40} />
        </View>

        <View style={styles.center}>
          {/* This view is what becomes the picture. */}
          <View
            ref={card}
            collapsable={false}
            style={[styles.card, { width: cardWidth }]}
            accessible
            accessibilityLabel={message}
          >
            <PhotoBand
              photo="suikerrui"
              height={Math.round(cardWidth * 0.5)}
              edge={colors.black}
              focusY={40}
              seed={9}
            />
            <View style={styles.brand}>
              <Text style={styles.brandText}>Velo</Text>
              <View style={styles.brandTag}>
                <Text style={styles.brandTagText}>Antwerpen</Text>
              </View>
            </View>

            <View style={styles.body}>
              <Text style={styles.date}>{date}</Text>
              <Text style={styles.minutes}>
                {minutes}
                <Text style={styles.unit}> min</Text>
              </Text>

              {from && to ? (
                <View style={styles.route}>
                  <View style={styles.stop}>
                    <View style={[styles.dot, styles.dotFrom]} />
                    <Text style={styles.stopName} numberOfLines={1}>
                      {from.name}
                    </Text>
                  </View>
                  <View style={styles.line} />
                  <View style={styles.stop}>
                    <View style={[styles.dot, styles.dotTo]} />
                    <Text style={styles.stopName} numberOfLines={1}>
                      {to.name}
                    </Text>
                  </View>
                </View>
              ) : null}
            </View>

            <View style={styles.strip}>
              <SymbolView name="bicycle" tintColor={colors.black} size={18} weight="bold" />
              <Text style={styles.stripText}>Gefietst met Velo</Text>
              {km ? <Text style={styles.stripKm}>{formatKm(km)}</Text> : null}
            </View>
          </View>
        </View>

        <View style={styles.actions}>
          <Button
            label="Delen"
            icon="square.and.arrow.up"
            onPress={share}
            loading={busy}
            disabled={busy}
          />
          <Text style={styles.note}>Afstand in vogelvlucht tussen de stations.</Text>
        </View>
      </SafeAreaView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  sheet: { flex: 1, backgroundColor: colors.white },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: space.l,
    paddingTop: space.l,
  },
  title: { ...type.title2, color: colors.black },
  center: { flex: 1, alignItems: "center", justifyContent: "center" },
  actions: { paddingHorizontal: space.l, paddingBottom: space.l, gap: space.s },
  note: { ...type.footnote, color: colors.text2, textAlign: "center" },

  card: { backgroundColor: colors.black, borderRadius: 20, overflow: "hidden" },
  brand: {
    position: "absolute",
    top: space.l,
    left: space.l,
    flexDirection: "row",
    alignItems: "center",
    gap: space.s,
  },
  brandText: { ...type.title2, color: colors.white },
  brandTag: {
    backgroundColor: colors.neon,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 3,
  },
  brandTagText: { ...type.label, color: colors.black },

  body: { paddingHorizontal: space.xl, paddingBottom: space.xl, gap: space.s },
  date: { ...type.callout, color: colors.white, opacity: 0.7, textTransform: "capitalize" },
  minutes: {
    fontSize: 64,
    lineHeight: 70,
    fontWeight: "800",
    color: colors.white,
    fontVariant: ["tabular-nums"],
  },
  unit: { ...type.title2, color: colors.white },
  route: { gap: 2, marginTop: space.xs },
  stop: { flexDirection: "row", alignItems: "center", gap: space.m },
  dot: { width: 12, height: 12, borderRadius: 6 },
  dotFrom: { backgroundColor: colors.white },
  dotTo: { backgroundColor: colors.neon },
  line: { width: 2, height: 14, marginLeft: 5, backgroundColor: "rgba(255,255,255,0.4)" },
  stopName: { ...type.headline, color: colors.white, flex: 1 },

  strip: {
    flexDirection: "row",
    alignItems: "center",
    gap: space.s,
    paddingHorizontal: space.xl,
    paddingVertical: space.m,
    backgroundColor: colors.neon,
  },
  stripText: { ...type.headline, color: colors.black, flex: 1 },
  stripKm: { ...type.headline, color: colors.black, fontVariant: ["tabular-nums"] },
});
