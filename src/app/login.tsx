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
import { PixelGrid } from "@/components/pixel-grid";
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
          <PixelGrid bikes={7} capacity={12} size={14} columns={12} />
          <ScreenTitle kicker="Antwerpen" title="Velo" highlight={formMode === "login" ? "Log in" : "Account"} />
          <Text style={styles.lead}>Zie meteen waar een fiets staat of een plaats vrij is.</Text>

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
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.black },
  flex: { flex: 1 },
  content: { paddingHorizontal: 24, paddingVertical: 24, gap: 20 },
  lead: { color: colors.white, fontFamily: fonts.regular, fontSize: 17, lineHeight: 24 },
  switch: { flexDirection: "row", borderWidth: 1.5, borderColor: colors.white },
  switchItem: { flex: 1, minHeight: TOUCH, alignItems: "center", justifyContent: "center" },
  switchActive: { backgroundColor: colors.neon },
  switchText: { color: colors.white, fontFamily: fonts.bold, fontSize: 16 },
  switchTextActive: { color: colors.black },
  field: { gap: 6 },
  label: { color: colors.white, fontFamily: fonts.bold, fontSize: 14 },
  input: {
    minHeight: TOUCH + 8,
    borderWidth: 1.5,
    borderColor: colors.white,
    paddingHorizontal: 14,
    color: colors.white,
    fontFamily: fonts.medium,
    fontSize: 17,
  },
  error: {
    color: colors.black,
    backgroundColor: colors.white,
    padding: 12,
    fontFamily: fonts.bold,
    fontSize: 16,
  },
  info: {
    color: colors.black,
    backgroundColor: colors.neon,
    padding: 12,
    fontFamily: fonts.bold,
    fontSize: 16,
  },
  or: { flexDirection: "row", alignItems: "center", gap: 12 },
  line: { flex: 1, height: 1, backgroundColor: colors.line },
  orText: { color: colors.muted, fontFamily: fonts.medium, fontSize: 14 },
  devNote: { gap: 12, marginTop: 12, paddingTop: 20, borderTopWidth: 1, borderTopColor: colors.line },
  devText: { color: colors.muted, fontFamily: fonts.regular, fontSize: 16 },
});
