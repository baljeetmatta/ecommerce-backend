import { Ionicons } from "@expo/vector-icons";
import { Image, Pressable, ScrollView, StyleSheet, View } from "react-native";
import { Text } from "@/components/Typography";
import { BrandBackdrop, PartnerLogo } from "@/components/PartnerBrand";
import { Notice } from "@/components/Ui";
import { accessColors, colors } from "@/theme";

const roles = [
  { id: "seller", title: "Seller", description: "Manage listings, orders and payouts.", image: require("../../assets/partner-seller.jpg") },
  { id: "reseller", title: "Reseller", description: "Share products and track your earnings.", image: require("../../assets/partner-reseller.jpg") },
];

export default function RolePicker({ onChoose, message }) {
  return (
    <ScrollView contentContainerStyle={styles.page}>
      <BrandBackdrop style={styles.hero}>
        <View style={styles.logoPlate}><PartnerLogo /></View>
        <Text accessibilityRole="header" style={styles.title}>Partner workspace</Text>
        <Text style={styles.subtitle}>Choose your account type to sign in.</Text>
      </BrandBackdrop>
      <View style={styles.roles}>
        <Notice message={message} warning />
        {roles.map(role => {
          const palette = accessColors[role.id];
          return (
            <Pressable
              key={role.id}
              accessibilityRole="button"
              accessibilityLabel={`Continue as ${role.title}`}
              accessibilityHint={role.description}
              onPress={() => onChoose(role.id)}
              style={({ pressed }) => [styles.card, { borderColor: palette.border }, pressed && { backgroundColor: palette.tint }]}
            >
              <View style={[styles.photoFrame, { backgroundColor: palette.tint }]}>
                <Image accessible={false} source={role.image} style={styles.photo} resizeMode="cover" />
              </View>
              <View style={styles.roleBody}>
                <Text style={[styles.roleTitle, { color: palette.ink }]}>{role.title}</Text>
                <Text style={styles.roleDescription}>{role.description}</Text>
                <View style={styles.cta}>
                  <Text style={[styles.ctaText, { color: palette.ink }]}>Continue as {role.title}</Text>
                  <Ionicons name="arrow-forward" size={15} color={palette.ink} />
                </View>
              </View>
            </Pressable>
          );
        })}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  page: { flexGrow: 1, width: "100%", maxWidth: 575, alignSelf: "center", justifyContent: "center", padding: 20, paddingVertical: 32, gap: 19 },
  hero: { padding: 23, paddingVertical: 28, borderRadius: 26, gap: 10 },
  logoPlate: { alignSelf: "flex-start", backgroundColor: "#fff", borderRadius: 13, paddingHorizontal: 10, marginBottom: 16 },
  title: { color: "#fff", fontSize: 33, fontWeight: "900", letterSpacing: -0.8 },
  subtitle: { color: "#f3e8ff", fontSize: 15, lineHeight: 22 },
  roles: { gap: 12 },
  card: { minHeight: 125, flexDirection: "row", alignItems: "center", padding: 9, gap: 13, borderRadius: 19, backgroundColor: "#fff", borderWidth: 1, boxShadow: "0 4px 12px #32115a12" },
  photoFrame: { width: "35%", maxWidth: 155, aspectRatio: 1, flexShrink: 0, borderRadius: 13, overflow: "hidden" },
  photo: { width: "100%", height: "100%" },
  cta: { flexDirection: "row", alignItems: "center", flexWrap: "wrap", gap: 5, marginTop: 5 },
  ctaText: { fontSize: 12, fontWeight: "800" },
  roleBody: { flex: 1, gap: 4, paddingRight: 6 },
  roleTitle: { fontSize: 18, fontWeight: "900" },
  roleDescription: { fontSize: 13, color: colors.muted, lineHeight: 18 },
});
