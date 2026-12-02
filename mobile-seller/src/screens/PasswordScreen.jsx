import { useState } from "react";
import { Ionicons } from "@expo/vector-icons";
import { Linking, StyleSheet, View } from "react-native";
import { Text } from "@/components/Typography";
import { api } from "@/lib/api";
import { Button, DataRow, EmptyState, Field, Notice, SelectChips } from "@/components/Ui";
import { colors, portalPanel } from "@/theme";


export default function PasswordScreen({ role, user, withAction }) {
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const submitPassword = async () => {
    setError("");
    setNotice("");
    if (newPassword !== confirmPassword) {
      setError("New password and confirmation do not match.");
      return;
    }
    if (role === "seller" && !/^\d{4}$/.test(newPassword)) {
      setError("Seller passwords must be exactly four digits.");
      return;
    }
    try {
      const result = await api.changePassword(role, { currentPassword, newPassword });
      setNotice(result.message || "Password changed.");
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
    } catch (passwordError) {
      setError(passwordError.message);
    }
  };
  const title = role === "seller"
    ? user.companyName || user.name || "Seller account"
    : user.businessName || user.fullName || "Reseller account";
  {
    return (
      <View style={styles.stack}>
        <Text style={styles.title}>Change password</Text>
        <Notice message={notice} /><Notice message={error} error />
        <Field label="Current password" value={currentPassword} onChangeText={setCurrentPassword} secureTextEntry keyboardType={role === "seller" ? "number-pad" : "default"} />
        <Field label={role === "seller" ? "New 4-digit password" : "New password"} value={newPassword} onChangeText={setNewPassword} secureTextEntry keyboardType={role === "seller" ? "number-pad" : "default"} />
        <Field label="Confirm new password" value={confirmPassword} onChangeText={setConfirmPassword} secureTextEntry keyboardType={role === "seller" ? "number-pad" : "default"} />
        {role === "reseller" ? <Text style={styles.subtitle}>Use at least eight characters with uppercase, lowercase, a number and a special character.</Text> : null}
        <Button title="Update password" onPress={() => withAction(submitPassword).catch(() => {})} />
      </View>
    );
  }
}
const styles = StyleSheet.create({
  stack: { ...portalPanel, gap: 13, padding: 14 },
  title: { color: colors.ink, fontSize: 22, fontWeight: "900" },
  subtitle: { color: colors.muted, fontSize: 13, lineHeight: 19 },
  kycBanner: { flexDirection: "row", alignItems: "center", gap: 10, padding: 14, borderRadius: 13, backgroundColor: colors.primarySoft },
  kycBannerText: { color: colors.primaryDark, fontWeight: "800", flex: 1 },
  document: { gap: 7 },
  errorText: { color: colors.danger, fontSize: 12 },
  bankCard: { padding: 16, borderRadius: 15, backgroundColor: colors.primarySoft, gap: 6 },
  bankTitle: { color: colors.primaryDark, fontSize: 16, fontWeight: "900" },
  bankText: { color: colors.muted, fontSize: 13 },
  supportCard: { alignItems: "center", padding: 22, gap: 10, backgroundColor: "white", borderWidth: 1, borderColor: colors.line, borderRadius: 17 },
  supportTitle: { color: colors.ink, fontSize: 18, fontWeight: "900" },
  supportBody: { color: colors.muted, textAlign: "center", lineHeight: 19 },
});
