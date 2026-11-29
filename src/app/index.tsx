import { StyleSheet, Text, View } from "react-native";

export default function Index() {
  return (
    <View style={styles.container}>
      <Text style={styles.kicker}>VELO</Text>
      <View style={styles.block}>
        <Text style={styles.title}>Antwerpen</Text>
      </View>
      <Text style={styles.body}>Fiets of plaats. Binnenkort live.</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#000000",
    justifyContent: "center",
    paddingHorizontal: 24,
  },
  kicker: {
    color: "#FFFFFF",
    fontSize: 56,
    fontWeight: "800",
    letterSpacing: -2,
  },
  block: {
    alignSelf: "flex-start",
    backgroundColor: "#D4FF1E",
    paddingHorizontal: 6,
  },
  title: {
    color: "#000000",
    fontSize: 56,
    fontWeight: "800",
    letterSpacing: -2,
  },
  body: {
    color: "#FFFFFF",
    fontSize: 16,
    marginTop: 16,
  },
});
