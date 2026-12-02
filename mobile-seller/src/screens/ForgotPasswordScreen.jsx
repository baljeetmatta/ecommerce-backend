import { Pressable, StyleSheet, View } from "react-native";
import { Text } from "@/components/Typography";
import { Button, Field, Notice } from "@/components/Ui";
import { colors } from "@/theme";

export default function ForgotPasswordScreen({ role, notice, error, identifier, setIdentifier, password, setPassword, busy, submitLogin, changeMode, forgotPassword, otp, setOtp, resetPassword }) {
return <>
          <Text style={styles.title}>Reset your password</Text>
          <Text style={styles.subtitle}>We’ll send a reset code to your registered email.</Text>
          <Notice message={error} error />
          <Field label="Seller / reseller ID or email" value={identifier} onChangeText={setIdentifier} autoCapitalize="none" />
          <Button title="Send reset code" loading={busy} onPress={forgotPassword} />
          <Pressable onPress={() => changeMode("login")}><Text style={styles.link}>Back to sign in</Text></Pressable>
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
