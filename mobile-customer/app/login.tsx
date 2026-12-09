import { router, useLocalSearchParams } from "expo-router";
import { useState } from "react";
import { Image, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text } from "react-native";
import { Screen } from "@/components/Screen";
import { Button, Field } from "@/components/Ui";
import { useAuth } from "@/context/AuthContext";
import { useShop } from "@/context/ShopContext";
import { mediaUrl } from "@/lib/api";
import { colors } from "@/theme";

const bundledLogo = require("../assets/hrs-basket-logo.png");

export default function Login() {
  const { login } = useAuth();
  const { store } = useShop();
  const { redirect, verificationSent, email: sentEmail } = useLocalSearchParams<{
    redirect?: string;
    verificationSent?: string;
    email?: string;
  }>();
  const [email, setEmail] = useState(sentEmail || "");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [failedLogoUri, setFailedLogoUri] = useState<string | null>(null);
  const logoUri = mediaUrl(store.settings.logoUrl);
  const shopName = store.settings.shopName || "HRS Basket";

  const submit = async () => {
    setBusy(true);
    setError("");
    try {
      await login(email.trim().toLowerCase(), password);
      router.replace(redirect === "/checkout" ? "/checkout" : "/(tabs)/account");
    } catch (e: any) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Screen title="Sign in" back>
      <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={s.content} keyboardShouldPersistTaps="handled">
          <Image
            accessible
            accessibilityLabel={shopName}
            source={logoUri && logoUri !== failedLogoUri ? { uri: logoUri } : bundledLogo}
            onError={() => setFailedLogoUri(logoUri)}
            resizeMode="contain"
            style={s.logo}
          />
          <Text style={s.title}>Welcome back</Text>
          <Text style={s.subtitle}>Sign in to sync your cart, track orders and checkout faster.</Text>
          {verificationSent === "true" && <Text style={s.notice}>Account created. We sent a verification link to {sentEmail}. Verify your email before signing in.</Text>}
          {error ? <Text style={s.error}>{error}</Text> : null}
          <Field label="Email address" value={email} onChangeText={setEmail} autoCapitalize="none" keyboardType="email-address" placeholder="you@example.com" />
          <Field label="Password" value={password} onChangeText={setPassword} secureTextEntry placeholder="Your password" />
          <Button title="Sign in" loading={busy} onPress={submit} />
          <Pressable onPress={() => router.push("/forgot-password")}><Text style={s.link}>Forgot password?</Text></Pressable>
          <Pressable onPress={() => router.push({ pathname: "/signup", params: { redirect } })}>
            <Text style={s.link}>New to HRS Basket? <Text style={{ fontWeight: "900" }}>Create account</Text></Text>
          </Pressable>
        </ScrollView>
      </KeyboardAvoidingView>
    </Screen>
  );
}

const s = StyleSheet.create({
  content: { padding: 24, gap: 16 },
  logo: { width: "100%", maxWidth: 180, height: 72, alignSelf: "center", marginTop: 16 },
  title: { fontSize: 29, fontWeight: "900", textAlign: "center", color: colors.ink },
  subtitle: { color: colors.muted, textAlign: "center", lineHeight: 21, marginBottom: 10 },
  error: { color: colors.danger, backgroundColor: "#fff0f0", padding: 12, borderRadius: 10 },
  notice: { color: colors.danger, backgroundColor: colors.primarySoft, padding: 12, borderRadius: 10, lineHeight: 20 },
  link: { color: colors.primary, textAlign: "center", marginTop: 6 },
});
