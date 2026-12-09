import { Ionicons } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Modal, Pressable, ScrollView, StyleSheet, View } from "react-native";
import { Text } from "@/components/Typography";
import { PartnerLogo } from "@/components/PartnerBrand";
import { colors, sellerGradient, usePartnerTheme } from "@/theme";

import { formatMoney } from "@/lib/api";

export const menuItems = {
  seller: [
    ["dashboard", "Dashboard", "grid-outline"], ["profile", "Profile", "person-outline"],
    ["products", "Products", "cube-outline"], ["orders", "Orders", "receipt-outline"],
    ["returns", "Returns & Refunds", "return-down-back-outline"], ["wallet", "Wallet", "wallet-outline"],
    ["payouts", "Payouts", "cash-outline"], ["reports", "Reports", "bar-chart-outline"], ["engagement", "Product engagement", "stats-chart-outline"],
    ["links", "Seller links", "link-outline"], ["referrals", "My Referrals", "people-outline"], ["marketing", "Marketing", "megaphone-outline"],
    ["reviews", "Reviews & Ratings", "star-outline"], ["kyc", "KYC Verification", "shield-checkmark-outline"],
    ["bank", "Bank Details", "card-outline"], ["support", "Support Tickets", "headset-outline"],
    ["password", "Change Password", "key-outline"],
  ],
  reseller: [
    ["dashboard", "Dashboard", "grid-outline"], ["add", "Set margin", "pricetag-outline"],
    ["products", "My products", "cube-outline"], ["links", "Share & earn", "share-social-outline"],
    ["orders", "My orders", "receipt-outline"], ["returns", "Returns / RTO", "return-down-back-outline"],
    ["earnings", "My earnings", "trending-up-outline"], ["payouts", "Wallet / withdraw", "wallet-outline"],
    ["referrals", "Referral & rewards", "gift-outline"], ["performance", "My performance", "speedometer-outline"],
    ["offers", "Offers & promotions", "megaphone-outline"], ["wishlist", "Wishlist", "heart-outline"],
    ["marketing", "Marketing tools", "megaphone-outline"], ["reports", "Reports", "bar-chart-outline"], ["engagement", "Product engagement", "stats-chart-outline"], ["notifications", "Notifications", "notifications-outline"],
    ["support", "Help & support", "help-circle-outline"], ["profile", "My profile", "person-outline"],
    ["bank", "Bank details", "card-outline"], ["address", "Address change", "location-outline"], ["kyc", "KYC verification", "shield-checkmark-outline"], ["settings", "Settings", "settings-outline"],
    ["password", "Change password", "key-outline"],
  ],
};

const menuColors = {
  violet: { ink: "#6426bc", icon: "#ede0ff", row: "#f8f3ff" },
  blue: { ink: "#2155b3", icon: "#dce8ff", row: "#f1f6ff" },
  teal: { ink: "#09686b", icon: "#d4f1ee", row: "#edf9f7" },
  green: { ink: "#146b47", icon: "#d9f2e3", row: "#eff9f2" },
  amber: { ink: "#8a4d0b", icon: "#ffe8c2", row: "#fff7e9" },
  rose: { ink: "#a42b59", icon: "#fbe0eb", row: "#fff2f7" },
};

const menuItemColors = {
  dashboard: "violet",
  add: "amber",
  profile: "blue",
  products: "teal",
  orders: "violet",
  returns: "rose",
  wallet: "green",
  earnings: "green",
  payouts: "amber",
  reports: "blue",
  links: "violet",
  referrals: "teal",
  performance: "blue",
  offers: "amber",
  wishlist: "rose",
  marketing: "rose",
  reviews: "amber",
  kyc: "green",
  bank: "blue",
  address: "teal",
  notifications: "violet",
  settings: "blue",
  support: "teal",
  password: "violet",
};

export default function PartnerMenu({ visible, role, selected, onSelect, onClose, onLogout, user, branding, counts = {}, walletBalance }) {
  const theme = usePartnerTheme();
  const insets = useSafeAreaInsets();
  const seller = role === "seller";
  const items = menuItems[role] || [];
  const selectedGradient = seller ? "#5520dd, #7d22ef" : theme.buttonGradient;
  const accountSectionStart = seller ? "bank" : "profile";
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View style={styles.overlay}>
        <View style={[styles.panel, {paddingTop: insets.top + 18, paddingBottom: insets.bottom + 12}]}>
          <View style={styles.top}>
            <View style={styles.brandBlock}>
              <PartnerLogo settings={branding} style={styles.logo} />
              <Text style={styles.brand}>{seller ? "Seller Dashboard" : "Reseller Dashboard"}</Text>
            </View>
            <Pressable accessibilityRole="button" accessibilityLabel="Close menu" onPress={onClose} hitSlop={10}><Ionicons name="close" size={25} color={colors.ink} /></Pressable>
          </View>
          {!seller && <View style={[styles.account, {backgroundColor: theme.canvas}]}>
            <Text style={styles.accountName} numberOfLines={1}>{user?.companyName || user?.businessName || user?.name || user?.fullName || "Partner account"}</Text>
            <Text style={[styles.accountCode, {color: theme.primary}]}>{user?.resellerId}</Text>
          </View>}
          <ScrollView contentContainerStyle={styles.nav}>
            <Text style={styles.sectionLabel}>{seller ? "SELLER MENU" : "RESELLER MENU"}</Text>
            {items.map(([id, title, icon]) => {
              const active = selected === id;
              const palette = menuColors[menuItemColors[id]] || menuColors.violet;
              const menuIcon = <Ionicons name={icon} size={19} color={active ? colors.surface : palette.ink} />;
              return (
                <View key={id}>
                  {id === accountSectionStart && <Text style={styles.sectionLabel}>ACCOUNT & SETTINGS</Text>}
                  <Pressable
                    onPress={() => onSelect(id)}
                    accessibilityRole="button"
                    accessibilityLabel={counts[id] > 0 ? `${title}, ${counts[id]}` : title}
                    accessibilityState={{selected: active}}
                    style={[styles.item, {backgroundColor: palette.row}, active && {backgroundColor: theme.navSelected, ...sellerGradient(selectedGradient)}]}
                  >
                    <View style={[styles.iconTile, {backgroundColor: active ? "rgba(255,255,255,0.22)" : palette.icon}]}>{menuIcon}</View>
                    <Text style={[styles.itemText, {color: palette.ink}, active && {color: colors.surface, fontWeight: "800"}]}>{title}</Text>
                    {counts[id] > 0 && <Text accessibilityLabel={String(counts[id])} style={[styles.count, {backgroundColor: palette.icon, color: palette.ink}, active && styles.selectedCount]}>{counts[id] > 99 ? "99+" : counts[id]}</Text>}
                  </Pressable>
                </View>
              );
            })}
            <Pressable accessibilityRole="button" onPress={() => onSelect(seller ? "wallet" : "payouts")} style={[styles.wallet, !seller && {backgroundColor: theme.primary, ...sellerGradient(theme.buttonGradient)}]}>
              <Text style={styles.walletLabel}>Wallet Balance</Text>
              <Text style={styles.walletAmount}>{formatMoney(walletBalance)}</Text>
            </Pressable>
          </ScrollView>
          <Pressable accessibilityRole="button" onPress={onLogout} style={styles.logout}><Ionicons name="log-out-outline" size={20} color={colors.danger} /><Text style={styles.logoutText}>{seller ? "Logout" : "Sign out"}</Text></Pressable>
        </View>
        <Pressable accessibilityLabel="Dismiss menu" style={styles.dismiss} onPress={onClose} />
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: { flex: 1, flexDirection: "row", backgroundColor: "rgba(22,21,48,0.46)" },
  dismiss: { flex: 1 },
  panel: { width: "84%", maxWidth: 350, backgroundColor: colors.surface, paddingHorizontal: 16 },
  top: { flexDirection: "row", alignItems: "center", gap: 11 },
  brandBlock: { flex: 1, minWidth: 0, gap: 4 },
  logo: { width: "100%", maxWidth: 160, height: 44 },
  brand: { fontSize: 16, fontWeight: "900", color: colors.ink },
  account: { marginTop: 20, marginBottom: 13, padding: 13, borderRadius: 14, backgroundColor: colors.canvas, gap: 4 },
  accountName: { color: colors.ink, fontSize: 14, fontWeight: "800" },
  accountCode: { color: colors.primary, fontSize: 11, fontWeight: "800" },
  nav: { paddingTop: 12, paddingBottom: 18, gap: 3 },
  sectionLabel: {color: colors.muted, fontSize: 10, fontWeight: "800", letterSpacing: 1, padding: 11},
  count: {backgroundColor: "#f0e8ff", color: "#6d27d8", borderRadius: 12, paddingHorizontal: 6, paddingVertical: 2, fontSize: 10, fontWeight: "800"},
  selectedCount: {backgroundColor: "rgba(255,255,255,0.22)", color: "#fff"},
  wallet: {marginTop: 12, padding: 15, borderRadius: 11, backgroundColor: "#7b25ea", ...sellerGradient("#5028e7, #7b25ea 58%, #ed3d9d")},
  walletLabel: {color: "#f0eaff", fontSize: 12, fontWeight: "600"},
  walletAmount: {color: "#fff", fontSize: 18, fontWeight: "800"},
  item: { minHeight: 45, paddingHorizontal: 11, borderRadius: 9, flexDirection: "row", alignItems: "center", gap: 12 },
  iconTile: { width: 32, height: 32, borderRadius: 9, alignItems: "center", justifyContent: "center" },
  itemText: { flex: 1, color: colors.navInk, fontSize: 14, fontWeight: "650" },
  logout: { minHeight: 45, borderTopWidth: 1, borderTopColor: colors.line, flexDirection: "row", alignItems: "center", gap: 11, paddingHorizontal: 10, marginTop: 3 },
  logoutText: { color: colors.danger, fontWeight: "800" },
});
