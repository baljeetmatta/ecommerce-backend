import { Ionicons } from "@expo/vector-icons";
import { Pressable, StyleSheet } from "react-native";
import { Text } from "@/components/Typography";
import PartnerAuthCard from "@/components/PartnerAuthCard";
import { Button, Field, Notice } from "@/components/Ui";
import { accessColors } from "@/theme";

export default function LoginScreen({ role, notice, error, identifier, setIdentifier, password, setPassword, busy, submitLogin, changeMode, onBack }) {
  const label = role === "seller" ? "Seller" : "Reseller";
  const palette = accessColors[role];
  const canSubmit = Boolean(identifier.trim() && password && !busy);

  return (
    <PartnerAuthCard role={role} title={`${label} sign in`} subtitle={`Use your ${label.toLowerCase()} ID or email to continue.`}>
      <Notice message={notice} />
      <Notice message={error} error />
      <Field
        label={`${label} ID or email`}
        icon="person-outline"
        value={identifier}
        onChangeText={setIdentifier}
        autoComplete="username"
        autoCapitalize="none"
        autoCorrect={false}
        placeholder={role === "seller" ? "HRS123456 or email" : "HRR123456 or email"}
      />
      <Field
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
        <Text style={[styles.link, { color: palette.ink }]}>Forgot password?</Text>
      </Pressable>
      <Button title="Sign in" icon="log-in-outline" loading={busy} disabled={!canSubmit} onPress={submitLogin} />
      <Pressable accessibilityRole="button" disabled={busy} style={[styles.register, { backgroundColor: palette.tint }]} onPress={() => changeMode("register")}>
        <Text style={[styles.link, { color: palette.ink }]}>Create a {label.toLowerCase()} account</Text>
        <Ionicons name="arrow-forward" size={16} color={palette.ink} />
      </Pressable>
      <Pressable accessibilityRole="button" disabled={busy} style={styles.accountLink} onPress={onBack}>
        <Ionicons name="arrow-back" size={14} color={palette.ink} />
        <Text style={[styles.accountLinkText, { color: palette.ink }]}>Back to Seller / Reseller</Text>
      </Pressable>
    </PartnerAuthCard>
  );
}

const styles = StyleSheet.create({
  accountLink: { alignSelf: "center", minHeight: 44, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6 },
  accountLinkText: { fontSize: 12, fontWeight: "700" },
  forgot: { alignSelf: "flex-end", justifyContent: "center", minHeight: 42, marginVertical: -5 },
  link: { textAlign: "center", fontSize: 14, fontWeight: "800" },
  register: { minHeight: 44, borderRadius: 12, flexDirection: "row", justifyContent: "center", alignItems: "center", gap: 8, padding: 8 },
});
