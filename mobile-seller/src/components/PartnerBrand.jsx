import { Image, StyleSheet, View } from "react-native";
import { accessColors, sellerGradient } from "@/theme";

export function PartnerLogo({ style }) {
  return (
    <Image
      accessibilityLabel="HRS Basket"
      accessible
      source={require("../../assets/hrs-basket-logo.png")}
      resizeMode="contain"
      style={[styles.logo, style]}
    />
  );
}

export function BrandBackdrop({ palette = accessColors.seller, style, children }) {
  return (
    <View style={[styles.backdrop, { backgroundColor: palette.deep }, sellerGradient(palette.gradient), style]}>
      <View pointerEvents="none" style={styles.ring} />
      <View pointerEvents="none" style={styles.innerRing} />
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  logo: { width: 132, height: 51 },
  backdrop: { overflow: "hidden" },
  ring: { position: "absolute", width: 320, height: 320, borderRadius: 160, right: -145, top: -110, borderWidth: 1, borderColor: "#ffffff55", backgroundColor: "#ffffff12" },
  innerRing: { position: "absolute", width: 236, height: 236, borderRadius: 118, right: -103, top: -67, borderWidth: 1, borderColor: "#ffffff59" },
});
