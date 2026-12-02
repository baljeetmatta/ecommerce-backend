import { Pressable, StyleSheet, View } from "react-native";
import { Text } from "@/components/Typography";
import { Button, Field, Notice } from "@/components/Ui";
import { colors } from "@/theme";

export default function ResetPasswordScreen({ role, notice, error, identifier, setIdentifier, password, setPassword, busy, submitLogin, changeMode, forgotPassword, otp, setOtp, resetPassword }) {
return <>
          <Text style={styles.title}>Enter reset code</Text>
          <Text style={styles.subtitle}>Enter the code sent to your account email and choose a new password.</Text>
          <Notice message={notice} />
          <Notice message={error} error />
          <Field label="Reset code" value={otp} onChangeText={setOtp} keyboardType="number-pad" />
          <Field label={role === "seller" ? "New 4-digit password" : "New password"} value={password} onChangeText={setPassword} secureTextEntry keyboardType={role === "seller" ? "number-pad" : "default"} />
          <Button title="Reset password" loading={busy} onPress={resetPassword} />
          <Button title="Back to sign in" outline onPress={() => changeMode("login")} />
        </>;
}
const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: colors.canvas },
  content: { flexGrow: 1, padding: 23, paddingTop: 16, paddingBottom: 42, gap: 16 },
  back: { flexDirection: "row", alignItems: "center", gap: 8, minHeight: 40 },
  backText: { color: colors.ink, fontWeight: "700" },
  brandLine: { flexDirection: "row", alignItems: "center", gap: 12, marginTop: 5, marginBottom: 13 },
  brandMark: { width: 50, height: 50, borderRadius: 16, backgroundColor: colors.primary, alignItems: "center", justifyContent: "center" },
  brand: { fontWeight: "900", fontSize: 17, color: colors.ink },
  roleLabel: { color: colors.muted, fontSize: 10, fontWeight: "800", letterSpacing: 1.5, marginTop: 3 },
  title: { color: colors.ink, fontWeight: "900", fontSize: 29, marginTop: 7 },
  titleSmall: { color: colors.ink, fontWeight: "900", fontSize: 22, marginTop: 6 },
  subtitle: { color: colors.muted, fontSize: 14, lineHeight: 21, marginTop: -7 },
  form: { gap: 14, marginTop: 6 },
  link: { color: colors.primary, textAlign: "center", fontSize: 14, fontWeight: "800", padding: 7 },
  linkInline: { color: colors.primary, fontWeight: "900" },
  switchText: { color: colors.muted, textAlign: "center", paddingVertical: 5 },
  checkRow: { flexDirection: "row", alignItems: "center", gap: 9, paddingVertical: 4 },
  checkText: { flex: 1, color: colors.ink, lineHeight: 20, fontSize: 13 },
  uploaded: { color: colors.success, fontSize: 13, fontWeight: "700" },
});
