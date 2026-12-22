import { Ionicons } from "@expo/vector-icons";
import * as Clipboard from "expo-clipboard";
import { useState } from "react";
import { Image, Linking, Platform, Pressable, Share, StyleSheet, View } from "react-native";
import { Text } from "@/components/Typography";
import { BrandBackdrop } from "@/components/PartnerBrand";
import { Notice } from "@/components/Ui";
import { publicUrl } from "@/lib/api";
import { accessColors, colors, portalPanel, resellerPalette, usePartnerTheme } from "@/theme";

export function LinkHero({ role, palette = accessColors[role], title, description, icon = "link-outline", children }) {
  return (
    <BrandBackdrop palette={palette} style={styles.hero}>
      <View style={styles.heroIcon}><Ionicons name={icon} size={27} color="#fff" /></View>
      <Text accessibilityRole="header" style={styles.heroTitle}>{title}</Text>
      <Text style={styles.heroDescription}>{description}</Text>
      {children}
    </BrandBackdrop>
  );
}

export default function ShareLinkCard({ title, description, url, message, icon = "link-outline", image, stats = [], whatsapp = false, selling = false, headingTone }) {
  const theme = usePartnerTheme();
  const accent = selling
    ? { soft: resellerPalette.violet.backgroundColor, ink: resellerPalette.violet.color, icon: resellerPalette.violet.color, copy: resellerPalette.blue.color, share: resellerPalette.rose.color }
    : { soft: theme.primarySoft, ink: theme.primaryDark, icon: theme.primary, copy: theme.primaryDark, share: theme.button };
  const [feedback, setFeedback] = useState(null);
  const result = feedback?.url === url ? feedback : null;
  const copied = result?.copied === true;

  const copy = async () => {
    if (!await Clipboard.setStringAsync(url)) throw new Error("Copy failed");
    setFeedback({ url, copied: true });
  };

  const act = async (action, error) => {
    setFeedback(null);
    try { await action(); }
    catch (failure) {
      if (failure?.name !== "AbortError") setFeedback({ url, error });
    }
  };

  const text = message || `${title}\n${url}`;
  const share = () => {
    if (Platform.OS !== "web") return Share.share({ message: text });
    if (typeof globalThis.navigator?.share === "function") return globalThis.navigator.share({ text });
    return copy();
  };

  return (
    <View style={[styles.card, { borderColor: accent.soft }]}>
      <View style={styles.heading}>
        <View style={[styles.icon, { backgroundColor: headingTone?.backgroundColor || accent.soft }]}>
          {image ? <Image source={{ uri: publicUrl(image) }} style={styles.image} /> : <Ionicons name={icon} size={22} color={headingTone?.color || accent.icon} />}
        </View>
        <View style={styles.body}>
          <Text style={[styles.title, selling && styles.sellingTitle, headingTone && { color: headingTone.color }]}>{title}</Text>
          {!!description && <Text style={[styles.description, headingTone && { color: headingTone.color }]}>{description}</Text>}
        </View>
      </View>
      {!!stats.length && (
        <View style={styles.stats}>
          {stats.map(([label, value, tone]) => (
            <View key={label} style={[styles.stat, tone && statColors[tone].background]}>
              <Text style={[styles.description, tone && statColors[tone].ink]}>{label}</Text>
              <Text style={[styles.statValue, { color: accent.ink }, tone && statColors[tone].ink]}>{value}</Text>
            </View>
          ))}
        </View>
      )}
      <View style={[styles.urlBox, { backgroundColor: accent.soft }]}>
        <Ionicons name="link-outline" size={18} color={accent.ink} />
        <Text selectable style={[styles.url, { color: accent.ink }]}>{url}</Text>
      </View>
      <View style={styles.actions}>
        <Pressable accessibilityRole="button" accessibilityLabel={copied ? "Link copied" : "Copy link"} style={({ pressed }) => [styles.action, { borderColor: accent.soft }, selling && styles.sellingCopy, pressed && styles.pressed]} onPress={() => act(copy, "Could not copy the link. You can select and copy the URL above.")}>
          <Ionicons name={copied ? "checkmark" : "copy-outline"} color={accent.copy} size={17} />
          <Text style={[styles.actionText, { color: accent.copy }]}>{copied ? "Copied" : "Copy link"}</Text>
        </Pressable>
        <Pressable accessibilityRole="button" style={({ pressed }) => [styles.action, { backgroundColor: accent.share, borderColor: accent.share }, pressed && styles.pressed]} onPress={() => act(share, "Could not share the link. Try copying it instead.")}>
          <Ionicons name="share-social-outline" color="#fff" size={18} />
          <Text style={[styles.actionText, { color: "#fff" }]}>Share link</Text>
        </Pressable>
        {whatsapp && (
          <Pressable accessibilityRole="button" style={({ pressed }) => [styles.action, styles.whatsapp, pressed && styles.pressed]} onPress={() => act(() => Linking.openURL(`https://wa.me/?text=${encodeURIComponent(text)}`), "Could not open WhatsApp.")}>
            <Ionicons name="logo-whatsapp" size={18} color={colors.success} />
            <Text style={[styles.actionText, { color: colors.success }]}>WhatsApp</Text>
          </Pressable>
        )}
      </View>
      {copied && <Text accessibilityLiveRegion="polite" style={styles.feedback}>Link copied to clipboard.</Text>}
      <Notice message={result?.error} error />
    </View>
  );
}

const statColors = {
  gold: { background: { backgroundColor: resellerPalette.gold.backgroundColor }, ink: { color: resellerPalette.gold.color } },
  blue: { background: { backgroundColor: resellerPalette.blue.backgroundColor }, ink: { color: resellerPalette.blue.color } },
};

const styles = StyleSheet.create({
  hero: { borderRadius: 23, padding: 20, gap: 11 },
  heroIcon: { width: 47, height: 47, borderRadius: 15, alignItems: "center", justifyContent: "center", backgroundColor: "#ffffff26" },
  heroTitle: { color: "#fff", fontSize: 29, fontWeight: "900", letterSpacing: -0.55 },
  heroDescription: { color: "#fff", fontSize: 14, lineHeight: 21 },
  card: { ...portalPanel, padding: 15, gap: 13 },
  heading: { flexDirection: "row", alignItems: "center", gap: 11 },
  icon: { width: 48, height: 48, borderRadius: 13, overflow: "hidden", alignItems: "center", justifyContent: "center" },
  image: { width: "100%", height: "100%", resizeMode: "contain" },
  body: { flex: 1, gap: 3 },
  title: { color: colors.ink, fontSize: 17, fontWeight: "900" },
  sellingTitle: { color: resellerPalette.violet.color },
  description: { color: colors.muted, fontSize: 13, lineHeight: 18 },
  stats: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  stat: { flexGrow: 1, padding: 9, borderRadius: 9, backgroundColor: colors.canvas, gap: 3 },
  statValue: { fontWeight: "900", fontSize: 15 },
  urlBox: { flexDirection: "row", alignItems: "center", gap: 8, borderRadius: 10, padding: 10 },
  url: { flex: 1, fontSize: 13 },
  actions: { flexDirection: "row", flexWrap: "wrap", gap: 7 },
  action: { flexGrow: 1, minHeight: 44, flexDirection: "row", alignItems: "center", justifyContent: "center", borderWidth: 1, borderRadius: 9, paddingHorizontal: 9, gap: 5 },
  actionText: { fontWeight: "800", fontSize: 13 },
  sellingCopy: { backgroundColor: resellerPalette.blue.backgroundColor, borderColor: resellerPalette.blue.border },
  whatsapp: { backgroundColor: colors.successSoft, borderColor: colors.successSoft },
  pressed: { opacity: 0.7 },
  feedback: { color: colors.success, fontSize: 12, fontWeight: "700" },
});
