import { SymbolView } from "expo-symbols";
import { useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { Button } from "@/components/button";
import { ScreenHeader } from "@/components/screen-header";
import { colors, radius, space, type } from "@/constants/theme";
import { success, tick } from "@/lib/haptics";
import { euro, PASSES, passOption, timeLeft, type PassType } from "@/lib/passes";
import { usePass } from "@/providers/pass-provider";

const DATE = {
  weekday: "short",
  day: "numeric",
  month: "short",
  hour: "2-digit",
  minute: "2-digit",
} as const;

/**
 * Buy a pass: day, week or year, at Velo's prices. Fictional: nothing is paid,
 * the pass is only kept on this phone.
 */
export default function PassesScreen() {
  const { pass, buy } = usePass();
  const [choice, setChoice] = useState<PassType>("day");
  const [busy, setBusy] = useState(false);
  const chosen = passOption(choice);
  const current = pass ? passOption(pass.type) : null;

  async function pay() {
    setBusy(true);
    await buy(choice);
    setBusy(false);
    success();
  }

  return (
    <SafeAreaView style={styles.container} edges={["top"]}>
      <ScrollView contentContainerStyle={styles.content}>
        <ScreenHeader title="Pas kopen" />

        {pass && current ? (
          <View
            style={[styles.ticket, styles.margin]}
            accessibilityLabel={`${current.name}, geldig tot ${new Date(pass.validUntil).toLocaleString("nl-BE", DATE)}`}
          >
            <View style={styles.ticketTop}>
              <SymbolView name="checkmark.seal.fill" tintColor={colors.black} size={22} />
              <Text style={styles.ticketLabel}>Je pas is geldig</Text>
            </View>
            <Text style={styles.ticketName}>{current.name}</Text>
            <Text style={styles.ticketText}>
              Tot {new Date(pass.validUntil).toLocaleString("nl-BE", DATE)} ·{" "}
              {timeLeft(pass.validUntil)}
            </Text>
          </View>
        ) : null}

        <View style={[styles.options, styles.margin]} accessibilityRole="radiogroup">
          {PASSES.map((p) => {
            const selected = p.type === choice;
            return (
              <Pressable
                key={p.type}
                onPress={() => {
                  tick();
                  setChoice(p.type);
                }}
                style={({ pressed }) => [
                  styles.option,
                  selected && styles.optionOn,
                  pressed && styles.pressed,
                ]}
                accessibilityRole="radio"
                accessibilityState={{ selected }}
                accessibilityLabel={`${p.name}, ${euro(p.price)}, ${p.duration}`}
              >
                <View style={[styles.optionIcon, selected && styles.optionIconOn]}>
                  <SymbolView
                    name={p.icon}
                    tintColor={selected ? colors.neon : colors.black}
                    size={20}
                    weight="semibold"
                  />
                </View>
                <View style={styles.flex}>
                  <Text style={styles.optionName}>{p.name}</Text>
                  <Text style={styles.optionSub}>
                    {p.duration}
                    {p.days > 1
                      ? ` · ${euro(Math.round((p.price / p.days) * 100) / 100)} per dag`
                      : ""}
                  </Text>
                </View>
                <Text style={styles.price}>{euro(p.price)}</Text>
              </Pressable>
            );
          })}
        </View>

        <View style={[styles.facts, styles.margin]}>
          {[
            { icon: "timer", text: "Ritten tot 30 min zijn inbegrepen" },
            { icon: "bicycle", text: "Neem een fiets aan elk station" },
            { icon: "arrow.uturn.left", text: "Zet hem terug waar er plaats is" },
          ].map((f) => (
            <View key={f.text} style={styles.fact}>
              <SymbolView
                name={f.icon as "timer"}
                tintColor={colors.black}
                size={18}
                weight="semibold"
              />
              <Text style={styles.factText}>{f.text}</Text>
            </View>
          ))}
        </View>

        <View style={[styles.margin, styles.payBox]}>
          <Button
            label={`Betaal ${euro(chosen.price)} voor ${chosen.name.toLowerCase()}`}
            icon="creditcard.fill"
            onPress={pay}
            loading={busy}
            disabled={busy}
          />
          <Text style={styles.note}>
            Fictief: dit is een schoolproject. Er wordt niets betaald, de pas staat alleen op deze
            telefoon.
          </Text>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.white },
  content: { paddingBottom: space.xxl, gap: space.xl },
  margin: { marginHorizontal: space.l },
  flex: { flex: 1 },
  pressed: { opacity: 0.85 },

  ticket: { padding: space.l, borderRadius: radius.m, backgroundColor: colors.neon, gap: space.xs },
  ticketTop: { flexDirection: "row", alignItems: "center", gap: space.s },
  ticketLabel: { ...type.headline, color: colors.black },
  ticketName: { ...type.title1, color: colors.black },
  ticketText: { ...type.callout, color: colors.black },

  options: { gap: space.s },
  option: {
    flexDirection: "row",
    alignItems: "center",
    gap: space.m,
    minHeight: 72,
    paddingHorizontal: space.l,
    borderRadius: radius.m,
    borderWidth: 2,
    borderColor: colors.line,
    backgroundColor: colors.white,
  },
  optionOn: { borderColor: colors.black },
  optionIcon: {
    width: 40,
    height: 40,
    borderRadius: radius.s,
    backgroundColor: colors.neon,
    alignItems: "center",
    justifyContent: "center",
  },
  optionIconOn: { backgroundColor: colors.black },
  optionName: { ...type.headline, color: colors.black },
  optionSub: { ...type.callout, color: colors.text2 },
  price: { ...type.title2, color: colors.black, fontVariant: ["tabular-nums"] },

  facts: { gap: space.m },
  fact: { flexDirection: "row", alignItems: "center", gap: space.m },
  factText: { ...type.body, color: colors.black },

  payBox: { gap: space.s },
  note: { ...type.footnote, color: colors.text2, textAlign: "center" },
});
