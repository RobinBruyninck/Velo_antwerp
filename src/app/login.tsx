import { makeRedirectUri } from "expo-auth-session";
import { useState } from "react";
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { Button } from "@/components/button";
import { PhotoBand } from "@/components/photo-band";
import { ScreenTitle } from "@/components/screen-title";
import { colors, fonts, TOUCH } from "@/constants/theme";
import { useAuth } from "@/providers/auth-provider";

type FormMode = "login" | "signup";

export default function LoginScreen() {
  const { configured, signIn, signUp, signInWithGoogle, continueAsGuest } = useAuth();
  const [formMode, setFormMode] = useState<FormMode>("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState<"form" | "google" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);

  async function submit() {
    setError(null);
    setInfo(null);
    if (!email.trim() || !password) {
      setError("Vul je e-mailadres en wachtwoord in.");
      return;
    }
    setBusy("form");
    const res =
      formMode === "login"
        ? await signIn(email.trim(), password)
        : await signUp(email.trim(), password);
    setBusy(null);
    setError(res.error);
    if (res.info) setInfo(res.info);
  }

  async function google() {
    setError(null);
    setInfo(null);
    setBusy("google");
    const res = await signInWithGoogle();
    setBusy(null);
    setError(res.error);
  }

  return (
    <SafeAreaView style={styles.container}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <View style={styles.pad}>
            <ScreenTitle
              kicker="Antwerpen"
              right="Velo"
              title="Fiets of"
              highlight="plaats"
            />
            <Text style={styles.lead}>In tien seconden zien waar een fiets staat of een plaats vrij is.</Text>
          </View>
          <PhotoBand photo="suikerrui" height={190} seed={4} focusY={45} />

          <View style={[styles.pad, styles.form]}>
          <View style={styles.switch}>
            {(["login", "signup"] as const).map((m) => (
              <Pressable
                key={m}
                onPress={() => {
                  setFormMode(m);
                  setError(null);
                  setInfo(null);
                }}
                style={[styles.switchItem, formMode === m && styles.switchActive]}
                accessibilityRole="tab"
                accessibilityState={{ selected: formMode === m }}
              >
                <Text style={[styles.switchText, formMode === m && styles.switchTextActive]}>
                  {m === "login" ? "Log in" : "Account maken"}
                </Text>
              </Pressable>
            ))}
          </View>

          <View style={styles.field}>
            <Text style={styles.label}>E-mail</Text>
            <TextInput
              value={email}
              onChangeText={setEmail}
              style={styles.input}
              autoCapitalize="none"
              autoComplete="email"
              keyboardType="email-address"
              textContentType="emailAddress"
              placeholder="naam@voorbeeld.be"
              placeholderTextColor={colors.muted}
            />
          </View>
          <View style={styles.field}>
            <Text style={styles.label}>Wachtwoord</Text>
            <TextInput
              value={password}
              onChangeText={setPassword}
              style={styles.input}
              secureTextEntry
              autoComplete={formMode === "login" ? "current-password" : "new-password"}
              textContentType={formMode === "login" ? "password" : "newPassword"}
              placeholder={formMode === "signup" ? "Minstens 6 tekens" : ""}
              placeholderTextColor={colors.muted}
              onSubmitEditing={submit}
              returnKeyType="go"
            />
          </View>

          {error ? <Text style={styles.error}>{error}</Text> : null}
          {info ? <Text style={styles.info}>{info}</Text> : null}

          <Button
            label={formMode === "login" ? "Log in" : "Account maken"}
            onPress={submit}
            loading={busy === "form"}
            disabled={busy !== null}
          />

          <View style={styles.or}>
            <View style={styles.line} />
            <Text style={styles.orText}>of</Text>
            <View style={styles.line} />
          </View>

          <Button
            label="Verder met Google"
            variant="white"
            onPress={google}
            loading={busy === "google"}
            disabled={busy !== null}
          />

          {__DEV__ ? (
            <Text style={styles.devText} selectable>
              Redirect voor Supabase: {makeRedirectUri()}
            </Text>
          ) : null}

          {!configured ? (
            <View style={styles.devNote}>
              <Text style={styles.devText}>
                Supabase is nog niet ingesteld. Login werkt pas met een .env.local.
              </Text>
              <Button label="Bekijk de app zonder account" variant="outline" onPress={continueAsGuest} />
            </View>
          ) : null}
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.neon },
  flex: { flex: 1 },
  content: { paddingVertical: 16, gap: 20 },
  pad: { paddingHorizontal: 20, gap: 12 },
  form: { gap: 16 },
  lead: { color: colors.black, fontFamily: fonts.medium, fontSize: 17, lineHeight: 23 },
  switch: { flexDirection: "row", borderWidth: 2, borderColor: colors.black },
  switchItem: { flex: 1, minHeight: TOUCH, alignItems: "center", justifyContent: "center" },
  switchActive: { backgroundColor: colors.black },
  switchText: { color: colors.black, fontFamily: fonts.bold, fontSize: 16 },
  switchTextActive: { color: colors.neon },
  field: { gap: 6 },
  label: { color: colors.black, fontFamily: fonts.bold, fontSize: 14 },
  input: {
    minHeight: TOUCH + 8,
    borderWidth: 2,
    borderColor: colors.black,
    paddingHorizontal: 14,
    color: colors.black,
    fontFamily: fonts.medium,
    fontSize: 17,
  },
  error: {
    color: colors.white,
    backgroundColor: colors.black,
    padding: 12,
    fontFamily: fonts.bold,
    fontSize: 16,
  },
  info: {
    color: colors.neon,
    backgroundColor: colors.black,
    padding: 12,
    fontFamily: fonts.bold,
    fontSize: 16,
  },
  or: { flexDirection: "row", alignItems: "center", gap: 12 },
  line: { flex: 1, height: 2, backgroundColor: colors.black },
  orText: { color: colors.black, fontFamily: fonts.bold, fontSize: 14 },
  devNote: { gap: 12, marginTop: 4, paddingTop: 16, borderTopWidth: 2, borderTopColor: colors.black },
  devText: { color: colors.muted, fontFamily: fonts.regular, fontSize: 14 },
});
