import { Ionicons } from "@expo/vector-icons";
import { useState } from "react";
import { Modal, Pressable, ScrollView, StyleSheet, View } from "react-native";
import { Text } from "@/components/Typography";
import { Button, Field, Notice, SelectChips } from "@/components/Ui";
import { colors } from "@/theme";

const businessStates = ["Andaman and Nicobar Islands", "Andhra Pradesh", "Arunachal Pradesh", "Assam", "Bihar", "Chandigarh", "Chhattisgarh", "Dadra and Nagar Haveli and Daman and Diu", "Delhi", "Goa", "Gujarat", "Haryana", "Himachal Pradesh", "Jammu and Kashmir", "Jharkhand", "Karnataka", "Kerala", "Ladakh", "Lakshadweep", "Madhya Pradesh", "Maharashtra", "Manipur", "Meghalaya", "Mizoram", "Nagaland", "Odisha", "Puducherry", "Punjab", "Rajasthan", "Sikkim", "Tamil Nadu", "Telangana", "Tripura", "Uttar Pradesh", "Uttarakhand", "West Bengal"];

export default function SellerRegistration({ form, update, busy, error, notice, challengeId, otp, setOtp, certificateName, onUpload, onVerifyGstin, onRegister, onVerify, onClearFeedback, onEditRegistration, onSignIn, onStepChange }) {
  const [step, setStep] = useState(0);
  const [statesOpen, setStatesOpen] = useState(false);
  const [stepError, setStepError] = useState("");
  const [gstSelected, setGstSelected] = useState(Boolean(form.isGstRegistered || form.declarationAccepted || challengeId));
  const steps = ["Seller details", "Business address", "GST details"];
  const pinValid = value => /^\d{6}$/.test(value || "");
  const validate = () => {
    if (step === 0) {
      if (![form.name, form.companyName].every(value => value.trim())) return "Enter the seller and company names.";
      if (!/^\d{10,15}$/.test(form.mobile)) return "Enter a valid mobile number.";
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) return "Enter a valid email address.";
      if (form.referralSellerId && !/^(HRS)?\d{6}$/.test(form.referralSellerId)) return "Enter a 6-digit referral Seller ID with or without the HRS prefix.";
    } else if (step === 1) {
      if (![form.houseNumber, form.roadArea, form.city, form.state].every(value => value.trim()) || !pinValid(form.pinCode)) return "Complete the business address and enter a 6-digit PIN code.";
      if (!form.pickupSameAsBusiness && (![form.pickupAddress, form.pickupCity, form.pickupState].every(value => value.trim()) || !pinValid(form.pickupPinCode))) return "Complete the pickup address and enter a 6-digit PIN code.";
    } else {
      if (!gstSelected) return "Choose your GST registration status.";
      if (form.isGstRegistered && (!form.businessName.trim() || !form.gstState.trim())) return "Enter the business name and GST state.";
    }
    return "";
  };
  const goTo = next => {
    setStepError("");
    onClearFeedback();
    setStep(next);
    onStepChange();
  };
  const next = () => {
    const message = validate();
    setStepError(message);
    if (message) return;
    if (step < steps.length - 1) goTo(step + 1);
    else onRegister();
  };
  return (
    <View style={styles.form}>
      <Text accessibilityRole="header" style={styles.titleSmall}>{challengeId ? "Verify your email" : steps[step]}</Text>
      <Text style={styles.subtitle}>{challengeId ? `Enter the one-time code sent to ${form.email}.` : ["Tell us how to reach you and identify your business.", "Enter your business and pickup location.", "Provide your GST registration details."][step]}</Text>
      <Notice message={stepError || error} error /><Notice message={notice} />
      {challengeId ? <>
        <Field label="Email verification code" value={otp} onChangeText={value => setOtp(value.replace(/\D/g, "").slice(0, 6))} keyboardType="number-pad" maxLength={6} textContentType="oneTimeCode" />
        <Button title="Verify code and create account" loading={busy} disabled={otp.length !== 6} onPress={onVerify} />
        <Button title="Resend code" outline disabled={busy} onPress={onRegister} />
        <Button title="Back to registration" outline disabled={busy} onPress={onEditRegistration} />
      </> : <>
        {step === 0 && <>
          <Field label="Seller name" value={form.name} onChangeText={(name) => update({ name })} />
          <Field label="Company name" value={form.companyName} onChangeText={(companyName) => update({ companyName })} />
          <Field label="Mobile number" value={form.mobile} onChangeText={(mobile) => update({ mobile: mobile.replace(/\D/g, "").slice(0, 15) })} keyboardType="phone-pad" />
          <Field label="Email address" value={form.email} onChangeText={(email) => update({ email })} autoCapitalize="none" keyboardType="email-address" />
          <Field label="Referral seller ID (optional)" value={form.referralSellerId || ""} onChangeText={referralSellerId => update({ referralSellerId: referralSellerId.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 9) })} placeholder="123456 or HRS123456" autoCapitalize="characters" />
        </>}
        {step === 1 && <>
          <Field label="House no. / building" maxLength={100} value={form.houseNumber} onChangeText={(houseNumber) => update({ houseNumber, address: [houseNumber, form.roadArea].filter(Boolean).join(", ") })} />
          <Field label="Road / area / colony" maxLength={500} value={form.roadArea} onChangeText={(roadArea) => update({ roadArea, address: [form.houseNumber, roadArea].filter(Boolean).join(", ") })} />
          <Field label="City" value={form.city} onChangeText={(city) => update({ city })} />
          <Field label="Business state" value={form.state} onChangeText={(state) => update({ state, businessState: state })} />
          <Field label="PIN code" value={form.pinCode} onChangeText={(pinCode) => update({ pinCode: pinCode.replace(/\D/g, "").slice(0, 6) })} keyboardType="number-pad" maxLength={6} />
          <Pressable accessibilityRole="checkbox" accessibilityState={{checked: form.pickupSameAsBusiness}} onPress={() => update({pickupSameAsBusiness: !form.pickupSameAsBusiness})} style={styles.checkRow}>
            <Ionicons name={form.pickupSameAsBusiness ? "checkbox" : "square-outline"} size={21} color={colors.primary} />
            <Text style={styles.checkText}>Pickup address is the same as business address</Text>
          </Pressable>
          {!form.pickupSameAsBusiness && <>
            <Field label="Pickup address" value={form.pickupAddress} onChangeText={pickupAddress => update({pickupAddress})} multiline />
            <Field label="Pickup city" value={form.pickupCity} onChangeText={pickupCity => update({pickupCity})} />
            <Field label="Pickup state" value={form.pickupState} onChangeText={pickupState => update({pickupState})} />
            <Field label="Pickup PIN code" value={form.pickupPinCode} onChangeText={value => update({pickupPinCode: value.replace(/\D/g, "").slice(0, 6)})} keyboardType="number-pad" />
          </>}
        </>}
        {step === 2 && <>
          <SelectChips label="Is your business GST registered?" options={[[true, "GST registered"], [false, "Not GST registered"]]} value={gstSelected ? form.isGstRegistered : undefined} onChange={(isGstRegistered) => { if (gstSelected && isGstRegistered === form.isGstRegistered) return; setGstSelected(true); onClearFeedback(); update({ isGstRegistered, gstNumber: "", gstCertificate: "", taxVerificationToken: "", declarationAccepted: false }); }} />
          {gstSelected && (form.isGstRegistered ? <>
            <Field label="Business name" value={form.businessName} onChangeText={businessName => update({businessName})} />
            <Field label="GST state" value={form.gstState} onChangeText={gstState => update({gstState})} />
            <Field label="GSTIN / GST number" value={form.gstNumber} onChangeText={(gstNumber) => update({ gstNumber: gstNumber.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 15), taxVerificationToken: "", gstCertificate: "" })} autoCapitalize="characters" maxLength={15} />
            <Button title="Verify GSTIN" outline loading={busy} disabled={form.gstNumber.length !== 15} onPress={onVerifyGstin} />
            {form.taxVerificationToken ? <Text style={styles.uploaded}>Verified GST state: {form.gstState || "Not provided"}</Text> : null}
            <Button title={(form.gstCertificate && certificateName) || "Upload GST certificate"} outline loading={busy} disabled={!form.taxVerificationToken} icon="document-attach-outline" onPress={onUpload} />
          </> : <>
            <Text style={styles.checkText}>Business state</Text>
            <Button title={form.businessState || "Select state"} icon="chevron-down-outline" outline onPress={() => setStatesOpen(true)} />
            <Modal visible={statesOpen} transparent animationType="fade" onRequestClose={() => setStatesOpen(false)}>
              <View style={styles.stateOverlay}>
                <View accessibilityViewIsModal style={styles.statePicker}>
                  <Text accessibilityRole="header" style={styles.titleSmall}>Business state</Text>
                  <ScrollView keyboardShouldPersistTaps="handled">
                    {businessStates.map(state => <Pressable key={state} accessibilityRole="button" accessibilityState={{ selected: form.businessState === state }} style={styles.stateOption} onPress={() => {
                      update({ businessState: state, state });
                      setStatesOpen(false);
                    }}><Text style={styles.checkText}>{state}</Text>{form.businessState === state && <Ionicons name="checkmark" size={18} color={colors.primary} />}</Pressable>)}
                  </ScrollView>
                  <Button title="Close" outline onPress={() => setStatesOpen(false)} />
                </View>
              </View>
            </Modal>
            <Pressable accessibilityRole="checkbox" accessibilityState={{checked: form.declarationAccepted}} onPress={() => update({declarationAccepted: !form.declarationAccepted})} style={styles.checkRow}>
              <Ionicons name={form.declarationAccepted ? "checkbox" : "square-outline"} size={21} color={colors.primary} />
              <Text style={styles.checkText}>I declare that the business is not GST registered and accept same-state selling restrictions.</Text>
            </Pressable>
          </>)}
        </>}
        <Button title={step === 2 ? "Verify email & register" : "Continue"} icon="arrow-forward-outline" loading={busy} onPress={next} />
        <Button title={step ? "Back" : "Back to sign in"} disabled={busy} outline onPress={() => step ? goTo(step - 1) : onSignIn()} />
      </>}
    </View>
  );
}

const styles = StyleSheet.create({
  form: {gap: 14},
  titleSmall: {color: colors.ink, fontWeight: "900", fontSize: 24},
  subtitle: {color: colors.muted, fontSize: 14, lineHeight: 21},
  checkRow: {flexDirection: "row", alignItems: "center", gap: 9, paddingVertical: 6},
  checkText: {flex: 1, color: colors.ink, lineHeight: 20, fontSize: 13},
  stateOverlay: {flex: 1, justifyContent: "center", padding: 24, backgroundColor: "rgba(22,21,48,0.46)"},
  statePicker: {alignSelf: "center", width: "100%", maxWidth: 440, maxHeight: "78%", backgroundColor: colors.surface, borderRadius: 16, padding: 16, gap: 12},
  stateOption: {minHeight: 44, borderBottomWidth: 1, borderColor: colors.line, flexDirection: "row", alignItems: "center", gap: 10},
  uploaded: {color: colors.success, fontSize: 13, fontWeight: "700"},
});
