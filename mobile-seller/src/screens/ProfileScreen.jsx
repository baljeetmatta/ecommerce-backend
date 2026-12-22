import { Ionicons } from "@expo/vector-icons";
import { useState } from "react";
import { Image, StyleSheet, View } from "react-native";
import { Text } from "@/components/Typography";
import { api, publicUrl } from "@/lib/api";
import { Button, DataRow, Field, Notice, SelectChips } from "@/components/Ui";

import { colors, portalPanel, taskTones } from "@/theme";

const sectionTitle = { color: colors.ink, fontSize: 18, fontWeight: "800" };
const approvalBadge = {
  alignSelf: "flex-start",
  backgroundColor: colors.successSoft,
  color: colors.success,
  borderRadius: 20,
  paddingHorizontal: 9,
  paddingVertical: 4,
  fontSize: 12,
  fontWeight: "800",
};
const approvedTone = { color: colors.success, backgroundColor: colors.successSoft };
const resellerApprovalTones = new Map([
  ["active", approvedTone],
  ["approved", approvedTone],
  ["verified", approvedTone],
  ["pending", { color: colors.pending, backgroundColor: colors.pendingSoft }],
  ["suspended", { color: colors.primaryDark, backgroundColor: colors.primarySoft }],
  ["rejected", { color: colors.danger, backgroundColor: colors.dangerSoft }],
]);
const neutralApprovalTone = { color: colors.muted, backgroundColor: colors.imageSurface };
const profileTones = {
  identity: { color: "#5e2ba7", backgroundColor: "#f0e6ff" },
  contact: { color: "#2456a5", backgroundColor: "#e7efff" },
  company: { color: "#09686b", backgroundColor: "#e0f5f4" },
  email: { color: "#9a3155", backgroundColor: "#fdeaf1" },
  tax: { color: "#854712", backgroundColor: "#fff3df" },
};
const businessFields = [["houseNumber", "House no. / building"], ["roadArea", "Road / area / colony"], ["city", "City"], ["state", "State"], ["pinCode", "PIN code"]];
const pickupFields = [["pickupAddress", "Pickup address"], ["pickupCity", "Pickup city"], ["pickupState", "Pickup state"], ["pickupPinCode", "Pickup PIN code"]];
const addressText = values => values.filter(Boolean).join(", ");

export default function ProfileScreen({ role, user, onUserChange, withAction, onNavigate, busy }) {
  const seller = role === "seller";
  const avatar = user.profileImage || user.customer?.profileImage;
  const locked = seller && user.approvalStatus === "approved";
  const resellerStatus = String(user.status || "pending").trim().toLowerCase() || "pending";
  const resellerApprovalTone = resellerApprovalTones.get(resellerStatus) || neutralApprovalTone;
  const resellerApprovalIcon = resellerApprovalTone === approvedTone ? "shield-checkmark-outline"
    : resellerStatus === "pending" ? "time-outline" : "shield-outline";
  const resellerApprovalLabel = resellerStatus.charAt(0).toUpperCase() + resellerStatus.slice(1);
  const [form, setForm] = useState(() => ({
    name: user.name || "",
    companyName: user.companyName || "",
    mobile: user.mobile || "",
    houseNumber: user.houseNumber || "",
    roadArea: user.roadArea || user.address || "",
    city: user.city || "",
    state: user.state || "",
    pinCode: user.pinCode || "",
    pickupSameAsBusiness: user.pickupSameAsBusiness !== false,
    pickupAddress: user.pickupAddress || "",
    pickupCity: user.pickupCity || "",
    pickupState: user.pickupState || "",
    pickupPinCode: user.pickupPinCode || "",
    shippingMode: user.shippingMode || "shiprocket",
  }));
  const [pickup, setPickup] = useState("");
  const [error, setError] = useState("");
  const update = (key, value) => setForm(previous => ({ ...previous, [key]: value }));
  const run = async (action, message) => {
    setError("");
    try {
      return await withAction(action, message);
    } catch (failure) {
      setError(failure.message);
      return undefined;
    }
  };
  const fields = entries => entries.map(([key, label]) => {
    const pin = /pincode/i.test(key);
    return <Field key={key} label={label} value={form[key]} keyboardType={pin ? "number-pad" : "default"} maxLength={pin ? 6 : undefined} onChangeText={value => update(key, pin ? value.replace(/\D/g, "").slice(0, 6) : value)} />;
  });
  const save = () => {
    const changes = locked ? { shippingMode: form.shippingMode } : {
      ...form,
      address: addressText([form.houseNumber.trim(), form.roadArea.trim()]),
    };
    return run(() => api.updateSellerProfile(changes), "Profile updated.");
  };

  return <View style={styles.stack}>
    <View style={[styles.section, styles.profileHeader]}>
      <Text accessibilityRole="header" style={sectionTitle}>{seller ? "Profile" : "My profile"}</Text>
      {!!avatar && <Image source={{ uri: publicUrl(avatar) }} accessibilityLabel="Profile image" style={{ width: 80, height: 80, borderRadius: 40 }} />}
      <Button title={avatar ? "Change profile photo" : "Add profile photo"} icon="camera-outline" tone={taskTones.teal} outline loading={busy} onPress={() => run(async () => {
          if (!seller) {
            const photo = await api.uploadResellerPhoto();
            if (photo) onUserChange({ ...user, profileImage: photo.url });
            return;
          }
          const image = await api.uploadImage();
          if (image) return api.updateSellerProfile({ profileImage: image.url });
        })} />
      <Notice message={error} error />
      <DataRow title="Account ID" subtitle={user.sellerNumber || user.resellerId}
        icon="id-card-outline" tone={profileTones.identity} />
      {seller ? (
        <DataRow title="Approval" status={locked ? "✓ Approved" : user.approvalStatus || user.status} statusStyle={locked ? approvalBadge : undefined} tone={locked ? approvedTone : taskTones.amber} icon={locked ? "shield-checkmark-outline" : "shield-outline"} />
      ) : (
        <DataRow title="Approval" status={resellerApprovalLabel} statusStyle={[approvalBadge, resellerApprovalTone]}
          tone={resellerApprovalTone} icon={resellerApprovalIcon} />
      )}
    </View>
    <View style={styles.section}>
      <Text accessibilityRole="header" style={sectionTitle}>Business information</Text>
      {seller && !locked ? <>
        <Field label="Name" value={form.name} onChangeText={value => update("name", value)} />
        <Field label="Company name" value={form.companyName} onChangeText={value => update("companyName", value)} />
        <Field label="Mobile number" value={form.mobile} keyboardType="phone-pad" onChangeText={value => update("mobile", value.replace(/\D/g, "").slice(0, 15))} />
      </> : <>
        <DataRow title="Name" subtitle={user.name || user.fullName} icon="person-outline" tone={profileTones.identity} />
        <DataRow title="Company" subtitle={user.companyName || user.businessName} icon="business-outline" tone={profileTones.company} />
        <DataRow title="Mobile" subtitle={user.mobile} icon="call-outline" tone={profileTones.contact} />
      </>}
      <DataRow title="Email" subtitle={user.email} icon="mail-outline" tone={profileTones.email} />
      <DataRow title="GST registration" subtitle={user.gstNumber || user.gstin || "Not GST registered"} icon="receipt-outline" tone={profileTones.tax} />
      {seller && <DataRow title="Commission rate" icon="wallet-outline" tone={taskTones.emerald} right={`${Number(user.commissionRate || 0)}%`} />}
    </View>
    <View style={styles.section}>
      {seller ? <>
        <Text accessibilityRole="header" style={sectionTitle}>Business address</Text>
        {!locked ? fields(businessFields) : <Text>{addressText([user.address, user.city, user.state, user.pinCode]) || "No address on file."}</Text>}
      </> : <View style={{ padding: 12, gap: 8, borderRadius: 12, backgroundColor: profileTones.contact.backgroundColor }}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
          <Ionicons name="location-outline" size={20} color={profileTones.contact.color} />
          <Text accessibilityRole="header" style={[sectionTitle, { color: profileTones.contact.color, flexShrink: 1 }]}>Business address</Text>
        </View>
        <Text>{addressText([user.address, user.city, user.state, user.pinCode]) || "No address on file."}</Text>
      </View>}
      {seller && <>
        <Text accessibilityRole="header" style={sectionTitle}>Pickup address</Text>
        {locked ? <Text>{addressText([user.pickupAddress, user.pickupCity, user.pickupState, user.pickupPinCode]) || "No pickup address on file."}</Text> : <>
          <SelectChips label="Pickup address is the same as business address" value={form.pickupSameAsBusiness} options={[[true, "Yes"], [false, "No"]]} onChange={value => update("pickupSameAsBusiness", value)} />
          {!form.pickupSameAsBusiness && fields(pickupFields)}
        </>}
        <SelectChips label="Shipping preference" value={form.shippingMode} options={[["self", "Self delivery"], ["shiprocket", "ShipRocket"]]} onChange={value => update("shippingMode", value)} />
        <Button title="Save profile" icon="save-outline" tone={taskTones.emerald} outline loading={busy} onPress={save} />
        {user.shippingMode === "shiprocket" && <Button title="Check pickup verification" icon="shield-checkmark-outline" tone={taskTones.amber} outline loading={busy} onPress={async () => {
          const result = await run(() => api.pickupVerification());
          if (result) setPickup(result.message || `Pickup status: ${result.status}`);
        }} />}
        {!!pickup && <Notice message={pickup} />}
      </>}
    </View>
    <View style={styles.section}>
      <Text accessibilityRole="header" style={sectionTitle}>Account settings</Text>
      {seller && <Button title="Notifications" icon="notifications-outline" tone={taskTones.rose} outline onPress={() => onNavigate("notifications")} />}
      <Button title="Request address change" icon="location-outline" tone={taskTones.blue} outline onPress={() => onNavigate("address")} />
      <Button title="Bank & payout details" icon="card-outline" tone={taskTones.amber} outline onPress={() => onNavigate("bank")} />
      <Button title="Change password" icon="key-outline" tone={taskTones.rose} outline onPress={() => onNavigate("password")} />
      <Button title="Identity verification" icon="shield-checkmark-outline" tone={taskTones.violet} outline onPress={() => onNavigate("kyc")} />
    </View>
  </View>;
}


const styles = StyleSheet.create({
  stack: { gap: 13 },
  section: { ...portalPanel, gap: 12, padding: 14 },
  profileHeader: { backgroundColor: "#f0e8ff", borderColor: "#e4d3ff" },
});
