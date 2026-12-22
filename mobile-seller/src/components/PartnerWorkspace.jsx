import ProductEngagementScreen from "@/screens/ProductEngagementScreen";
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
import { PartnerLogo } from "@/components/PartnerBrand";
import { colors, resellerColors, sellerGradient, usePartnerTheme } from "@/theme";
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
  const history = useRef([]);
  const [hasLocalBack, setHasLocalBack] = useState(false);
  const onDetailChange = useCallback((handler, localButton = true) => {
    detailBack.current = handler;
    setHasLocalBack(Boolean(handler && localButton));
  }, []);
  const [{screen, params}, setDestination] = useState({screen:"dashboard"});
  const [calculatorLauncher, setCalculatorLauncher] = useState(null);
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

  const navigate = useCallback(destination => {
    onDetailChange(null);
    setDestination(destination);
    setMenuOpen(false);
    setMessage("");
    setError("");
  }, [onDetailChange]);

  const selectScreen = (next, options) => {
    if (next === screen) detailBack.current?.();
    if (next === "dashboard") history.current = [];
    else if (next !== screen) {
      const previous = history.current.findIndex(entry => entry.screen === next);
      if (previous >= 0) history.current.splice(previous);
      else history.current.push({ screen, params });
    }
    navigate({ screen: next, params: options });
  };

  const goBack = useCallback(() => {
    if (menuOpen) { setMenuOpen(false); return true; }
    if (detailBack.current) {
      const closeDetail = detailBack.current;
      onDetailChange(null);
      closeDetail();
      return true;
    }
    if (screen === "dashboard") return false;
    navigate(history.current.pop() || { screen: "dashboard" });
    return true;
  }, [menuOpen, screen, navigate, onDetailChange]);

  useEffect(() => {
    const subscription = BackHandler.addEventListener("hardwareBackPress", goBack);
    return () => subscription.remove();
  }, [goBack]);

  const toggleProduct = async (id, enabled) => {
    try {
      await withAction(() => api.toggleProduct(id, enabled), enabled ? "Product enabled." : "Product paused.");
    } catch {}
  };
  const content = (() => {
    const common = { role, user, onUserChange, onNavigate: selectScreen, withAction, busy, onRefresh: load, orders: data.orders, onDetailChange, scrollToTop, products: data.products, links: data.links, dashboard: data.dashboard, wallet: data.wallet, withdrawals: data.withdrawals, referrals: data.referrals, transactions: data.transactions };
    const independent = {
      address: AddressScreen, earnings: EarningsScreen, "fund-wallet": FundWalletScreen,
      links: LinksScreen, marketing: MarketingScreen,
      notifications: NotificationsScreen, offers: OffersScreen, password: PasswordScreen,
      performance: PerformanceScreen, profile: ProfileScreen, referrals: ReferralsScreen,
      reports: ReportsScreen, returns: ReturnsScreen, reviews: ReviewsScreen,
      settings: SettingsScreen, support: SupportScreen, transactions: TransactionsScreen,
      wishlist: WishlistScreen,
    };
    if (screen === "add") return <MarginScreen key={`add:${params?.productId || ""}:${params?.linkId || ""}:${Boolean(params?.share)}`}
      {...common} initialProductId={params?.productId} initialLinkId={params?.linkId} shareExisting={params?.share} />;
    if (screen === "engagement") return <ProductEngagementScreen {...common}
      key={params?.productId || role} initialProductId={params?.productId} />;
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
        setCalculatorLauncher={setCalculatorLauncher}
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
        products={data.products}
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
  const showCalculator = seller && screen === "products" && !!calculatorLauncher;
  const partnerName = seller ? user.companyName || user.name || "Seller" : user.businessName || user.fullName || user.name || "Reseller";
  const partnerId = seller ? user.sellerNumber : user.resellerId;
  const accountStatus = seller ? user.approvalStatus === "approved" ? "Verified Seller" : "Unverified Seller" : user.status || "Pending";
  const activeAccount = seller ? user.approvalStatus === "approved" : /^(active|approved)$/i.test(accountStatus);
  const avatar = user.profileImage || user.customer?.profileImage;
  return (
    <View style={[styles.page, {backgroundColor: theme.canvas}]}>
      <View style={[styles.header, styles.sellerHeader]}>
        <Pressable accessibilityRole="button" accessibilityLabel="Open menu" onPress={() => setMenuOpen(true)} style={[styles.menuButton, styles.sellerMenuButton]}>
          <Ionicons name="menu" size={23} color={colors.primary} />
        </Pressable>
        <Pressable accessibilityRole="button" accessibilityLabel={seller ? "Open seller dashboard" : "Open reseller dashboard"} onPress={() => selectScreen("dashboard")} style={styles.sellerIdentity}>
          <PartnerLogo settings={data.brand} style={styles.brandLogo} />
          <View style={styles.sellerBadge}>
            <View style={styles.sellerShield}>
              <Ionicons name="shield" size={30} color="#6929c4" />
              <Ionicons name="star" size={11} color="#fff" style={styles.sellerShieldStar} />
            </View>
            <View style={styles.sellerHeaderTitle}>
              <Text numberOfLines={1} style={styles.sellerBrandName}>{partnerName}</Text>
              {!!partnerId && <Text numberOfLines={1} style={styles.sellerBadgeId}>{partnerId}</Text>}
              <Text numberOfLines={1} style={[styles.sellerBadgeStatus, !activeAccount && styles.sellerBadgeUnverified]}>
                ● {seller ? accountStatus : accountStatus[0].toUpperCase() + accountStatus.slice(1)}
              </Text>
            </View>
            {avatar ? <Image source={{uri: publicUrl(avatar)}} style={styles.sellerBadgeAvatar} /> :
              <View style={styles.sellerBadgeAvatar}><Ionicons name="person-outline" size={15} color="#6929c4" /></View>}
          </View>
        </Pressable>
      </View>
      {!seller && screen === "dashboard" && <View style={styles.resellerHeaderActions}>
        <Pressable accessibilityRole="button" accessibilityLabel="Notifications" onPress={() => selectScreen("notifications")} style={styles.resellerIconAction}>
          <Ionicons name="notifications-outline" size={19} color={colors.ink} />
        </Pressable>
        <Pressable accessibilityRole="button" accessibilityLabel="Help and support" onPress={() => selectScreen("support")} style={styles.resellerIconAction}>
          <Ionicons name="help-circle-outline" size={21} color={colors.ink} />
        </Pressable>
        <Pressable accessibilityRole="button" onPress={() => selectScreen("add")} style={[styles.resellerTextAction, styles.resellerMarginAction]}>
          <Ionicons name="calculator-outline" size={16} color={colors.surface} />
          <Text style={styles.resellerMarginLabel}>Set Margin</Text>
        </Pressable>
        <Pressable accessibilityRole="button" onPress={onLogout} style={[styles.resellerTextAction, styles.resellerLogoutAction]}>
          <Ionicons name="log-out-outline" size={17} color={colors.danger} />
          <Text style={styles.resellerLogoutLabel}>Logout</Text>
        </Pressable>
      </View>}
      <View style={[styles.viewport, seller && screen === "reports" && styles.reportBackground]}>
        <ScrollView ref={scroll} key={screen} contentContainerStyle={[styles.body, showCalculator && styles.bodyWithCalculator]} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled" refreshControl={<RefreshControl refreshing={busy} onRefresh={load} />}>
          {screen !== "dashboard" && !hasLocalBack && !["transactions", "payouts"].includes(screen) && (
            <Pressable accessibilityRole="button" accessibilityLabel="Back" onPress={goBack}
              style={({ pressed }) => [styles.backButton, pressed && { opacity: 0.7 }]}>
              <Ionicons name="arrow-back" size={21} color={theme.primary} />
              <Text style={{ color: theme.primary, fontWeight: "800" }}>Back</Text>
            </Pressable>
          )}
          <Notice message={message} />
          <Notice message={error} error />
          {content}
          {!seller && <Text style={styles.footer}>HRS Basket · Reseller workspace</Text>}
        </ScrollView>
        {showCalculator && (
          <Pressable accessibilityRole="button" accessibilityLabel="Open profit calculator" onPress={calculatorLauncher}
            style={({ pressed }) => [styles.calculatorLauncher, pressed && styles.calculatorPressed]}>
            <Ionicons name="calculator-outline" size={23} color={colors.surface} />
            <Text style={styles.calculatorLabel}>Profit Calculator</Text>
          </Pressable>
        )}
      </View>
      <View style={styles.bottomNav}>
        {primaryNavigation.map(([id, label, icon]) => {
          const selected = id === "more"
            ? menuOpen || !primaryNavigation.some(([tab]) => tab === screen)
            : screen === id && !menuOpen;
          const title = role === "reseller" && id === "payouts" ? "Wallet" : label;
          const tint = selected ? colors.bottomBar : "#fff4e5";
          return (
            <Pressable
              key={id}
              accessibilityRole="tab"
              accessibilityState={{selected}}
              accessibilityLabel={id === "orders" && counts.orders ? `${title}, ${counts.orders} awaiting processing` : title}
              onPress={() => id === "more" ? setMenuOpen(true) : selectScreen(id)}
              style={styles.navItem}
            >
              <View style={[styles.navIcon, selected && styles.navIconSelected]}>
                <Ionicons name={icon} size={23} color={tint} />
                {id === "orders" && counts[id] > 0 && <Text style={styles.navBadge}>{counts[id] > 99 ? "99+" : counts[id]}</Text>}
              </View>
            </Pressable>
          );
        })}
      </View>
      <PartnerMenu visible={menuOpen} role={role} selected={screen} onSelect={selectScreen} onClose={() => setMenuOpen(false)} onLogout={onLogout} user={user} branding={data.brand} counts={counts} walletBalance={seller ? data.wallet.walletBalance ?? data.dashboard.walletBalance : data.wallet.balance} />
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
  sellerHeader: {backgroundColor: "#fff", paddingHorizontal: 12, paddingTop: 0, gap: 8},
  sellerIdentity: {flex: 1, minWidth: 0, flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8},
  brandLogo: {width: 104, height: 48, flexShrink: 1},
  sellerBadge: {width: 148, maxWidth: "62%", minHeight: 52, flexDirection: "row", alignItems: "center", gap: 4, padding: 5, borderWidth: 1.5, borderColor: "#6929c4", borderRadius: 9},
  sellerShield: {width: 26, alignItems: "center", justifyContent: "center"},
  sellerShieldStar: {position: "absolute"},
  sellerHeaderTitle: {flex: 1, minWidth: 0, gap: 1},
  sellerBrandName: {color: "#51249a", fontSize: 11, fontWeight: "900"},
  sellerBadgeId: {color: "#51249a", fontSize: 9, fontWeight: "800"},
  sellerBadgeStatus: {color: "#087b46", fontSize: 8, fontWeight: "800"},
  sellerBadgeUnverified: {color: "#895716"},
  sellerBadgeAvatar: {width: 25, height: 25, borderRadius: 13, backgroundColor: "#eee4ff", alignItems: "center", justifyContent: "center"},
  resellerHeaderActions: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", justifyContent: "flex-end", gap: 6, paddingHorizontal: 12, paddingVertical: 6, backgroundColor: colors.surface, borderBottomWidth: 1, borderBottomColor: colors.line },
  resellerIconAction: { width: 44, minHeight: 44, alignItems: "center", justifyContent: "center" },
  resellerTextAction: { flexDirection: "row", alignItems: "center", justifyContent: "center", minHeight: 44, paddingHorizontal: 10, gap: 5, borderRadius: 9 },
  resellerMarginAction: { backgroundColor: resellerColors.button },
  resellerMarginLabel: { color: colors.surface, fontWeight: "800", fontSize: 12 },
  resellerLogoutAction: { backgroundColor: colors.dangerSoft },
  resellerLogoutLabel: { color: colors.danger, fontWeight: "800", fontSize: 12 },
  viewport: { flex: 1, minHeight: 0 },
  backButton: { alignSelf: "flex-start", minHeight: 44, flexDirection: "row", alignItems: "center", gap: 6, paddingHorizontal: 14, borderRadius: 22, backgroundColor: "#fff", borderWidth: 1, borderColor: "#ded5f3" },
  reportBackground: { backgroundColor: "#f5efff", ...sellerGradient("#f5efff, #edf6ff") },
  bodyWithCalculator: { paddingBottom: 84 },
  calculatorLauncher: { position: "absolute", right: 16, bottom: 12, flexDirection: "row", alignItems: "center", gap: 8, minHeight: 48, paddingHorizontal: 16, paddingVertical: 8, maxWidth: "90%", borderRadius: 26, backgroundColor: "#087443", elevation: 6, boxShadow: "0 4px 14px #08744355" },
  calculatorLabel: { color: colors.surface, fontSize: 14, fontWeight: "800", flexShrink: 1 },
  calculatorPressed: { opacity: 0.82 },
  body: {width: "100%", maxWidth: 1100, alignSelf: "center", padding: 16, paddingBottom: 24, gap: 13},
  bottomNav: {flexDirection: "row", alignSelf: "center", width: "94%", maxWidth: 480, marginTop: 4, marginBottom: 8, paddingHorizontal: 6, paddingVertical: 4, borderRadius: 28, backgroundColor: colors.bottomBar, elevation: 6, boxShadow: `0 4px 14px ${colors.bottomBar}40`},
  navItem: {flex: 1, minHeight: 46, alignItems: "center", justifyContent: "center"},
  navIcon: {minWidth: 42, height: 38, borderRadius: 19, alignItems: "center", justifyContent: "center"},
  navIconSelected: {backgroundColor: "#efca70"},
  navBadge: {position: "absolute", top: -4, right: -5, minWidth: 16, textAlign: "center", paddingHorizontal: 3, paddingVertical: 2, backgroundColor: "#fff4e5", color: colors.bottomBar, borderRadius: 10, fontSize: 9, fontWeight: "700"},
  footer: { color: colors.muted, fontSize: 11, textAlign: "center", marginTop: 14 },
});
