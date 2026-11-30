import { SymbolView, type SFSymbol } from "expo-symbols";
import { StatusBar } from "expo-status-bar";
import { useRef, useState, type ComponentRef } from "react";
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Button } from "@/components/button";
import { PhotoBand, PHOTOS } from "@/components/photo-band";
import { StatusDot } from "@/components/status-dot";
import { colors, radius, space, type } from "@/constants/theme";
import { tick } from "@/lib/haptics";
import type { Status } from "@/lib/stations";
import { useOnboarding } from "@/providers/onboarding-provider";
import { useUserLocation } from "@/providers/location-provider";

type Page = {
  photo: keyof typeof PHOTOS;
  focusY: number;
  title: string;
  lead: string;
};

const PAGES: Page[] = [
  {
    photo: "suikerrui",
    focusY: 40,
    title: "Velo in Antwerpen, live",
    lead: "Zie waar een fiets staat en waar je hem kwijt kan. Elke minuut bijgewerkt.",
  },
  {
    photo: "keyserlei",
    focusY: 50,
    title: "De bolletjes",
    lead: "Elk station is een bolletje dat zich vult met fietsen.",
  },
  {
    photo: "centraal",
    focusY: 45,
    title: "Waar ben je?",
    lead: "Met je locatie zie je het station dat het dichtst bij is, en werkt de navigatie. We slaan je locatie niet op.",
  },
];

const FEATURES: { icon: SFSymbol; text: string }[] = [
  { icon: "map.fill", text: "Elk station op één kaart" },
  { icon: "bicycle", text: "Fiets nemen start je rit, met een timer" },
  { icon: "arrow.triangle.turn.up.right.diamond.fill", text: "Navigatie voor de fiets, met stem" },
];

const DOTS: { status: Status; text: string }[] = [
  { status: "ok", text: "Fietsen en vrije plaatsen" },
  { status: "empty", text: "Leeg: geen fietsen" },
  { status: "full", text: "Vol: geen vrije plaats" },
];

/** Neon-backed icon or dot in front of a line of text. */
function Row({ lead, text }: { lead: React.ReactNode; text: string }) {
  return (
    <View style={styles.row}>
      <View style={styles.rowLead}>{lead}</View>
      <Text style={styles.rowText}>{text}</Text>
    </View>
  );
}

/** First open: what the app does, what the dots mean, and why it asks for your location. */
export default function OnboardingScreen() {
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const { finish } = useOnboarding();
  const { request } = useUserLocation();
  const scroller = useRef<ComponentRef<typeof ScrollView>>(null);
  const [page, setPage] = useState(0);
  const last = page === PAGES.length - 1;
  const photoHeight = Math.round(height * 0.38);

  function goTo(index: number) {
    tick();
    scroller.current?.scrollTo({ x: index * width, animated: true });
    setPage(index);
  }

  function onSettle(e: NativeSyntheticEvent<NativeScrollEvent>) {
    const index = Math.round(e.nativeEvent.contentOffset.x / width);
    if (index !== page) {
      tick();
      setPage(index);
    }
  }

  function allowLocation() {
    request();
    finish();
  }

  return (
    <View style={styles.container}>
      <StatusBar style="light" />
      <ScrollView
        ref={scroller}
        horizontal
        pagingEnabled
        bounces={false}
        showsHorizontalScrollIndicator={false}
        onMomentumScrollEnd={onSettle}
        style={styles.flex}
      >
        {PAGES.map((p, i) => (
          <View key={p.title} style={{ width }} accessibilityElementsHidden={i !== page}>
            <PhotoBand photo={p.photo} height={photoHeight} focusY={p.focusY} seed={i + 2} />
            <View style={styles.text}>
              <Text style={styles.title} accessibilityRole="header">
                {p.title}
              </Text>
              <Text style={styles.lead}>{p.lead}</Text>

              {i === 0 ? (
                <View style={styles.rows}>
                  {FEATURES.map((f) => (
                    <Row
                      key={f.text}
                      text={f.text}
                      lead={
                        <View style={styles.icon}>
                          <SymbolView
                            name={f.icon}
                            tintColor={colors.black}
                            size={18}
                            weight="semibold"
                          />
                        </View>
                      }
                    />
                  ))}
                </View>
              ) : null}

              {i === 1 ? (
                <View style={styles.rows}>
                  {DOTS.map((d) => (
                    <Row
                      key={d.text}
                      text={d.text}
                      lead={<StatusDot status={d.status} size={24} />}
                    />
                  ))}
                  <Row
                    text="Jij"
                    lead={<View style={styles.you} accessibilityLabel="Neon bolletje" />}
                  />
                </View>
              ) : null}
            </View>
          </View>
        ))}
      </ScrollView>

      {/* Brand on the photo, skip in the corner. */}
      <View style={[styles.top, { top: insets.top + space.m }]} pointerEvents="box-none">
        <View style={styles.brand}>
          <Text style={styles.brandText}>Velo</Text>
          <View style={styles.brandTag}>
            <Text style={styles.brandTagText}>Antwerpen</Text>
          </View>
        </View>
        {last ? null : (
          <Pressable
            onPress={() => goTo(PAGES.length - 1)}
            style={styles.skip}
            accessibilityRole="button"
            hitSlop={8}
          >
            <Text style={styles.skipText}>Overslaan</Text>
          </Pressable>
        )}
      </View>

      <View style={[styles.bottom, { paddingBottom: insets.bottom + space.l }]}>
        <View style={styles.pager} accessibilityLabel={`Pagina ${page + 1} van ${PAGES.length}`}>
          {PAGES.map((p, i) => (
            <View key={p.title} style={[styles.pagerDot, i === page && styles.pagerDotOn]} />
          ))}
        </View>
        {last ? (
          <>
            <Button label="Locatie toestaan" icon="location.fill" onPress={allowLocation} />
            <Button label="Niet nu" variant="secondary" onPress={finish} />
          </>
        ) : (
          <Button label="Volgende" onPress={() => goTo(page + 1)} />
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.white },
  flex: { flex: 1 },
  text: { paddingHorizontal: space.l, paddingTop: space.s, gap: space.s },
  title: { ...type.largeTitle, color: colors.black },
  lead: { ...type.body, color: colors.text2 },
  rows: { gap: space.m, marginTop: space.m },
  row: { flexDirection: "row", alignItems: "center", gap: space.m },
  rowLead: { width: 36, alignItems: "center" },
  rowText: { ...type.body, color: colors.black, flex: 1 },
  icon: {
    width: 36,
    height: 36,
    borderRadius: radius.s,
    backgroundColor: colors.neon,
    alignItems: "center",
    justifyContent: "center",
  },
  you: {
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: colors.neon,
    shadowColor: colors.black,
    shadowOpacity: 0.35,
    shadowRadius: 3,
    shadowOffset: { width: 0, height: 1 },
  },

  top: {
    position: "absolute",
    left: space.l,
    right: space.l,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  brand: { flexDirection: "row", alignItems: "center", gap: space.s },
  brandText: { ...type.largeTitle, color: colors.white },
  brandTag: {
    backgroundColor: colors.neon,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 3,
  },
  brandTagText: { ...type.label, color: colors.black },
  skip: {
    minHeight: 36,
    paddingHorizontal: space.m,
    borderRadius: 18,
    justifyContent: "center",
    backgroundColor: "rgba(0,0,0,0.45)",
  },
  skipText: { ...type.headline, color: colors.white },

  bottom: { paddingHorizontal: space.l, gap: space.s },
  pager: { flexDirection: "row", justifyContent: "center", gap: 6, marginBottom: space.s },
  pagerDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: colors.fillStrong },
  pagerDotOn: { width: 24, backgroundColor: colors.neon },
});
