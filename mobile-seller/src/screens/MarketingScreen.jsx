import { Ionicons } from "@expo/vector-icons";
import { StyleSheet, View } from "react-native";
import { Text } from "@/components/Typography";
import { Button, EmptyState } from "@/components/Ui";
import { SellingLinkCard } from "./LinksScreen";
import { colors, portalPanel } from "@/theme";

export default function MarketingScreen({ role, links: rows = [], onNavigate }) {
  if (role === "seller") return <View style={styles.panel}>
    <View style={styles.icon}><Ionicons name="megaphone-outline" size={26} color={colors.button} /></View>
    <Text style={styles.eyebrow}>Seller Marketing</Text>
    <Text accessibilityRole="header" style={styles.title}>Marketing tools are coming soon</Text>
    <Text style={styles.detail}>Create campaigns, promote products and reach more customers from one place.</Text>
    <Text style={styles.badge}>Coming Soon</Text>
    <Button title="Share store or product links" icon="link-outline" onPress={() => onNavigate("links")} />
  </View>;
  return (
    <View style={{ gap: 13 }}>
      <Text accessibilityRole="header" style={[styles.title, { textAlign: "left" }]}>Marketing tools</Text>
      <Button title="Create selling link" icon="add-circle-outline" onPress={() => onNavigate("add")} />
      {rows.map(link => <SellingLinkCard key={link._id} link={link} />)}
      {!rows.length && <EmptyState title="No products to share" detail="Create a selling link to share a product." />}
    </View>
  );
}


const styles = StyleSheet.create({
  panel: {...portalPanel, minHeight: 360, justifyContent: "center", alignItems: "center", gap: 12, padding: 24},
  icon: {padding: 14, borderRadius: 18, backgroundColor: colors.primarySoft},
  eyebrow: {color: colors.primary, fontWeight: "800"},
  title: {color: colors.ink, fontSize: 22, fontWeight: "800", textAlign: "center"},
  detail: {color: colors.muted, textAlign: "center"},
  badge: {color: colors.pending, backgroundColor: colors.pendingSoft, paddingHorizontal: 10, paddingVertical: 5, borderRadius: 12, fontWeight: "700"},
});
