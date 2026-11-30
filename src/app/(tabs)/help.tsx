import * as WebBrowser from "expo-web-browser";
import { ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { Button } from "@/components/button";
import { ScreenHeader } from "@/components/screen-header";
import { StatusDot } from "@/components/status-dot";
import { colors, space, type } from "@/constants/theme";
import type { Status } from "@/lib/stations";

const DOTS: { status: Status; selected?: boolean; text: string }[] = [
  { status: "ok", text: "Fietsen en vrije plaatsen" },
  { status: "empty", text: "Leeg: geen fietsen" },
  { status: "full", text: "Vol: geen vrije plaats" },
  { status: "closed", text: "Gesloten" },
  { status: "ok", selected: true, text: "Het station dat je bekijkt" },
];

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <View style={styles.section}>
      <View style={styles.sectionHead}>
        <View style={styles.tick} />
        <Text style={styles.sectionTitle} accessibilityRole="header">
          {title}
        </Text>
      </View>
      {children}
    </View>
  );
}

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

/** Help tab: how the map, a ride and navigation work. Short, one topic per block. */
export default function HelpScreen() {
  return (
    <SafeAreaView style={styles.container} edges={["top"]}>
      <ScrollView contentContainerStyle={styles.content} contentInsetAdjustmentBehavior="automatic">
        <ScreenHeader title="Help" back={false} />

        <Section title="De bolletjes op de kaart">
          <Text style={styles.body}>Elk bolletje is een station. Het vult zich met fietsen.</Text>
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
        </Section>

        <Section title="Een rit">
          <Steps
            items={[
              "Tik op een station en dan op Fiets nemen. Je rit start meteen.",
              "De timer loopt in de Rit-tab en bovenaan de kaart.",
              "Aan een station met een vrije plaats tik je op Fiets zetten.",
            ]}
          />
          <Text style={styles.note}>
            De app houdt je ritten bij voor jezelf. De fiets ontgrendel je nog altijd met je
            Velo-kaart of de officiële Velo-app.
          </Text>
        </Section>

        <Section title="Navigeren">
          <Steps
            items={[
              "Tik op een station en dan op Fiets erheen.",
              "Tik op Start. De kaart draait mee met je richting.",
              "Sta je nog niet op de route, dan wijst de neon pijl bovenaan de juiste kant op.",
            ]}
          />
          <Text style={styles.note}>
            Wijst het kompas verkeerd? Beweeg je telefoon een paar keer in de vorm van een 8.
          </Text>
        </Section>

        <Section title="Naar een adres">
          <Steps
            items={[
              "Typ een adres in de zoekbalk op de kaart.",
              "Je ziet waar je een fiets neemt en in welk station je hem zet.",
              "Na Fiets zetten zie je hoe ver het nog wandelen is.",
            ]}
          />
        </Section>

        <Section title="Abonnement of defecte fiets">
          <Text style={styles.body}>
            Daarvoor helpt de klantendienst van Velo Antwerpen je verder.
          </Text>
          <Button
            label="Naar velo-antwerpen.be"
            variant="secondary"
            icon="safari"
            onPress={() => WebBrowser.openBrowserAsync("https://www.velo-antwerpen.be")}
          />
        </Section>

        <Text style={[styles.note, styles.pad]}>
          De aantallen komen live van citybik.es en worden elke minuut ververst.
        </Text>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.white },
  content: { paddingBottom: space.xxl, gap: space.xl },
  pad: { paddingHorizontal: space.l },
  section: { paddingHorizontal: space.l, gap: space.m },
  sectionHead: { flexDirection: "row", alignItems: "center", gap: space.s },
  tick: { width: 4, height: 20, borderRadius: 2, backgroundColor: colors.neon },
  sectionTitle: { ...type.title3, color: colors.black },
  body: { ...type.body, color: colors.black, flex: 1 },
  note: { ...type.callout, color: colors.text2 },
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
});
