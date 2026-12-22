import { StyleSheet, View } from "react-native";
import { Text } from "@/components/Typography";
import { BrandBackdrop, PartnerLogo } from "@/components/PartnerBrand";
import { accessColors, colors } from "@/theme";

export default function PartnerAuthCard({ role, title, subtitle, artwork, children }) {
  const palette = accessColors[role];

  return (
    <View style={[styles.shell, { borderColor: palette.border }]}>
      <BrandBackdrop palette={palette} style={styles.hero}>
        <View style={styles.brandRow}>
          <View style={styles.logoPlate}><PartnerLogo /></View>
          {artwork}
        </View>
        <Text accessibilityRole="header" style={styles.title}>{title}</Text>
        <Text style={styles.subtitle}>{subtitle}</Text>
      </BrandBackdrop>
      <View style={styles.panel}>{children}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  shell: { borderRadius: 23, borderWidth: 1, overflow: "hidden", backgroundColor: colors.surface },
  hero: { padding: 21, gap: 8 },
  brandRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 10 },
  logoPlate: { alignSelf: "flex-start", backgroundColor: "#fff", borderRadius: 12, paddingHorizontal: 9 },
  title: { color: "#fff", fontWeight: "900", fontSize: 30, letterSpacing: -0.5 },
  subtitle: { color: "#fff", fontSize: 14, lineHeight: 21 },
  panel: { padding: 18, gap: 13 },
});
