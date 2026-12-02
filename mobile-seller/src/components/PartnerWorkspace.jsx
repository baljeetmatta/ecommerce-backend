import AddressScreen from "@/screens/AddressScreen";
import EarningsScreen from "@/screens/EarningsScreen";
import FundWalletScreen from "@/screens/FundWalletScreen";
import LinksScreen from "@/screens/LinksScreen";
import MarginScreen from "@/screens/MarginScreen";
import MarketingScreen from "@/screens/MarketingScreen";
import NotificationsScreen from "@/screens/NotificationsScreen";
import OffersScreen from "@/screens/OffersScreen";
import PasswordScreen from "@/screens/PasswordScreen";
import PayoutsScreen from "@/screens/PayoutsScreen";
import PerformanceScreen from "@/screens/PerformanceScreen";
import ProfileScreen from "@/screens/ProfileScreen";
import ReferralsScreen from "@/screens/ReferralsScreen";
import ReportsScreen from "@/screens/ReportsScreen";
import ReturnsScreen from "@/screens/ReturnsScreen";
import ReviewsScreen from "@/screens/ReviewsScreen";
import SettingsScreen from "@/screens/SettingsScreen";
import SupportScreen from "@/screens/SupportScreen";
import TransactionsScreen from "@/screens/TransactionsScreen";
import WishlistScreen from "@/screens/WishlistScreen";
import { Ionicons } from "@expo/vector-icons";
import { useCallback, useEffect, useRef, useState } from "react";
import { Alert, AppState, Image, BackHandler, Pressable, RefreshControl, ScrollView, StyleSheet, View } from "react-native";
import { Text } from "@/components/Typography";
import BankScreen from "@/screens/BankScreen";
import KycScreen from "@/screens/KycScreen";
import DashboardScreen from "@/components/DashboardScreen";
import OrdersScreen from "@/components/OrdersScreen";
import PartnerMenu, { menuItems } from "@/components/PartnerMenu";
import ProductsScreen from "@/components/ProductsScreen";
import WalletScreen from "@/components/WalletScreen";
import { api, publicUrl, rowsFrom, setApiToken } from "@/lib/api";
import { colors, usePartnerTheme } from "@/theme";
import { Notice } from "@/components/Ui";

const emptyData = { dashboard: {}, products: [], orders: [], wallet: {}, transactions: [], withdrawals: [], referrals: {}, links: [], options: {} };
const primaryNavigation = [
  ["dashboard", "Home", "home-outline"],
  ["orders", "Orders", "receipt-outline"],
  ["products", "Products", "cube-outline"],
  ["payouts", "Payouts", "wallet-outline"],
  ["more", "More", "menu-outline"],
];
const titles = Object.fromEntries(Object.entries(menuItems).map(([role, items]) => [
  role, { ...Object.fromEntries(items.map(([id, title]) => [id, title])), "fund-wallet": "Add money", address: "Address change", transactions: "Transactions", notifications: "Notifications" },
]));

export default function PartnerWorkspace({ role, token, user, onLogout, onUserChange }) {
  const theme = usePartnerTheme();
  const detailBack = useRef(null);
  const scroll = useRef(null);
  const scrollToTop = () => scroll.current?.scrollTo({ y: 0, animated: false });
  const onDetailChange = handler => { detailBack.current = handler; };
  const [{screen, params}, setDestination] = useState({screen:"dashboard"});
  const [menuOpen, setMenuOpen] = useState(false);
  const [data, setData] = useState(emptyData);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    setError("");
    setBusy(true);
    const requests = role === "seller"
      ? [
          ["dashboard", api.dashboard(role)], ["products", api.products(role)], ["orders", api.orders(role)],
          ["wallet", api.wallet(role)], ["transactions", api.transactions(role)], ["withdrawals", api.withdrawals(role)],
          ["referrals", api.referrals()], ["options", api.catalogOptions()], ["account", api.me(role)],
        ]
      : [
          ["dashboard", api.dashboard(role)], ["products", api.products(role)], ["orders", api.orders(role)],
          ["wallet", api.wallet(role)], ["transactions", api.transactions(role)], ["withdrawals", api.withdrawals(role)],
          ["links", api.resellerLinks()], ["account", api.me(role)],
        ];
    requests.push(["activity", api.orderActivity(role)], ["announcements", api.storefront()]);
    const results = await Promise.allSettled(requests.map(([, request]) => request));
    if (results.some(result => result.status === "rejected" && result.reason?.status === 401)) {
      setLoading(false);
      setBusy(false);
      await onLogout();
      return;
    }
    const next = {};
    const failed = [];
    results.forEach((result, index) => {
      const key = requests[index][0];
      if (result.status === "fulfilled") {
        if (key === "account") {
          const account = role === "seller" ? result.value.seller : result.value;
          if (account) onUserChange(account);
        } else if (key === "announcements") {
          next.announcements = result.value?.settings?.announcements || [];
          next.brand = result.value?.settings;
        } else if (["products", "orders", "withdrawals", "links"].includes(key)) {
          next[key] = rowsFrom(result.value);
        } else {
          next[key] = result.value || (key === "options" ? {} : []);
        }
      } else {
        failed.push(`${titles[role][key] || key}: ${result.reason?.message || "Unable to load"}`);
      }
    });
    setData(previous => ({ ...previous, ...next }));
    if (failed.length) setError(failed.join("\n"));
    setLoading(false);
    setBusy(false);
  }, [role, onUserChange, onLogout]);

  useEffect(() => {
    setApiToken(token);
    load();
  }, [token, load]);

  const trackOrderActivity = role === "seller" || screen === "dashboard";
  useEffect(() => {
    if (!trackOrderActivity) return;
    let active = true;
    let pending = false;
    const refreshActivity = async () => {
      if (pending || AppState.currentState === "background" || AppState.currentState === "inactive") return;
      pending = true;
      try {
        const activity = await api.orderActivity(role);
        if (active) setData(previous => ({...previous, activity}));
      } catch { /* Keep the last count until the next refresh. */ }
      finally { pending = false; }
    };
    const timer = setInterval(refreshActivity, 20000);
    const subscription = AppState.addEventListener("change", state => {
      if (state === "active") refreshActivity();
    });
    return () => { active = false; clearInterval(timer); subscription.remove(); };
  }, [role, trackOrderActivity]);

  const withAction = useCallback(async (action, successMessage) => {
    setBusy(true);
    setMessage("");
    setError("");
    try {
      const result = await action();
      if (successMessage) setMessage(successMessage);
      await load();
      return result;
    } catch (actionError) {
      if (actionError.status === 401) {
        Alert.alert("Session expired", "Please sign in again.");
        await onLogout();
      } else setError(actionError.message || "Action could not be completed.");
      throw actionError;
    } finally {
      setBusy(false);
    }
  }, [load, onLogout]);

  const selectScreen = (next, options) => {
    if (next === screen) detailBack.current?.();
    detailBack.current = null;
    setDestination({screen:next, params:options});
    setMenuOpen(false);
    setMessage("");
    setError("");
  };
  useEffect(() => {
    const subscription = BackHandler.addEventListener("hardwareBackPress", () => {
      if (menuOpen) { setMenuOpen(false); return true; }
      if (detailBack.current) {
        detailBack.current();
        detailBack.current = null;
        return true;
      }
      if (screen !== "dashboard") { selectScreen("dashboard"); return true; }
      return false;
    });
    return () => subscription.remove();
  }, [menuOpen, screen]);

  const toggleProduct = async (id, enabled) => {
    try {
      await withAction(() => api.toggleProduct(id, enabled), enabled ? "Product enabled." : "Product paused.");
    } catch {}
  };
  const content = (() => {
    const common = { role, user, onUserChange, onNavigate: selectScreen, withAction, busy, onRefresh: load, orders: data.orders, onDetailChange, scrollToTop, products: data.products, links: data.links, dashboard: data.dashboard, wallet: data.wallet, withdrawals: data.withdrawals, referrals: data.referrals, transactions: data.transactions };
    const independent = {
      address: AddressScreen, earnings: EarningsScreen, "fund-wallet": FundWalletScreen,
      links: LinksScreen, add: MarginScreen, marketing: MarketingScreen,
      notifications: NotificationsScreen, offers: OffersScreen, password: PasswordScreen,
      performance: PerformanceScreen, profile: ProfileScreen, referrals: ReferralsScreen,
      reports: ReportsScreen, returns: ReturnsScreen, reviews: ReviewsScreen,
      settings: SettingsScreen, support: SupportScreen, transactions: TransactionsScreen,
      wishlist: WishlistScreen,
    };
    const Screen = independent[screen];
    if (Screen) return <Screen key={`${screen}:${params?.productId || ""}`} {...common} initialProductId={params?.productId} />;
    if (screen === "dashboard") return <DashboardScreen {...common} announcements={data.announcements} activity={data.activity} />;
    if (screen === "products") {
      return <ProductsScreen
        role={role}
        initialMode={params?.create ? "create" : "list"}
        initialFilter={params?.filter}
        products={data.products}
        options={data.options}
        links={data.links}
        onToggle={toggleProduct}
        onDetailChange={onDetailChange}
        scrollToTop={scrollToTop}
        busy={busy}
        onRefresh={load}
        user={user}
        withAction={withAction}
        onNavigate={selectScreen}
      />;
    }
    if (screen === "orders") return <OrdersScreen {...common} initialStatus={params?.status} initialTab={params?.tab} initialOrderId={params?.orderId} />;
    if (["wallet", "earnings", "payouts"].includes(screen)) {
      const Wallet = screen === "payouts" ? PayoutsScreen : WalletScreen;
      return <Wallet
        onNavigate={selectScreen}
        role={role}
        user={user}
        wallet={data.wallet}
        withdrawals={data.withdrawals}
        transactions={data.transactions?.transactions || data.transactions?.items || data.transactions}
        busy={busy}
        onRefresh={load}
        onSellerOtp={(payload) => withAction(() => api.sellerWithdrawalOtp(payload))}
        onSellerWithdraw={(amount, challengeId) => withAction(() => api.sellerWithdrawal(amount, challengeId), "Withdrawal submitted.")}
        onResellerWithdraw={(amount) => withAction(() => api.resellerWithdrawal(amount), "Withdrawal submitted.")}
      />;
    }
    if (screen === "kyc") return <KycScreen role={role} user={user} busy={busy} onUserChange={onUserChange} withAction={withAction} />;
    if (screen === "bank") return <BankScreen role={role} user={user} busy={busy} onUserChange={onUserChange} withAction={withAction} />;
    return <Notice warning message="Choose a screen from the menu." />;
  })();

  const seller = role === "seller";
  const counts = seller ? {
    orders: data.activity?.pendingCount || 0,
    returns: data.dashboard.orderStatus?.Returned || 0,
    payouts: data.dashboard.pendingWithdrawalCount || data.dashboard.payoutsCount || 0,
    referrals: data.referrals.referralCount || 0,
  } : {};

  if (loading) {
    return <View style={styles.loading}><Ionicons name="basket" size={35} color={theme.primary} /><Text style={styles.loadingText}>Loading your partner workspace…</Text></View>;
  }
  return (
    <View style={[styles.page, {backgroundColor: theme.canvas}]}>
      <View style={[styles.header, {backgroundColor: theme.header}]}>
        <Pressable accessibilityRole="button" accessibilityLabel="Open menu" onPress={() => setMenuOpen(true)} style={[styles.menuButton, seller ? styles.sellerMenuButton : styles.headerIconInverse]}><Ionicons name="menu" size={23} color={seller ? theme.primary : theme.headerText} /></Pressable>
        {seller ? <Pressable accessibilityRole="button" accessibilityLabel="Open seller dashboard" onPress={() => selectScreen("dashboard")} style={styles.sellerIdentity}>
          {data.brand?.logoUrl ? <Image source={{uri: publicUrl(data.brand.logoUrl)}} style={styles.brandLogo} resizeMode="contain" /> :
            <View style={styles.brandFallback}><Ionicons name="basket-outline" size={24} color={theme.primary} /></View>}
          <View style={styles.headerTitle}>
            <Text numberOfLines={1} style={styles.headerTitleText}>{user.companyName || user.name || "Seller"}</Text>
            {!!user.sellerNumber && <Text numberOfLines={1} style={styles.headerSubtitle}>Seller ID: {user.sellerNumber}</Text>}
          </View>
        </Pressable> : <>
        <View style={styles.headerTitle}><Text style={[styles.headerTitleText, {color: theme.headerText}]} numberOfLines={1}>{titles[role][screen] || screen}</Text><Text style={[styles.headerSubtitle, role === "reseller" && {color: theme.onPrimaryMuted}]}>{role === "seller" ? user.sellerNumber : user.resellerId}</Text></View>
        <Pressable accessibilityRole="button" accessibilityLabel="Refresh workspace" onPress={load} style={[styles.refresh, role === "reseller" && styles.headerIconInverse]}><Ionicons name="refresh-outline" size={20} color={role === "reseller" ? theme.headerText : theme.primary} /></Pressable>
        </>}
      </View>
      <ScrollView ref={scroll} key={screen} contentContainerStyle={styles.body} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled" refreshControl={<RefreshControl refreshing={busy} onRefresh={load} />}>
        <Notice message={message} />
        <Notice message={error} error />
        {content}
        {!seller && <Text style={styles.footer}>HRS Basket · Reseller workspace</Text>}
      </ScrollView>
      <View style={styles.bottomNav}>
        {primaryNavigation.map(([id, label, icon]) => {
          const selected = id === "more"
            ? menuOpen || !primaryNavigation.some(([tab]) => tab === screen)
            : screen === id && !menuOpen;
          const title = role === "reseller" && id === "payouts" ? "Wallet" : label;
          const tint = seller ? (selected ? "#087d70" : "#737b80") : selected ? theme.primary : colors.navInk;
          return (
            <Pressable
              key={id}
              accessibilityRole="tab"
              accessibilityState={{selected}}
              accessibilityLabel={id === "orders" && counts.orders ? `${title}, ${counts.orders} awaiting processing` : title}
              onPress={() => id === "more" ? setMenuOpen(true) : selectScreen(id)}
              style={styles.navItem}
            >
              <View style={[styles.navIcon, selected && {backgroundColor: seller ? "#e9f7f3" : theme.navSelected}]}>
                <Ionicons name={icon} size={20} color={seller ? tint : selected ? colors.surface : colors.navIcon} />
                {id === "orders" && counts[id] > 0 && <Text style={styles.navBadge}>{counts[id] > 99 ? "99+" : counts[id]}</Text>}
              </View>
              <Text style={[styles.navLabel, {color: tint}]}>{title}</Text>
            </Pressable>
          );
        })}
      </View>
      <PartnerMenu visible={menuOpen} role={role} selected={screen} onSelect={selectScreen} onClose={() => setMenuOpen(false)} onLogout={onLogout} user={user} counts={counts} walletBalance={data.wallet.walletBalance ?? data.dashboard.walletBalance} />
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: colors.canvas },
  loading: { flex: 1, alignItems: "center", justifyContent: "center", gap: 12, backgroundColor: colors.canvas },
  loadingText: { color: colors.muted, fontWeight: "700" },
  header: { minHeight: 73, paddingTop: 8, paddingHorizontal: 18, backgroundColor: "white", borderBottomWidth: 1, borderBottomColor: colors.line, flexDirection: "row", alignItems: "center", gap: 12 },
  menuButton: { width: 42, height: 42, alignItems: "center", justifyContent: "center", borderRadius: 13, backgroundColor: colors.canvas },
  sellerMenuButton: {backgroundColor: colors.surface, borderColor: colors.fieldBorder, borderWidth: 1, borderRadius: 9},
  sellerIdentity: {flex: 1, flexDirection: "row", alignItems: "center", gap: 10},
  brandLogo: {width: 46, height: 46},
  brandFallback: {width: 46, height: 46, borderRadius: 12, backgroundColor: colors.primarySoft, alignItems: "center", justifyContent: "center"},
  headerTitle: { flex: 1, gap: 3 },
  headerTitleText: { color: colors.ink, fontSize: 17, fontWeight: "900", textTransform: "capitalize" },
  headerSubtitle: { color: colors.muted, fontSize: 10, fontWeight: "800" },
  refresh: { width: 40, height: 40, borderRadius: 13, backgroundColor: colors.primarySoft, alignItems: "center", justifyContent: "center" },
  headerIconInverse: {backgroundColor: "rgba(255,255,255,0.15)"},
  body: {width: "100%", maxWidth: 1100, alignSelf: "center", padding: 16, paddingBottom: 24, gap: 13},
  bottomNav: {flexDirection: "row", paddingHorizontal: 6, paddingVertical: 4, backgroundColor: colors.surface, borderTopWidth: 1, borderColor: colors.line},
  navItem: {flex: 1, minHeight: 52, alignItems: "center", justifyContent: "center", gap: 3},
  navIcon: {width: 40, height: 27, borderRadius: 10, alignItems: "center", justifyContent: "center"},
  navBadge: {position: "absolute", top: -4, right: -5, minWidth: 16, textAlign: "center", paddingHorizontal: 3, paddingVertical: 2, backgroundColor: "#087d70", color: "#fff", borderRadius: 10, fontSize: 9, fontWeight: "700"},
  navLabel: {fontSize: 11, fontWeight: "600"},
  footer: { color: colors.muted, fontSize: 11, textAlign: "center", marginTop: 14 },
});
