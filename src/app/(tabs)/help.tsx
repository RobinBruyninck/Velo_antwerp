import { SymbolView, type SFSymbol } from "expo-symbols";
import * as WebBrowser from "expo-web-browser";
import { useState, type ReactNode } from "react";
import { Linking, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import Animated, { FadeIn } from "react-native-reanimated";
import { SafeAreaView } from "react-native-safe-area-context";

import { Button } from "@/components/button";
import { ScreenHeader } from "@/components/screen-header";
import { StatusDot } from "@/components/status-dot";
import { colors, radius, space, TOUCH, type } from "@/constants/theme";
import { tick } from "@/lib/haptics";
import type { Status } from "@/lib/stations";

/** Velo Antwerpen customer service, as given in Velo's own replies to customers. */
const PHONE_LABEL = "03 206 50 30";
const PHONE_URL = "tel:+3232065030";
const MAIL = "info@velo-antwerpen.be";

function call() {
  Linking.openURL(PHONE_URL).catch(() => {});
}
function mail() {
  Linking.openURL(`mailto:${MAIL}`).catch(() => {});
}

/** Numbered steps with neon numbers. */
function Steps({ items }: { items: string[] }) {
  return (
    <View style={styles.steps}>
      {items.map((item, i) => (
        <View key={item} style={styles.step}>
          <View style={styles.number}>
            <Text style={styles.numberText}>{i + 1}</Text>
          </View>
          <Text style={styles.body}>{item}</Text>
        </View>
      ))}
    </View>
  );
}

function CallButtons({ withMail = false }: { withMail?: boolean }) {
  return (
    <View style={styles.actions}>
      <Button label={`Bel ${PHONE_LABEL}`} icon="phone.fill" onPress={call} />
      {withMail ? (
        <Button label="Mail Velo" icon="envelope.fill" variant="secondary" onPress={mail} />
      ) : null}
    </View>
  );
}

const DOTS: { status: Status; selected?: boolean; text: string }[] = [
  { status: "ok", text: "Fietsen en vrije plaatsen" },
  { status: "empty", text: "Leeg: geen fietsen" },
  { status: "full", text: "Vol: geen vrije plaats" },
  { status: "closed", text: "Gesloten" },
  { status: "ok", selected: true, text: "Het station dat je bekijkt" },
];

type Topic = { id: string; icon: SFSymbol; title: string; sub: string; body: ReactNode };

/** Built when the screen renders, after the styles below exist. */
function getTopics(): Topic[] {
  return [
    {
      id: "defect",
      icon: "wrench.and.screwdriver.fill",
      title: "Defecte fiets",
      sub: "Lekke band, remmen, ketting",
      body: (
        <>
          <Steps
            items={[
              "Merk je het voor je vertrekt? Zet de fiets meteen terug in het slot en neem een andere.",
              "Meld het defect aan de klantendienst. Geef het station en het nummer op de fiets.",
              "Onderweg kapot? Bel de klantendienst. Laat de fiets niet achter: zolang hij niet in een station zit, loopt je rit verder.",
            ]}
          />
          <CallButtons />
        </>
      ),
    },
    {
      id: "station",
      icon: "exclamationmark.triangle.fill",
      title: "Beschadigd station",
      sub: "Slot of scherm werkt niet",
      body: (
        <>
          <Steps
            items={[
              "Lukt terugzetten niet? Probeer een ander slot in hetzelfde station.",
              "Kijk op het scherm van het station of je rit echt gestopt is.",
              "Werkt het station niet? Kies op de kaart een station in de buurt met een vrije plaats.",
              "Meld het meteen, met het stationsnummer. Dat staat in de app bij N°.",
            ]}
          />
          <CallButtons />
        </>
      ),
    },
    {
      id: "ride",
      icon: "bicycle",
      title: "Fiets nemen of terugzetten",
      sub: "Stappen, rittijd, station vol",
      body: (
        <>
          <Steps
            items={[
              "Neem een fiets met je Velo-kaart of de officiële Velo-app. Tik in deze app op Fiets nemen, dan loopt je timer.",
              "Ritten tot 30 minuten zijn inbegrepen. Langer kost extra.",
              "Zet de fiets stevig in een slot en kijk op het scherm van het station of je rit gestopt is. Tik daarna in de app op Fiets zetten.",
              "Station vol? Tijdens je rit toont de kaart de stations met een vrije plaats, de dichtste eerst.",
            ]}
          />
        </>
      ),
    },
    {
      id: "card",
      icon: "creditcard.fill",
      title: "Velo-kaart verloren",
      sub: "Kaart kwijt of gestolen",
      body: (
        <>
          <Steps
            items={[
              "Bel meteen de klantendienst, zodat niemand anders met je kaart een fiets kan nemen.",
              "Vraag daar hoe je een nieuwe kaart krijgt.",
            ]}
          />
          <CallButtons />
        </>
      ),
    },
    {
      id: "app",
      icon: "iphone",
      title: "De app gebruiken",
      sub: "Bolletjes, rit, navigeren, adres",
      body: (
        <>
          <Text style={styles.subhead}>De bolletjes</Text>
          <View style={styles.dots}>
            {DOTS.map((d) => (
              <View key={d.text} style={styles.dotRow}>
                <View style={styles.dotBox}>
                  <StatusDot status={d.status} size={20} selected={d.selected} />
                </View>
                <Text style={styles.body}>{d.text}</Text>
              </View>
            ))}
            <View style={styles.dotRow}>
              <View style={styles.dotBox}>
                <View style={styles.you} />
              </View>
              <Text style={styles.body}>Jij</Text>
            </View>
          </View>
          <Text style={styles.subhead}>Navigeren</Text>
          <Steps
            items={[
              "Tik op een station en dan op de routeknop met de afstand.",
              "Tik op Start. De kaart draait mee en een stem zegt waar je afslaat.",
              "Sta je nog niet op de route? De neon pijl bovenaan wijst de juiste kant op.",
            ]}
          />
          <Text style={styles.subhead}>Naar een adres</Text>
          <Steps
            items={[
              "Typ een adres in de zoekbalk op de kaart.",
              "Je ziet waar je een fiets neemt en in welk station je hem zet.",
            ]}
          />
          <Text style={styles.note}>
            Wijst het kompas verkeerd? Beweeg je telefoon een paar keer in de vorm van een 8.
          </Text>
        </>
      ),
    },
    {
      id: "other",
      icon: "questionmark.bubble.fill",
      title: "Andere vraag",
      sub: "Abonnement, facturen, iets anders",
      body: (
        <>
          <Text style={styles.body}>
            Voor je abonnement, een factuur of een andere vraag helpt de klantendienst van Velo je
            verder.
          </Text>
          <CallButtons withMail />
          <Button
            label="Naar velo-antwerpen.be"
            icon="safari"
            variant="secondary"
            onPress={() => WebBrowser.openBrowserAsync("https://www.velo-antwerpen.be")}
          />
        </>
      ),
    },
  ];
}

/** Help tab: call Velo at the top, then one row per kind of problem that opens in place. */
export default function HelpScreen() {
  const [open, setOpen] = useState<string | null>(null);

  return (
    <SafeAreaView style={styles.container} edges={["top"]}>
      <ScrollView contentContainerStyle={styles.content} contentInsetAdjustmentBehavior="automatic">
        <ScreenHeader title="Help" back={false} />

        <View style={[styles.callCard, styles.margin]}>
          <View style={styles.callTop}>
            <SymbolView name="phone.fill" tintColor={colors.black} size={20} weight="bold" />
            <Text style={styles.callTitle}>Bel Velo</Text>
          </View>
          <Text style={styles.callNumber}>{PHONE_LABEL}</Text>
          <Text style={styles.callText}>
            {"Klantendienst van Velo Antwerpen. 's Nachts kan je een bericht inspreken."}
          </Text>
          <Pressable
            onPress={call}
            style={({ pressed }) => [styles.callButton, pressed && styles.pressed]}
            accessibilityRole="button"
            accessibilityLabel={`Bel Velo, ${PHONE_LABEL}`}
          >
            <Text style={styles.callButtonText}>Bellen</Text>
          </Pressable>
        </View>

        <View>
          <View style={[styles.sectionHead, styles.margin]}>
            <View style={styles.tick} />
            <Text style={styles.sectionTitle} accessibilityRole="header">
              Waarmee kunnen we helpen?
            </Text>
          </View>
          <View style={styles.list}>
            {getTopics().map((t) => {
              const isOpen = open === t.id;
              return (
                <View key={t.id} style={styles.topic}>
                  <Pressable
                    onPress={() => {
                      tick();
                      setOpen(isOpen ? null : t.id);
                    }}
                    style={({ pressed }) => [styles.topicRow, pressed && styles.rowPressed]}
                    accessibilityRole="button"
                    accessibilityState={{ expanded: isOpen }}
                    accessibilityLabel={`${t.title}, ${t.sub}`}
                  >
                    <View style={styles.topicIcon}>
                      <SymbolView
                        name={t.icon}
                        tintColor={colors.black}
                        size={18}
                        weight="semibold"
                      />
                    </View>
                    <View style={styles.flex}>
                      <Text style={styles.topicTitle}>{t.title}</Text>
                      <Text style={styles.topicSub}>{t.sub}</Text>
                    </View>
                    <SymbolView
                      name={isOpen ? "chevron.up" : "chevron.down"}
                      tintColor={colors.text2}
                      size={14}
                      weight="semibold"
                    />
                  </Pressable>
                  {isOpen ? (
                    <Animated.View entering={FadeIn.duration(180)} style={styles.topicBody}>
                      {t.body}
                    </Animated.View>
                  ) : null}
                </View>
              );
            })}
          </View>
        </View>

        <Text style={[styles.note, styles.margin]}>
          {`Velo Antwerpen · ${PHONE_LABEL} · ${MAIL}\nDeze app is een schoolproject, niet de officiële Velo-app. De aantallen komen live van citybik.es.`}
        </Text>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.white },
  content: { paddingBottom: space.xxl, gap: space.xl },
  flex: { flex: 1 },
  margin: { marginHorizontal: space.l },
  pressed: { opacity: 0.85 },
  body: { ...type.body, color: colors.black, flex: 1 },
  note: { ...type.footnote, color: colors.text2 },
  subhead: { ...type.headline, color: colors.black, marginTop: space.xs },

  callCard: {
    padding: space.l,
    borderRadius: radius.m,
    backgroundColor: colors.neon,
    gap: space.xs,
  },
  callTop: { flexDirection: "row", alignItems: "center", gap: space.s },
  callTitle: { ...type.headline, color: colors.black },
  callNumber: { ...type.title1, color: colors.black, fontVariant: ["tabular-nums"] },
  callText: { ...type.callout, color: colors.black },
  callButton: {
    marginTop: space.s,
    minHeight: TOUCH + 4,
    borderRadius: radius.m,
    backgroundColor: colors.black,
    alignItems: "center",
    justifyContent: "center",
  },
  callButtonText: { ...type.headline, color: colors.white },

  sectionHead: { flexDirection: "row", alignItems: "center", gap: space.s, marginBottom: space.s },
  tick: { width: 4, height: 20, borderRadius: 2, backgroundColor: colors.neon },
  sectionTitle: { ...type.title3, color: colors.black },

  list: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.line },
  topic: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.line },
  topicRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: space.m,
    minHeight: TOUCH + 20,
    paddingHorizontal: space.l,
  },
  rowPressed: { backgroundColor: colors.fill },
  topicIcon: {
    width: 36,
    height: 36,
    borderRadius: radius.s,
    backgroundColor: colors.neon,
    alignItems: "center",
    justifyContent: "center",
  },
  topicTitle: { ...type.headline, color: colors.black },
  topicSub: { ...type.callout, color: colors.text2 },
  topicBody: { paddingHorizontal: space.l, paddingBottom: space.l, gap: space.m },

  actions: { gap: space.s },
  steps: { gap: space.m },
  step: { flexDirection: "row", alignItems: "flex-start", gap: space.m },
  number: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: colors.neon,
    alignItems: "center",
    justifyContent: "center",
  },
  numberText: { ...type.headline, color: colors.black },
  dots: { gap: space.s },
  dotRow: { flexDirection: "row", alignItems: "center", gap: space.m, minHeight: 32 },
  dotBox: { width: 32, alignItems: "center" },
  you: {
    width: 18,
    height: 18,
    borderRadius: 9,
    backgroundColor: colors.neon,
    shadowColor: colors.black,
    shadowOpacity: 0.35,
    shadowRadius: 3,
    shadowOffset: { width: 0, height: 1 },
  },
});
