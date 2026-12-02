import { Ionicons } from "@expo/vector-icons";
import { Pressable, StyleSheet, View } from "react-native";
import { Text } from "@/components/Typography";
import { Button, Field, Notice, SelectChips } from "@/components/Ui";
import { colors } from "@/theme";

export default function ResellerRegistration({ form, update, busy, error, notice, certificateName, onUpload, onVerifyGstin, onRegister }) {
  return (
    <View style={styles.form}>
      <Notice message={error} error /><Notice message={notice} />
      <Field label="Full name" value={form.fullName} onChangeText={(fullName) => update({ fullName })} autoComplete="name" />
      <Field label="Mobile number" value={form.mobile} onChangeText={(mobile) => update({ mobile: mobile.replace(/\D/g, "").slice(0, 10) })} keyboardType="phone-pad" maxLength={10} />
      <Field label="Email address" value={form.email} onChangeText={(email) => update({ email })} autoCapitalize="none" keyboardType="email-address" />
      <Field label="Password" value={form.password} onChangeText={(password) => update({ password })} secureTextEntry />
      <Field label="Confirm password" value={form.confirmPassword} onChangeText={(confirmPassword) => update({ confirmPassword })} secureTextEntry />
      <SelectChips label="GST registration" options={[["non-gst", "Non-GST"], ["gst", "GST registered"]]} value={form.gstStatus} onChange={(gstStatus) => update({ gstStatus, gstin: "", gstCertificate: "", taxVerificationToken: "" })} />
      {form.gstStatus === "gst" ? <>
        <Field label="GSTIN" value={form.gstin} onChangeText={(gstin) => update({ gstin: gstin.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 15), gstCertificate: "", taxVerificationToken: "" })} autoCapitalize="characters" maxLength={15} />
        <Button title="Verify GSTIN" outline loading={busy} onPress={onVerifyGstin} />
        <Button title={certificateName || "Upload GST certificate"} outline loading={busy} icon="document-attach-outline" onPress={onUpload} />
      </> : null}
      <Field label="Business / shop name" value={form.businessName} onChangeText={(businessName) => update({ businessName })} />
      <Field label="Business type" value={form.businessType} onChangeText={(businessType) => update({ businessType })} placeholder="Retail shop, online seller, etc." />
      <Field label="City" value={form.city} onChangeText={(city) => update({ city })} />
      <Field label="Business address" value={form.address} onChangeText={(address) => update({ address })} multiline />
      <Pressable onPress={() => update({ termsAccepted: !form.termsAccepted })} style={styles.checkRow}><Ionicons name={form.termsAccepted ? "checkbox" : "square-outline"} size={21} color={colors.primary} /><Text style={styles.checkText}>I accept the Terms & Conditions and Privacy Policy.</Text></Pressable>
      <Button title="Create reseller account" loading={busy} onPress={onRegister} disabled={!form.termsAccepted} />
    </View>
  );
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
