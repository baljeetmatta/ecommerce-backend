import { createContext, useContext, useEffect, useState } from "react";
import { Image, StyleSheet, View } from "react-native";
import { API_URL, api, publicUrl } from "@/lib/api";
import { accessColors, sellerGradient } from "@/theme";

const PartnerBrand = createContext(null);
const bundledLogo = require("../../assets/hrs-basket-logo.png");

export function PartnerBrandProvider({ children }) {
  const [settings, setSettings] = useState(null);

  useEffect(() => {
    let active = true;
    api.storefront().then((storefront) => {
      if (active) setSettings(storefront?.settings);
    }).catch(() => {});
    return () => { active = false; };
  }, []);

  return <PartnerBrand.Provider value={settings}>{children}</PartnerBrand.Provider>;
}

export function PartnerLogo({ style, settings }) {
  const storefrontSettings = useContext(PartnerBrand);
  const brand = settings ?? storefrontSettings;
  const path = brand?.logoUrl?.trim();
  const uri = path && (/^\/(uploads|api)\//.test(path)
    ? `${new URL(API_URL).origin}${path}`
    : publicUrl(path));
  const [failedUrl, setFailedUrl] = useState(null);

  return (
    <Image
      accessibilityLabel={brand?.shopName || "HRS Basket"}
      accessible
      source={uri && uri !== failedUrl ? { uri } : bundledLogo}
      onError={() => setFailedUrl(uri)}
      resizeMode="contain"
      style={[styles.logo, style]}
    />
  );
}

export function BrandBackdrop({ palette = accessColors.seller, style, children }) {
  return (
    <View style={[styles.backdrop, { backgroundColor: palette.deep }, palette.gradient && sellerGradient(palette.gradient), style]}>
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
