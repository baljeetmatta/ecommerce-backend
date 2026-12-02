import PartnerAuthCard from "@/components/PartnerAuthCard";
import LoginScreen from "@/screens/LoginScreen";
import ForgotPasswordScreen from "@/screens/ForgotPasswordScreen";
import ResetPasswordScreen from "@/screens/ResetPasswordScreen";
import SellerRegistration from "@/screens/SellerRegistration";
import ResellerRegistration from "@/screens/ResellerRegistration";
import { Ionicons } from "@expo/vector-icons";
import { useRef, useState } from "react";
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from "react-native";
import { Text } from "@/components/Typography";
import { api } from "@/lib/api";
import { Button } from "@/components/Ui";
import { colors, usePartnerTheme } from "@/theme";

const sellerStart = {
  name: "", companyName: "", businessName: "", houseNumber: "", roadArea: "",
  address: "", city: "", state: "", pinCode: "", mobile: "", email: "",
  pickupSameAsBusiness: true, pickupAddress: "", pickupCity: "", pickupState: "", pickupPinCode: "",
  isGstRegistered: false, gstNumber: "", gstState: "", businessState: "",
  gstCertificate: "", taxVerificationToken: "", declarationAccepted: false,
};
const resellerStart = {
  fullName: "", mobile: "", email: "", password: "", confirmPassword: "",
  gstStatus: "non-gst", gstin: "", gstCertificate: "", gstState: "",
  taxVerificationToken: "", businessName: "", businessType: "", city: "",
  address: "", termsAccepted: false,
};

export default function PartnerAccess({ role, onBack, onAuthenticated, initialError = "" }) {
  const theme = usePartnerTheme();
  const scrollRef = useRef(null);
  const scrollToTop = () => scrollRef.current?.scrollTo({y: 0, animated: false});
  const [mode, setMode] = useState("login");
  const roleName = role === "seller" ? "Seller" : "Reseller";
  const recoveringPassword = mode === "forgot" || mode === "reset";
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [form, setForm] = useState(role === "seller" ? sellerStart : resellerStart);
  const [challengeId, setChallengeId] = useState("");
  const [otp, setOtp] = useState("");
  const [certificateName, setCertificateName] = useState("");
  const [error, setError] = useState(initialError);
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);

  const update = (patch) => setForm((current) => ({ ...current, ...patch }));
  const changeMode = (next) => {
    scrollToTop();
    setMode(next);
    setChallengeId("");
    setOtp("");
    setError("");
    setNotice("");
  };
  const uploadCertificate = async () => {
    setBusy(true);
    setError("");
    try {
      const result = await api.uploadSellerCertificate();
      if (result) {
        update({ gstCertificate: result.url });
        setCertificateName("GST certificate uploaded");
      }
    } catch (uploadError) {
      setError(uploadError.message);
    } finally {
      setBusy(false);
    }
  };
  const verifyGstin = async () => {
    const gstin = role === "seller" ? form.gstNumber : form.gstin;
    setBusy(true);
    setError("");
    try {
      const result = await api.sellerVerifyTax(gstin);
      const name = result.tradeName || result.legalName || "";
      update(role === "seller"
        ? { taxVerificationToken: result.verificationToken, gstState: result.state || form.state, businessName: name || form.businessName, companyName: name || form.companyName }
        : { taxVerificationToken: result.verificationToken, gstState: result.state || "", businessName: name || form.businessName });
      setNotice(name ? `GSTIN verified for ${name}.` : "GSTIN verified.");
    } catch (verifyError) {
      setError(verifyError.message);
    } finally {
      setBusy(false);
    }
  };
  const submitLogin = async () => {
    setBusy(true);
    setError("");
    try {
      const result = role === "seller"
        ? await api.sellerLogin({ identifier: identifier.trim(), password })
        : await api.resellerLogin({ identifier: identifier.trim(), password });
      await onAuthenticated(role, result.token, result.seller || result.reseller);
    } catch (loginError) {
      setError(loginError.message);
    } finally {
      setBusy(false);
    }
  };
  const registerSeller = async () => {
    if (form.isGstRegistered && (!form.taxVerificationToken || !form.gstCertificate)) {
      setError("Verify your GSTIN and upload the GST certificate before continuing.");
      return;
    }
    if (!form.isGstRegistered && !form.declarationAccepted) {
      setError("Accept the Non-GST declaration to continue.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      const result = await api.sellerRegisterOtp(form);
      setChallengeId(result.challengeId);
      setOtp("");
      scrollToTop();
      setNotice(result.message || "Verification OTP sent to your email.");
    } catch (registrationError) {
      setError(registrationError.message);
    } finally {
      setBusy(false);
    }
  };
  const verifySeller = async () => {
    setBusy(true);
    setError("");
    try {
      const result = await api.sellerVerifyRegistrationOtp({ challengeId, code: otp.trim() });
      setNotice(`Account created. Seller ID: ${result.seller.sellerNumber}. Temporary password: ${result.temporaryPassword}. Save these details before signing in.`);
      setIdentifier(result.seller.sellerNumber);
      setPassword(result.temporaryPassword);
      setMode("login");
      setChallengeId("");
    } catch (verifyError) {
      setError(verifyError.message);
    } finally {
      setBusy(false);
    }
  };
  const registerReseller = async () => {
    const strongPassword = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z0-9]).{8,}$/.test(form.password);
    if (!strongPassword) {
      setError("Use at least 8 characters with uppercase, lowercase, number, and special character.");
      return;
    }
    if (form.password !== form.confirmPassword) {
      setError("Password and confirm password do not match.");
      return;
    }
    if (form.gstStatus === "gst" && (!form.taxVerificationToken || !form.gstCertificate)) {
      setError("Verify your GSTIN and upload the GST certificate before continuing.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      const result = await api.resellerRegister(form);
      await onAuthenticated(role, result.token, result.reseller);
    } catch (registrationError) {
      setError(registrationError.message);
    } finally {
      setBusy(false);
    }
  };
  const forgotPassword = async () => {
    setBusy(true);
    setError("");
    try {
      const result = role === "seller"
        ? await api.sellerForgot(identifier.trim())
        : await api.resellerForgot(identifier.trim());
      setNotice(result.message || "If the account exists, a reset code has been sent to its email.");
      setMode("reset");
    } catch (forgotError) {
      setError(forgotError.message);
    } finally {
      setBusy(false);
    }
  };
  const resetPassword = async () => {
    setBusy(true);
    setError("");
    try {
      const payload = { identifier: identifier.trim(), code: otp.trim(), password };
      if (role === "seller" && !/^\d{4}$/.test(password)) throw new Error("Seller passwords must be exactly 4 digits.");
      await (role === "seller" ? api.sellerReset(payload) : api.resellerReset(payload));
      setOtp("");
      setMode("login");
      setNotice("Password reset. Sign in with your new password.");
    } catch (resetError) {
      setError(resetError.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <KeyboardAvoidingView style={[styles.page, {backgroundColor: theme.canvas}]} behavior={Platform.OS === "ios" ? "padding" : undefined}>
      <ScrollView ref={scrollRef} contentContainerStyle={[styles.content, recoveringPassword && styles.recoveryPadding]} keyboardShouldPersistTaps="handled">
        {recoveringPassword && <Pressable accessibilityRole="button" disabled={busy} onPress={onBack} style={styles.back}><Ionicons name="arrow-back" size={20} color={colors.ink} /><Text style={styles.backText}>Choose account type</Text></Pressable>}
        {recoveringPassword && <View style={styles.brandLine}><View style={[styles.brandMark, {backgroundColor: theme.primary}]}><Ionicons name={role === "seller" ? "storefront" : "share-social"} size={24} color="white" /></View><View><Text style={styles.brand}>HRS <Text style={{ color: theme.primary }}>BASKET</Text></Text><Text style={styles.roleLabel}>{role === "seller" ? "SELLER PROGRAM" : "RESELLER PROGRAM"}</Text></View></View>}
        {mode === "login" && <LoginScreen onBack={onBack} {...{ role, notice, error, identifier, setIdentifier, password, setPassword, busy, submitLogin, changeMode, forgotPassword, otp, setOtp, resetPassword }} />}
        {mode === "forgot" && <ForgotPasswordScreen {...{ role, notice, error, identifier, setIdentifier, password, setPassword, busy, submitLogin, changeMode, forgotPassword, otp, setOtp, resetPassword }} />}
        {mode === "reset" && <ResetPasswordScreen {...{ role, notice, error, identifier, setIdentifier, password, setPassword, busy, submitLogin, changeMode, forgotPassword, otp, setOtp, resetPassword }} />}
        {mode === "register" && (
          <PartnerAuthCard role={role} title={`Create a ${roleName.toLowerCase()} account`} subtitle={role === "seller" ? "Enter your details to register your business." : "Enter your personal, business and sign-in details."}>
            {role === "seller"
              ? <SellerRegistration
                  form={form}
                  update={update}
                  busy={busy}
                  error={error}
                  notice={notice}
                  challengeId={challengeId}
                  otp={otp}
                  setOtp={setOtp}
                  certificateName={certificateName}
                  onUpload={uploadCertificate}
                  onVerifyGstin={verifyGstin}
                  onRegister={registerSeller}
                  onVerify={verifySeller}
                  onStepChange={scrollToTop}
                  onClearFeedback={() => { setError(""); setNotice(""); }}
                  onEditRegistration={() => { setChallengeId(""); setOtp(""); setError(""); setNotice(""); }}
                  onSignIn={() => changeMode("login")}
                />
              : <ResellerRegistration
                  form={form}
                  update={update}
                  busy={busy}
                  error={error}
                  notice={notice}
                  certificateName={certificateName}
                  onUpload={uploadCertificate}
                  onVerifyGstin={verifyGstin}
                  onRegister={registerReseller}
                />
            }
            {role === "reseller" && <Button title="Back to sign in" outline disabled={busy} onPress={() => changeMode("login")} />}
          </PartnerAuthCard>
        )}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: colors.canvas },
  content: { flexGrow: 1, width: "100%", maxWidth: 580, alignSelf: "center", gap: 16 },
  recoveryPadding: { paddingHorizontal: 23, paddingTop: 16, paddingBottom: 42 },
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
