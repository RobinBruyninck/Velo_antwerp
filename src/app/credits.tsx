import { router } from "expo-router";
import { SymbolView } from "expo-symbols";
import { Linking, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { PhotoBand, PHOTOS } from "@/components/photo-band";
import { ScreenTitle } from "@/components/screen-title";
import { colors, fonts, TOUCH } from "@/constants/theme";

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

function LinkRow({ label, url }: { label: string; url: string }) {
  return (
    <Pressable
      onPress={() => Linking.openURL(url)}
      style={styles.link}
      accessibilityRole="link"
    >
      <Text style={styles.linkText}>{label}</Text>
      <SymbolView name="arrow.up.right" tintColor={colors.black} size={14} />
    </Pressable>
  );
}

export default function CreditsScreen() {
  return (
    <SafeAreaView style={styles.container} edges={["top"]}>
      <Pressable
        onPress={() => router.back()}
        style={styles.back}
        accessibilityRole="button"
        accessibilityLabel="Terug"
      >
        <SymbolView name="chevron.left" tintColor={colors.black} size={22} />
        <Text style={styles.backText}>Terug</Text>
      </Pressable>
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.pad}>
          <ScreenTitle kicker="Bronnen" title="Cre" highlight="dits" />
        </View>

        <View style={styles.section}>
          <Text style={styles.label}>01 · Data</Text>
          <Text style={styles.body}>
            Live stand van Velo Antwerpen via citybik.es. Ververst hoogstens één keer per minuut.
          </Text>
          <LinkRow label="api.citybik.es" url="https://api.citybik.es/v2/networks/velo-antwerpen" />
        </View>

        <View style={styles.section}>
          <Text style={styles.label}>02 · Foto&apos;s</Text>
          <Text style={styles.body}>
            Alle foto&apos;s komen van Wikimedia Commons. Wij maakten ze zwart-wit en sneden ze bij.
          </Text>
        </View>

        {CREDITS.map((c, i) => (
          <View key={c.photo} style={styles.credit}>
            <PhotoBand photo={c.photo} height={110} seed={i + 11} />
            <View style={styles.pad}>
              <Text style={styles.creditIndex}>{String(i + 1).padStart(2, "0")}</Text>
              <Text style={styles.creditTitle}>{c.title}</Text>
              <Text style={styles.body}>
                {c.author} · {c.license}
              </Text>
              <LinkRow label="Origineel op Wikimedia" url={c.url} />
            </View>
          </View>
        ))}

        <View style={styles.section}>
          <Text style={styles.label}>03 · Licenties en letter</Text>
          <LinkRow label="CC BY 4.0" url="https://creativecommons.org/licenses/by/4.0/" />
          <LinkRow label="CC BY-SA 4.0" url="https://creativecommons.org/licenses/by-sa/4.0/" />
          <Text style={styles.body}>Letter: Inter Tight, SIL Open Font License.</Text>
          <Text style={styles.body}>Kaart: Apple Maps.</Text>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.neon },
  back: {
    minHeight: TOUCH,
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    alignSelf: "flex-start",
    paddingHorizontal: 12,
  },
  backText: { color: colors.black, fontFamily: fonts.bold, fontSize: 16 },
  content: { paddingBottom: 48, gap: 24 },
  pad: { paddingHorizontal: 20 },
  section: { paddingHorizontal: 20, gap: 8 },
  label: {
    color: colors.black,
    fontFamily: fonts.bold,
    fontSize: 13,
    letterSpacing: 0.5,
    textTransform: "uppercase",
    borderTopWidth: 2,
    borderTopColor: colors.black,
    paddingTop: 10,
  },
  body: { color: colors.black, fontFamily: fonts.regular, fontSize: 16, lineHeight: 22 },
  link: { minHeight: TOUCH, flexDirection: "row", alignItems: "center", gap: 6, alignSelf: "flex-start" },
  linkText: { color: colors.black, fontFamily: fonts.bold, fontSize: 16, textDecorationLine: "underline" },
  credit: { gap: 10 },
  creditIndex: { color: colors.black, fontFamily: fonts.extraBold, fontSize: 14 },
  creditTitle: { color: colors.black, fontFamily: fonts.extraBold, fontSize: 26, letterSpacing: -0.8 },
});
