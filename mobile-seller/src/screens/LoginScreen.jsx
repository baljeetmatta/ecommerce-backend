import { Ionicons } from "@expo/vector-icons";
import { useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { Text } from "@/components/Typography";
import PartnerAuthCard from "@/components/PartnerAuthCard";
import { Field, Notice } from "@/components/Ui";
import { accessColors, sellerGradient } from "@/theme";

const identity = { color: "#2355af", backgroundColor: "#f1f7ff", border: "#bad5ff" };
const secret = { color: "#7932a9", backgroundColor: "#faf4ff", border: "#dfc6f8" };

function LoginField({ tone, ...props }) {
  const [focused, setFocused] = useState(false);
  return <Field {...props} tone={tone} selectionColor={tone.color}
    onFocus={() => setFocused(true)} onBlur={() => setFocused(false)}
    shellStyle={{ borderRadius: 14, borderColor: focused ? tone.color : tone.border }} />;
}

function ShopMark() {
  return <View accessible={false} style={styles.mark}>
    <Ionicons name="storefront" size={32} color="#ffe093" />
    <View style={styles.spark}><Ionicons name="sparkles" size={15} color="#fff" /></View>
  </View>;
}

export default function LoginScreen({ role, notice, error, identifier, setIdentifier, password, setPassword, busy, submitLogin, changeMode, onBack }) {
  const label = role === "seller" ? "Seller" : "Reseller";
  const palette = accessColors[role];
  const canSubmit = Boolean(identifier.trim() && password && !busy);

  return (
    <PartnerAuthCard role={role} artwork={<ShopMark />} title={`${label} sign in`} subtitle={`Use your ${label.toLowerCase()} ID or email to continue.`}>
      <Notice message={notice} />
      <Notice message={error} error />
      <LoginField tone={identity}
        label={`${label} ID or email`}
        icon="person-outline"
        value={identifier}
        onChangeText={setIdentifier}
        autoComplete="username"
        autoCapitalize="none"
        autoCorrect={false}
        placeholder={role === "seller" ? "HRS123456 or email" : "HRR123456 or email"}
      />
      <LoginField tone={secret}
        label="Password"
        icon="lock-closed-outline"
        value={password}
        onChangeText={setPassword}
        autoComplete="current-password"
        secureTextEntry
        returnKeyType="go"
        onSubmitEditing={canSubmit ? submitLogin : undefined}
        placeholder="Enter your password"
      />
      <Pressable accessibilityRole="button" disabled={busy} style={styles.forgot} onPress={() => changeMode("forgot")}>
        <Ionicons name="key-outline" size={16} color={palette.ink} />
        <Text style={[styles.link, { color: palette.ink }]}>Forgot password?</Text>
      </Pressable>
      <Pressable accessibilityRole="button" accessibilityState={{ disabled: !canSubmit, busy }}
        disabled={!canSubmit} onPress={submitLogin}
        style={({ pressed }) => [styles.register, styles.submit, canSubmit && styles.active, pressed && { opacity: 0.85 }]}>
        <Text style={[styles.link, { color: "white" }]}>{busy ? "Signing in…" : "Sign in"}</Text>
        <Ionicons name="arrow-forward" size={20} color="white" />
      </Pressable>
      <Pressable accessibilityRole="button" disabled={busy} style={[styles.register, styles.create]} onPress={() => changeMode("register")}>
        <Ionicons name="person-add-outline" size={18} color="#086653" />
        <Text style={[styles.link, { color: "#086653" }]}>Create a {label.toLowerCase()} account</Text>
      </Pressable>
      <Pressable accessibilityRole="button" disabled={busy} style={styles.accountLink} onPress={onBack}>
        <Ionicons name="arrow-back" size={14} color={palette.ink} />
        <Text style={[styles.accountLinkText, { color: palette.ink }]}>Back to Seller / Reseller</Text>
      </Pressable>
    </PartnerAuthCard>
  );
}

const styles = StyleSheet.create({
  mark: { width: 52, height: 52, borderRadius: 18, alignItems: "center", justifyContent: "center", backgroundColor: "#ffffff20", borderWidth: 1, borderColor: "#ffffff66" },
  spark: { position: "absolute", top: -6, right: -4 },
  submit: { minHeight: 52, backgroundColor: "#736887" },
  active: { backgroundColor: "#5623ae", ...sellerGradient("#482196, #7034c5 55%, #ac2968") },
  create: { backgroundColor: "#e0faf1", borderWidth: 1, borderColor: "#a5e5cf" },
  accountLink: { alignSelf: "center", minHeight: 44, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6 },
  accountLinkText: { fontSize: 12, fontWeight: "700" },
  forgot: { flexDirection: "row", alignItems: "center", gap: 5, alignSelf: "flex-end", justifyContent: "center", minHeight: 42, marginVertical: -5 },
  link: { flexShrink: 1, textAlign: "center", fontSize: 14, fontWeight: "800" },
  register: { minHeight: 44, borderRadius: 12, flexDirection: "row", justifyContent: "center", alignItems: "center", gap: 8, padding: 8 },
});
