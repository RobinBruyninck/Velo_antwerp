import { router, type Href } from "expo-router";
import { SymbolView, type SFSymbol } from "expo-symbols";
import * as WebBrowser from "expo-web-browser";
import { useState } from "react";
import { Linking, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import Animated, { FadeIn } from "react-native-reanimated";
import { SafeAreaView } from "react-native-safe-area-context";

import { Button } from "@/components/button";
import { ScreenHeader } from "@/components/screen-header";
import { StatusDot } from "@/components/status-dot";
import { colors, radius, space, TOUCH, type } from "@/constants/theme";
import { tick } from "@/lib/haptics";
import { euro, PASSES } from "@/lib/passes";
import type { Status } from "@/lib/stations";

/** Velo Antwerpen customer service, as given in Velo's own replies to customers. */
const PHONE_LABEL = "03 206 50 30";
const PHONE_URL = "tel:+3232065030";
const MAIL = "info@velo-antwerpen.be";

const call = () => Linking.openURL(PHONE_URL).catch(() => {});
const mail = () => Linking.openURL(`mailto:${MAIL}`).catch(() => {});

/** One tip: an icon and one short line. With `onPress` it is a tappable action. */
type Tip = { icon: SFSymbol; text: string; onPress?: () => void };
type Topic = {
  id: string;
  icon: SFSymbol;
  title: string;
  tips: Tip[];
  dots?: boolean;
  shop?: boolean;
};

const callTip = (text: string): Tip => ({ icon: "phone.fill", text, onPress: call });

const TOPICS: Topic[] = [
  {
    id: "defect",
    icon: "wrench.and.screwdriver.fill",
    title: "Defecte fiets",
    tips: [
      { icon: "arrow.uturn.left", text: "Zet hem terug en neem een andere" },
      { icon: "number", text: "Onthoud het nummer op de fiets" },
      { icon: "exclamationmark.triangle.fill", text: "Je rit loopt tot hij in een station staat" },
      callTip("Meld het defect aan Velo"),
    ],
  },
  {
    id: "station",
    icon: "exclamationmark.triangle.fill",
    title: "Station kapot",
    tips: [
      { icon: "lock.open.fill", text: "Probeer een ander slot" },
      { icon: "display", text: "Kijk op het scherm of je rit stopte" },
      { icon: "map.fill", text: "Kies een ander station op de kaart" },
      callTip("Meld het met het nummer (N°)"),
    ],
  },
  {
    id: "ride",
    icon: "bicycle",
    title: "Nemen en terugzetten",
    tips: [
      { icon: "creditcard.fill", text: "Ontgrendel met je Velo-kaart of -app" },
      { icon: "hand.tap.fill", text: "Tik hier op Fiets nemen: je timer loopt" },
      { icon: "timer", text: "Tot 30 minuten is inbegrepen" },
      { icon: "lock.fill", text: "Klik hem vast en check het scherm" },
      { icon: "parkingsign", text: "Vol? De kaart toont vrije plaatsen" },
    ],
  },
  {
    id: "card",
    icon: "creditcard.fill",
    title: "Kaart verloren",
    tips: [
      callTip("Bel Velo om je kaart te blokkeren"),
      { icon: "plus.rectangle.fill", text: "Vraag meteen een nieuwe kaart" },
    ],
  },
  {
    id: "app",
    icon: "iphone",
    title: "De app",
    dots: true,
    tips: [
      { icon: "location.north.line.fill", text: "De neon pijl wijst de weg" },
      { icon: "speaker.wave.2.fill", text: "Een stem zegt waar je afslaat" },
      { icon: "magnifyingglass", text: "Zoek een adres in de zoekbalk" },
      { icon: "gyroscope", text: "Kompas fout? Beweeg je telefoon in een 8" },
    ],
  },
  {
    id: "pass",
    icon: "ticket.fill",
    title: "Abonnement",
    shop: true,
    tips: PASSES.map((p) => ({
      icon: p.icon,
      text: `${p.name}: ${euro(p.price)} voor ${p.duration}`,
    })),
  },
];

const DOTS: { status: Status; text: string }[] = [
  { status: "ok", text: "Fietsen en plaatsen" },
  { status: "empty", text: "Leeg" },
  { status: "full", text: "Vol" },
];

const CONTACT: { icon: SFSymbol; label: string; onPress: () => void }[] = [
  { icon: "phone.fill", label: "Bellen", onPress: call },
  { icon: "envelope.fill", label: "Mailen", onPress: mail },
  {
    icon: "safari.fill",
    label: "Website",
    onPress: () => {
      WebBrowser.openBrowserAsync("https://www.velo-antwerpen.be").catch(() => {});
    },
  },
];

function TipRow({ tip }: { tip: Tip }) {
  const action = Boolean(tip.onPress);
  const content = (
    <>
      <View style={[styles.tipIcon, action && styles.tipIconAction]}>
        <SymbolView
          name={tip.icon}
          tintColor={action ? colors.neon : colors.black}
          size={16}
          weight="semibold"
        />
      </View>
      <Text style={[styles.tipText, action && styles.tipTextAction]}>{tip.text}</Text>
      {action ? (
        <SymbolView name="chevron.right" tintColor={colors.black} size={13} weight="semibold" />
      ) : null}
    </>
  );
  return tip.onPress ? (
    <Pressable
      onPress={tip.onPress}
      style={({ pressed }) => [styles.tip, pressed && styles.pressed]}
      accessibilityRole="button"
      accessibilityHint={`Belt ${PHONE_LABEL}`}
    >
      {content}
    </Pressable>
  ) : (
    <View style={styles.tip}>{content}</View>
  );
}

/** Help tab: six tiles; tap one for short tips with icons. Contact Velo at the bottom. */
export default function HelpScreen() {
  const [open, setOpen] = useState<string | null>(null);
  const topic = TOPICS.find((t) => t.id === open);

  return (
    <SafeAreaView style={styles.container} edges={["top"]}>
      <ScrollView contentContainerStyle={styles.content} contentInsetAdjustmentBehavior="automatic">
        <ScreenHeader title="Help" back={false} />

        <View style={styles.grid}>
          {TOPICS.map((t) => {
            const selected = t.id === open;
            return (
              <Pressable
                key={t.id}
                onPress={() => {
                  tick();
                  setOpen(selected ? null : t.id);
                }}
                style={({ pressed }) => [
                  styles.tile,
                  selected && styles.tileOn,
                  pressed && styles.pressed,
                ]}
                accessibilityRole="button"
                accessibilityState={{ expanded: selected }}
              >
                <View style={[styles.tileIcon, selected && styles.tileIconOn]}>
                  <SymbolView
                    name={t.icon}
                    tintColor={selected ? colors.neon : colors.black}
                    size={24}
                    weight="semibold"
                  />
                </View>
                <Text style={styles.tileTitle} numberOfLines={2}>
                  {t.title}
                </Text>
              </Pressable>
            );
          })}
        </View>

        {topic ? (
          <Animated.View key={topic.id} entering={FadeIn.duration(180)} style={styles.detail}>
            <Text style={styles.detailTitle} accessibilityRole="header">
              {topic.title}
            </Text>
            {topic.dots ? (
              <View style={styles.dots}>
                {DOTS.map((d) => (
                  <View key={d.text} style={styles.dot}>
                    <StatusDot status={d.status} size={20} />
                    <Text style={styles.dotText}>{d.text}</Text>
                  </View>
                ))}
              </View>
            ) : null}
            {topic.tips.map((tip) => (
              <TipRow key={tip.text} tip={tip} />
            ))}
            {topic.shop ? (
              <Button
                label="Pas kopen"
                icon="ticket.fill"
                onPress={() => router.push("/passes" as Href)}
              />
            ) : null}
          </Animated.View>
        ) : (
          <Text style={[styles.hint, styles.margin]}>Tik op een onderwerp.</Text>
        )}

        {/* Contact, compact: call, mail, website. */}
        <View style={[styles.contact, styles.margin]}>
          <Text style={styles.contactTitle}>Velo bereiken</Text>
          <View style={styles.contactRow}>
            {CONTACT.map((c) => (
              <Pressable
                key={c.label}
                onPress={() => {
                  tick();
                  c.onPress();
                }}
                style={({ pressed }) => [styles.contactButton, pressed && styles.pressed]}
                accessibilityRole="button"
                accessibilityLabel={c.label === "Bellen" ? `Bel Velo, ${PHONE_LABEL}` : c.label}
              >
                <SymbolView name={c.icon} tintColor={colors.black} size={20} weight="semibold" />
                <Text style={styles.contactLabel}>{c.label}</Text>
              </Pressable>
            ))}
          </View>
          <Text style={styles.note}>{`${PHONE_LABEL} · ${MAIL}`}</Text>
        </View>

        <Text style={[styles.note, styles.margin]}>Schoolproject, niet de officiële Velo-app.</Text>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.white },
  content: { paddingBottom: space.xxl, gap: space.xl },
  margin: { marginHorizontal: space.l },
  pressed: { opacity: 0.85 },
  hint: { ...type.callout, color: colors.text2 },
  note: { ...type.footnote, color: colors.text2 },

  grid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: space.s,
    paddingHorizontal: space.l,
  },
  tile: {
    width: "31%",
    flexGrow: 1,
    minHeight: 108,
    padding: space.m,
    gap: space.s,
    borderRadius: radius.m,
    backgroundColor: colors.fill,
    justifyContent: "space-between",
  },
  tileOn: { backgroundColor: colors.neon },
  tileIcon: {
    width: 44,
    height: 44,
    borderRadius: radius.s,
    backgroundColor: colors.neon,
    alignItems: "center",
    justifyContent: "center",
  },
  tileIconOn: { backgroundColor: colors.black },
  tileTitle: { ...type.subheadline, fontWeight: "600", color: colors.black },

  detail: { marginHorizontal: space.l, gap: space.xs },
  detailTitle: { ...type.title3, color: colors.black, marginBottom: space.s },
  tip: { flexDirection: "row", alignItems: "center", gap: space.m, minHeight: TOUCH },
  tipIcon: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: colors.fill,
    alignItems: "center",
    justifyContent: "center",
  },
  tipIconAction: { backgroundColor: colors.black },
  tipText: { ...type.body, color: colors.black, flex: 1 },
  tipTextAction: { fontWeight: "600" },
  dots: { flexDirection: "row", flexWrap: "wrap", gap: space.l, marginBottom: space.s },
  dot: { flexDirection: "row", alignItems: "center", gap: space.s },
  dotText: { ...type.callout, color: colors.black },

  contact: { padding: space.l, borderRadius: radius.m, backgroundColor: colors.fill, gap: space.m },
  contactTitle: { ...type.headline, color: colors.black },
  contactRow: { flexDirection: "row", gap: space.s },
  contactButton: {
    flex: 1,
    minHeight: 64,
    borderRadius: radius.m,
    backgroundColor: colors.white,
    alignItems: "center",
    justifyContent: "center",
    gap: 4,
  },
  contactLabel: { ...type.subheadline, fontWeight: "600", color: colors.black },
});
