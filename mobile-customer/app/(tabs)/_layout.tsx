import { Ionicons } from "@expo/vector-icons";
import { Tabs } from "expo-router";
import { StyleSheet, useWindowDimensions, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useShop } from "@/context/ShopContext";
import { colors } from "@/theme";

const tabs = [
  { name: "index", title: "Home", icon: "home-outline" },
  { name: "shop", title: "Shop", icon: "grid-outline" },
  { name: "reels", title: "Reels", icon: "play-circle-outline" },
  { name: "cart", title: "Cart", icon: "bag-handle-outline" },
  { name: "account", title: "Account", icon: "person-outline" },
] as const;

export default function TabsLayout() {
  const { cartCount } = useShop();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const sideInset = Math.max(insets.left, insets.right);
  const barWidth = Math.min((width - 2 * sideInset) * 0.94, 480);
  return (
    <Tabs safeAreaInsets={{ bottom: 0, left: 0, right: 0 }} screenOptions={{
      headerShown: false,
      sceneStyle: { backgroundColor: colors.canvas },
      tabBarShowLabel: false,
      tabBarHideOnKeyboard: true,
      tabBarActiveTintColor: "#d8fff0",
      tabBarInactiveTintColor: "#d7e5e0",
      tabBarIconStyle: styles.iconSlot,
      tabBarStyle: [styles.bar, {
        width: barWidth,
        marginBottom: insets.bottom + 8,
      }],
    }}>
      {tabs.map(({ name, title, icon }) => (
        <Tabs.Screen key={name} name={name} options={{
          title,
          tabBarAccessibilityLabel: name === "cart" && cartCount ? `Cart, ${cartCount} items` : title,
          tabBarBadge: name === "cart" && cartCount ? (cartCount > 99 ? "99+" : cartCount) : undefined,
          tabBarBadgeStyle: styles.badge,
          tabBarIcon: ({ color, focused }) => (
            <View style={[styles.icon, focused && styles.selected]}>
              <Ionicons name={icon} color={typeof color === "string" ? color : "#d7e5e0"} size={23} />
            </View>
          ),
        }} />
      ))}
    </Tabs>
  );
}

const styles = StyleSheet.create({
  bar: { alignSelf: "center", height: 54, marginTop: 4, paddingHorizontal: 6, borderTopWidth: 0, borderRadius: 28, backgroundColor: "#112b26", elevation: 6, boxShadow: "0 4px 14px #112b2640" },
  iconSlot: { width: 42, height: 38, marginTop: "auto", marginBottom: "auto" },
  icon: { width: 42, height: 38, borderRadius: 19, alignItems: "center", justifyContent: "center" },
  selected: { backgroundColor: "#24584d" },
  badge: { backgroundColor: colors.danger, fontSize: 10 },
});
