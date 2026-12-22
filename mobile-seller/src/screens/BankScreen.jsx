import { useState } from "react";
import { Ionicons } from "@expo/vector-icons";
import { Linking, StyleSheet, View } from "react-native";
import { Text } from "@/components/Typography";
import { api } from "@/lib/api";
import { Button, DataRow, EmptyState, Field, Notice, SelectChips } from "@/components/Ui";
import { colors, portalPanel, resellerPalette } from "@/theme";

export default function BankScreen({ role, user, onUserChange, withAction, busy }) {
  const reseller = role === "reseller";
  const [form, setForm] = useState({ accountHolderName: user.bankDetails?.accountHolderName || user.paymentDetails?.accountHolder || "", accountNumber: "", confirmAccountNumber: "", accountType: "savings", ifsc: "", upiId: user.bankDetails?.upiId || user.paymentDetails?.upiId || "", upiDisplayName: user.bankDetails?.upiDisplayName || user.paymentDetails?.upiDisplayName || "" });
  const [challengeId, setChallengeId] = useState("");
  const [otp, setOtp] = useState("");
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const update = (key, value) => { setChallengeId(""); setOtp(""); setForm(current => ({ ...current, [key]: value })); };
  const bank = user.bankDetails || user.paymentDetails || {};
  const submit = async () => {
    setError("");
    setNotice("");
    try {
      if (role === "reseller") {
        const result = await api.updateResellerBank({
          accountHolder: form.accountHolderName,
          accountNumber: form.accountNumber,
          ifsc: form.ifsc.toUpperCase(),
          upiId: form.upiId,
          upiDisplayName: form.upiDisplayName,
        });
        onUserChange(result);
        setNotice("Verified bank account saved.");
        return;
      }
      if (!challengeId) {
        const result = await api.sellerBankOtp({ ...form, ifsc: form.ifsc.toUpperCase() });
        setChallengeId(result.challengeId);
        setNotice(result.message || "A verification code has been emailed to you.");
        return;
      }
      const result = await api.updateSellerBankWithOtp({ challengeId, otp: otp.trim() });
      onUserChange(result.seller || result);
      setChallengeId("");
      setNotice("Bank account verified successfully.");
    } catch (bankError) {
      setError(bankError.message);
    }
  };
  const requiredKyc = ["pan", "addressProof", "aadharFront", "aadharBack", "cancelledCheque", ...(user.isGstRegistered ? ["gstCertificate"] : [])];
  const kycApproved = requiredKyc.every(type => user.kyc?.[type]?.status === "approved");
  const locked = role === "seller" && Boolean(bank.verifiedAt);
  return (
    <View style={styles.stack}>
      <Text accessibilityRole="header" style={[styles.title, reseller && styles.resellerTitle]}>Bank & payout details</Text>
      <Text style={styles.subtitle}>{locked ? "Your bank account has been verified and is locked for security." : "Use an account in your name. Resellers verify their bank details before their first withdrawal."}</Text>
      {bank.bankName ? <View style={styles.bankCard}><Text style={styles.bankTitle}>{bank.bankName}</Text><Text style={styles.bankText}>{bank.accountHolderName || bank.accountHolder} · •••• {String(bank.accountNumber || "").slice(-4)}</Text><Text style={styles.bankText}>{bank.ifsc} · {bank.branch}</Text><Text style={styles.bankText}>{bank.verifiedAt ? "Verified" : "Not verified"}</Text></View> : null}
      {locked ? <Notice message="Contact HRS Basket support if these bank details need correction." /> : <>
        <Notice message={notice} /><Notice message={error} error />
        <Field label="Account holder" tone={reseller ? resellerPalette.violet : undefined} icon={reseller ? "person-outline" : undefined} value={form.accountHolderName} onChangeText={(value) => update("accountHolderName", value)} />
        <Field label="Account number" tone={reseller ? resellerPalette.blue : undefined} icon={reseller ? "card-outline" : undefined} value={form.accountNumber} onChangeText={(value) => update("accountNumber", value.replace(/\s/g, ""))} keyboardType="number-pad" />
        {role === "seller" ? <Field label="Confirm account number" value={form.confirmAccountNumber} onChangeText={(value) => update("confirmAccountNumber", value.replace(/\s/g, ""))} keyboardType="number-pad" /> : null}
        {role === "seller" ? <SelectChips label="Account type" options={[["savings", "Savings"], ["current", "Current"]]} value={form.accountType} onChange={(value) => update("accountType", value)} /> : null}
        <Field label="IFSC code" tone={reseller ? resellerPalette.gold : undefined} icon={reseller ? "business-outline" : undefined} value={form.ifsc} onChangeText={(value) => update("ifsc", value.toUpperCase())} autoCapitalize="characters" maxLength={11} />
        <Button title="Look up bank branch" tone={reseller ? resellerPalette.blue : undefined} icon={reseller ? "search-outline" : undefined} outline onPress={async () => { try { const result = await (role === "seller" ? api.sellerBankIfsc(form.ifsc) : api.resellerBankIfsc(form.ifsc)); setNotice(`${result.bankName} · ${result.branch}`); } catch (e) { setError(e.message); } }} />
        <Field label="UPI ID (optional)" tone={reseller ? resellerPalette.rose : undefined} icon={reseller ? "wallet-outline" : undefined} value={form.upiId} onChangeText={(value) => update("upiId", value)} autoCapitalize="none" />
        {role === "seller" && challengeId ? <Field label="Email verification code" value={otp} onChangeText={value => setOtp(value.replace(/\D/g, "").slice(0, 6))} keyboardType="number-pad" maxLength={6} /> : null}
        {role === "seller"
          ? !kycApproved && <Notice warning message="Seller bank verification is available after all required KYC documents are approved." />
          : <Notice icon="shield-checkmark-outline" message="Your bank and IFSC are verified by the server before saving." />}
        <Button title={role === "seller" && challengeId ? "Verify bank details" : role === "seller" ? "Send bank verification code" : "Verify and save bank details"} color={reseller ? resellerPalette.rose.color : undefined} icon={reseller ? "shield-checkmark-outline" : undefined} onPress={() => withAction(submit).catch(() => {})} loading={busy} disabled={role === "seller" && (!kycApproved || (!!challengeId && otp.length !== 6))} />
      </>}
    </View>
  );
}

const styles = StyleSheet.create({
  stack: { ...portalPanel, gap: 13, padding: 14 },
  title: { color: colors.ink, fontSize: 22, fontWeight: "900" },
  resellerTitle: { color: resellerPalette.violet.color },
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
