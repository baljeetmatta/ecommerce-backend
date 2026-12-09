import "react-native-gesture-handler";
import { useFonts } from "expo-font";
import { Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { SafeAreaProvider, SafeAreaView } from "react-native-safe-area-context";

import { TypographyReady } from "@/components/Typography";
import { PartnerBrandProvider } from "@/components/PartnerBrand";
import { colors } from "@/theme";

const partnerFonts = {
  "Inter-400": require("../assets/fonts/Inter-400.ttf"),
  "Inter-500": require("../assets/fonts/Inter-500.ttf"),
  "Inter-600": require("../assets/fonts/Inter-600.ttf"),
  "Inter-700": require("../assets/fonts/Inter-700.ttf"),
  "Inter-800": require("../assets/fonts/Inter-800.ttf"),
  "Inter-900": require("../assets/fonts/Inter-900.ttf"),
};

export default function RootLayout() {
  const [fontsLoaded, fontError] = useFonts(partnerFonts);
  if (!fontsLoaded && !fontError) return null;

  return (
    <SafeAreaProvider>
      <StatusBar style="dark" />
      <TypographyReady.Provider value={fontsLoaded}>
        <SafeAreaView style={{ flex: 1, backgroundColor: colors.canvas }}>
          <PartnerBrandProvider>
            <Stack screenOptions={{ headerShown: false, animation: "fade" }} />
          </PartnerBrandProvider>
        </SafeAreaView>
      </TypographyReady.Provider>
    </SafeAreaProvider>
  );
}
