import { Image } from "expo-image";
import { SymbolView } from "expo-symbols";
import { Linking, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { PHOTOS } from "@/components/photo-band";
import { ScreenHeader } from "@/components/screen-header";
import { colors, radius, TOUCH, type } from "@/constants/theme";

type Credit = {
  photo: keyof typeof PHOTOS;
  title: string;
  author: string;
  license: "CC BY 4.0" | "CC BY-SA 4.0";
  url: string;
};

/** Same list as moodboard/fotos/CREDITS.md. */
const CREDITS: Credit[] = [
  {
    photo: "suikerrui",
    title: "Suikerrui en kathedraal",
    author: "Giles Laurent",
    license: "CC BY-SA 4.0",
    url: "https://commons.wikimedia.org/wiki/File:1030_Suikerrui_in_Antwerp_Photo_by_Giles_Laurent.jpg",
  },
  {
    photo: "kathedraal",
    title: "Kathedraal bij nacht",
    author: "Michael Segers",
    license: "CC BY 4.0",
    url: "https://commons.wikimedia.org/wiki/File:Antwerpen_by_Light.jpg",
  },
  {
    photo: "mas",
    title: "Gevel van het MAS",
    author: "Trougnouf",
    license: "CC BY 4.0",
    url: "https://commons.wikimedia.org/wiki/File:Antwerp,_BE_(DSC_0087)_Museum_aan_de_Stroom_(MAS)_facade.jpg",
  },
  {
    photo: "centraal",
    title: "Centraal Station",
    author: "Steven Lek",
    license: "CC BY-SA 4.0",
    url: "https://commons.wikimedia.org/wiki/File:Antwerp_Central_Station_2019_3.jpg",
  },
  {
    photo: "wapen",
    title: "Centraal Station bij nacht",
    author: "Vasyatka1",
    license: "CC BY-SA 4.0",
    url: "https://commons.wikimedia.org/wiki/File:Nighttime_interiors_of_Antwerp_Central_Station_(14).jpg",
  },
  {
    photo: "keyserlei",
    title: "De Keyserlei bij nacht",
    author: "Vasyatka1",
    license: "CC BY-SA 4.0",
    url: "https://commons.wikimedia.org/wiki/File:Night-view_of_De_Keyserlei_in_Antwerp_(1).jpg",
  },
];

function Row({
  title,
  detail,
  url,
  photo,
}: {
  title: string;
  detail?: string;
  url: string;
  photo?: keyof typeof PHOTOS;
}) {
  return (
    <Pressable
      onPress={() => Linking.openURL(url)}
      style={({ pressed }) => [styles.row, pressed && styles.pressed]}
      accessibilityRole="link"
      accessibilityHint="Opent in de browser"
    >
      {photo ? <Image source={PHOTOS[photo]} style={styles.thumb} contentFit="cover" /> : null}
      <View style={styles.rowText}>
        <Text style={styles.rowTitle}>{title}</Text>
        {detail ? <Text style={styles.rowDetail}>{detail}</Text> : null}
      </View>
      <SymbolView name="arrow.up.right" tintColor={colors.text3} size={14} weight="semibold" />
    </Pressable>
  );
}

function Section({ title, note, children }: { title: string; note?: string; children: React.ReactNode }) {
  return (
    <View style={styles.section}>
      <Text style={styles.sectionTitle} accessibilityRole="header">
        {title}
      </Text>
      {note ? <Text style={styles.note}>{note}</Text> : null}
      <View style={styles.list}>{children}</View>
    </View>
  );
}

export default function CreditsScreen() {
  return (
    <SafeAreaView style={styles.container} edges={["top"]}>
      <ScrollView contentContainerStyle={styles.content}>
        <ScreenHeader title="Credits" subtitle="Data, routes, foto's en letter" />

        <Section title="Data" note="Live stand van Velo Antwerpen. Ververst hoogstens één keer per minuut.">
          <Row title="citybik.es" detail="api.citybik.es/v2/networks/velo-antwerpen" url="https://api.citybik.es/v2/networks/velo-antwerpen" />
          <Row title="Mapbox Directions en Geocoding" detail="Routes te voet en met de fiets, adressen zoeken, © Mapbox © OpenStreetMap" url="https://www.mapbox.com/about/maps/" />
        </Section>

        <Section title="Foto's" note="Van Wikimedia Commons, door ons zwart-wit gemaakt en bijgesneden.">
          {CREDITS.map((c) => (
            <Row key={c.photo} title={c.title} detail={`${c.author} · ${c.license}`} url={c.url} photo={c.photo} />
          ))}
        </Section>

        <Section title="Licenties">
          <Row title="CC BY 4.0" url="https://creativecommons.org/licenses/by/4.0/" />
          <Row title="CC BY-SA 4.0" url="https://creativecommons.org/licenses/by-sa/4.0/" />
        </Section>

        <Text style={styles.footer}>Letter: SF Pro (systeemletter van iOS). Iconen: SF Symbols. Kaart: Apple Maps. Routes: Mapbox.</Text>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.white },
  content: { paddingBottom: 48, gap: 24 },
  section: { gap: 6 },
  sectionTitle: { ...type.headline, color: colors.black, paddingHorizontal: 16 },
  note: { ...type.body, color: colors.text2, paddingHorizontal: 16 },
  list: { marginTop: 4, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.line },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    minHeight: TOUCH + 16,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.line,
  },
  pressed: { backgroundColor: colors.fill },
  thumb: { width: 52, height: 52, borderRadius: radius.s, backgroundColor: colors.fill },
  rowText: { flex: 1, gap: 2 },
  rowTitle: { ...type.headline, color: colors.black },
  rowDetail: { ...type.footnote, color: colors.text2 },
  footer: { ...type.footnote, color: colors.text2, paddingHorizontal: 16 },
});
