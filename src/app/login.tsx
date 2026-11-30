import { makeRedirectUri } from "expo-auth-session";
import { StatusBar } from "expo-status-bar";
import { useState } from "react";
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  useWindowDimensions,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Button } from "@/components/button";
import { GoogleLogo } from "@/components/google-logo";
import { PhotoBand } from "@/components/photo-band";
import { colors, radius, TOUCH, type } from "@/constants/theme";
import { success, warning } from "@/lib/haptics";
import { useAuth } from "@/providers/auth-provider";

type FormMode = "login" | "signup";

export default function LoginScreen() {
  const { configured, signIn, signUp, signInWithGoogle, continueAsGuest } = useAuth();
  const insets = useSafeAreaInsets();
  const { height } = useWindowDimensions();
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
      warning();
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
    if (res.error) warning();
    else success();
    if (res.info) setInfo(res.info);
  }

  async function google() {
    setError(null);
    setInfo(null);
    setBusy("google");
    const res = await signInWithGoogle();
    setBusy(null);
    setError(res.error);
    if (res.error) warning();
  }

  const signup = formMode === "signup";

  return (
    <View style={styles.container}>
      <StatusBar style="light" />
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        <ScrollView
          contentContainerStyle={{ paddingBottom: insets.bottom + 24 }}
          keyboardShouldPersistTaps="handled"
          bounces={false}
        >
          <View>
            <PhotoBand photo="kathedraal" height={Math.round(height * 0.36)} focusY={30} seed={4} />
            <View style={[styles.brand, { top: insets.top + 12 }]}>
              <Text style={styles.brandText}>Velo</Text>
              <View style={styles.brandTag}>
                <Text style={styles.brandTagText}>Antwerpen</Text>
              </View>
            </View>
          </View>

          <View style={styles.form}>
            <View>
              <Text style={styles.title} accessibilityRole="header">
                {signup ? "Maak een account" : "Log in"}
              </Text>
              <Text style={styles.lead}>Zie meteen waar een fiets staat of een plaats vrij is.</Text>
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
                placeholderTextColor={colors.text3}
                returnKeyType="next"
              />
            </View>
            <View style={styles.field}>
              <Text style={styles.label}>Wachtwoord</Text>
              <TextInput
                value={password}
                onChangeText={setPassword}
                style={styles.input}
                secureTextEntry
                autoComplete={signup ? "new-password" : "current-password"}
                textContentType={signup ? "newPassword" : "password"}
                placeholder={signup ? "Minstens 6 tekens" : ""}
                placeholderTextColor={colors.text3}
                onSubmitEditing={submit}
                returnKeyType="go"
              />
            </View>

            {error ? (
              <Text style={styles.error} accessibilityRole="alert">
                {error}
              </Text>
            ) : null}
            {info ? <Text style={styles.info}>{info}</Text> : null}

            <Button
              label={signup ? "Account maken" : "Log in"}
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
              label="Doorgaan met Google"
              leading={<GoogleLogo size={20} />}
              variant="outline"
              onPress={google}
              loading={busy === "google"}
              disabled={busy !== null}
            />

            <Pressable
              onPress={() => {
                setFormMode(signup ? "login" : "signup");
                setError(null);
                setInfo(null);
              }}
              style={styles.switch}
              accessibilityRole="button"
            >
              <Text style={styles.switchText}>
                {signup ? "Al een account? " : "Nog geen account? "}
                <Text style={styles.switchStrong}>{signup ? "Log in" : "Maak er een"}</Text>
              </Text>
            </Pressable>

            {!configured ? (
              <View style={styles.devNote}>
                <Text style={styles.devText}>
                  Supabase is nog niet ingesteld. Login werkt pas met een .env.local.
                </Text>
                <Button
                  label="Bekijk de app zonder account"
                  variant="secondary"
                  onPress={continueAsGuest}
                />
              </View>
            ) : null}

            {__DEV__ ? (
              <Text style={styles.devText} selectable>
                Redirect voor Supabase: {makeRedirectUri()}
              </Text>
            ) : null}
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.white },
  flex: { flex: 1 },
  brand: { position: "absolute", left: 16, flexDirection: "row", alignItems: "center", gap: 8 },
  brandText: { ...type.largeTitle, color: colors.white },
  brandTag: { backgroundColor: colors.neon, paddingHorizontal: 6, paddingVertical: 2, borderRadius: 3 },
  brandTagText: { ...type.label, color: colors.black },
  form: { paddingHorizontal: 16, gap: 16, marginTop: 4 },
  title: { ...type.largeTitle, color: colors.black },
  lead: { ...type.body, color: colors.text2, marginTop: 4 },
  field: { gap: 6 },
  label: { ...type.label, color: colors.black },
  input: {
    ...type.body,
    minHeight: TOUCH + 10,
    paddingHorizontal: 14,
    borderRadius: radius.m,
    backgroundColor: colors.fill,
    color: colors.black,
  },
  error: {
    ...type.headline,
    color: colors.white,
    backgroundColor: colors.black,
    padding: 12,
    borderRadius: radius.m,
    overflow: "hidden",
  },
  info: {
    ...type.headline,
    color: colors.black,
    backgroundColor: colors.neon,
    padding: 12,
    borderRadius: radius.m,
    overflow: "hidden",
  },
  or: { flexDirection: "row", alignItems: "center", gap: 12 },
  line: { flex: 1, height: StyleSheet.hairlineWidth, backgroundColor: colors.text3 },
  orText: { ...type.footnote, color: colors.text2 },
  switch: { minHeight: TOUCH, alignItems: "center", justifyContent: "center" },
  switchText: { ...type.body, color: colors.text2 },
  switchStrong: { ...type.headline, color: colors.black, textDecorationLine: "underline" },
  devNote: { gap: 12 },
  devText: { ...type.footnote, color: colors.text3 },
});
