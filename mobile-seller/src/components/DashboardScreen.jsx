import { useEffect, useState } from "react";
import { Ionicons } from "@expo/vector-icons";
import { Image, Linking, Platform, Pressable, ScrollView, StyleSheet, useWindowDimensions, View } from "react-native";
import { Text } from "@/components/Typography";
import { SellerOrderChart, SellerSalesChart } from "@/components/SellerDashboardCharts";
import { SellerReferralCard } from "@/screens/ReferralsScreen";
import Announcements from "@/components/Announcements";
import { Button, DataRow, Notice, SelectChips } from "@/components/Ui";
import { orderStatusAppearance } from "@/lib/orderAppearance";
import { api, formatMoney, productThumbnail, publicUrl } from "@/lib/api";
import { isReturn, orderPaymentMode } from "@/lib/business.mjs";
import { countsAsSale, resellerSalesSeries, resellerSetup, resellerTopProducts, sellerSetup, sum } from "@/lib/dashboard.mjs";
import { colors, dashboardTones, portalPanel, resellerPalette, taskTones, usePartnerTheme } from "@/theme";

const dateLabel = (value, year = false) => {
  const date = new Date(typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value) ? `${value}T00:00:00` : value);
  return value && !Number.isNaN(date.getTime())
    ? date.toLocaleDateString("en-IN", {day:"numeric", month:"short", ...(year && {year:"numeric"})})
    : "";
};
const sellerStatuses = ["Completed", "Delivered", "Shipped", "Ready to Ship", "Processing", "Pending", "Cancelled", "Returned"];
const sellerActions = [
  ["Add Product", "add-circle-outline", "products", {create:true}], ["View Orders", "receipt-outline", "orders"],
  ["Manage Returns", "return-up-back-outline", "returns"], ["Withdraw", "cash-outline", "wallet"],
  ["Payouts", "wallet-outline", "payouts"], ["Reports", "bar-chart-outline", "reports"],
  ["Marketing", "megaphone-outline", "marketing"], ["Support", "headset-outline", "support"],
  ["Product Engagement", "stats-chart-outline", "engagement"],
];
const resellerActions = [
  ["Set Margin", "pricetag-outline", "add"], ["Share Product", "share-social-outline", "links"],
  ["Add to Wishlist", "heart-outline", "wishlist"], ["My Orders", "receipt-outline", "orders"],
  ["Withdraw Money", "wallet-outline", "payouts"], ["Referral & Rewards", "gift-outline", "referrals"], ["Offers", "notifications-outline", "offers"],
];

const sellerMetricTones = ["blue", "emerald", "violet", "teal", "amber", "rose"];
const resellerMetricTones = ["blue", "rose", "amber", "violet", "blue", "violet", "rose", "amber"];
const resellerSalesPeriods = { 7: taskTones.blue, 30: taskTones.violet, 90: taskTones.rose };
const quickTones = ["violet", "blue", "rose", "emerald", "teal", "amber"];

const rowTone = name => ({color:dashboardTones[name].ink, backgroundColor:dashboardTones[name].tint});

const verifiedTone = {color:"#15944e", backgroundColor:"#e4f8ea"};
const pendingTone = {color:"#a7750b", backgroundColor:"#fff2d5"};
const gradient = value => Platform.select({web:{backgroundImage:value}, default:{experimental_backgroundImage:value}});

function AccountSummary({ account, seller, onNavigate }) {
  const name = seller ? account.name || account.companyName : account.fullName || account.name;
  const business = seller ? account.companyName : account.businessName;
  const gstin = seller ? account.gstNumber : account.gstin;
  const gst = seller ? account.isGstRegistered || gstin : account.gstStatus === "gst" || gstin;
  const joined = dateLabel(account.registeredAt || account.createdAt, true);
  const avatar = account.profileImage || account.customer?.profileImage;
  const status = seller ? account.approvalStatus === "approved" ? "Verified" : "Unverified" : account.status || "Pending";
  const verified = seller ? account.approvalStatus === "approved" : /^(active|approved|verified)$/i.test(status);
  return <View style={[styles.panel, styles.account, styles.accountBackground]}>
    {!seller && <>
      <View pointerEvents="none" style={styles.accountGlow} />
      <View pointerEvents="none" style={styles.accountRing} />
    </>}
    <View style={styles.accountCopy}>
      {!seller && <Text style={styles.accountRole}>Reseller dashboard</Text>}
      <View style={styles.wrap}>
        <Text accessibilityRole="header" style={[styles.name, seller && styles.sellerAccountName]}>{name || (seller ? "Seller" : "Reseller")}</Text>
        <Text style={[styles.badge, seller && styles.sellerAccountBadge, verified ? {backgroundColor:"#169c4b", color:"#fff"} : {backgroundColor:"#614b23", color:"#ffe1a1"}]}>{status}</Text>
        {!!gst && <Text style={styles.gst}>GST</Text>}
      </View>
      {!!business && business !== name && <Text style={[styles.accountBusiness, styles.accountBusinessMuted]}>{business}</Text>}
      {!!account.email && <Text selectable style={[styles.accountContact, styles.accountContactMuted]}>{account.email}</Text>}
      {!!account.mobile && <Text selectable style={[styles.accountContact, styles.accountContactMuted]}>{account.mobile}</Text>}
      <Text style={[styles.accountMeta, styles.accountMetaMuted]}>{seller ? "Seller ID" : "Reseller ID"}: {account.sellerNumber || account.resellerId || "—"}</Text>
      {!seller && !!account.city && <Text style={[styles.accountMeta, styles.accountMetaMuted]}>{account.city}</Text>}
      {!!gstin && <Text style={[styles.accountMeta, styles.accountMetaMuted]}>GSTIN: {gstin}</Text>}
      {!!joined && <Text style={[styles.accountMeta, styles.accountMetaMuted]}>Joined: {joined}</Text>}
    </View>
    <View style={styles.accountActions}>
      <View style={[styles.avatar, styles.accountAvatarAccent]}>
        {avatar ? <Image source={{uri:publicUrl(avatar)}} style={styles.avatarImage} /> : <Ionicons name="person-outline" size={28} color="#e2fff0" />}
      </View>
      <Pressable accessibilityRole="button" style={[styles.accountEdit, styles.accountEditAccent]} onPress={() => onNavigate("profile")}><Text style={[styles.accountEditText, styles.accountEditAccentText]}>Edit Profile</Text></Pressable>
    </View>
  </View>;
}

function Panel({title, icon, tone = "violet", action, onAction, children, style, titleStyle, actionStyle, actionColor, inverse = false}) {
  const theme = usePartnerTheme();
  const palette = dashboardTones[tone];
  return <View style={[styles.panel, style]}>
    <View style={styles.heading}>
      <View style={styles.panelTitle}>
        {icon && <View style={[styles.panelIcon, {backgroundColor:palette.tint}]}><Ionicons name={icon} size={18} color={palette.ink} /></View>}
        <Text accessibilityRole="header" style={[styles.title, inverse && styles.inverseText, titleStyle]}>{title}</Text>
      </View>
      {action && <Pressable accessibilityRole="button" onPress={onAction} style={[inverse && styles.promoAction, actionStyle]}><Text style={[styles.link, {color:actionColor || (inverse ? "#5525d1" : theme.primary)}]}>{action}</Text></Pressable>}
    </View>
    {children}
  </View>;
}

function Setup({ steps, seller, onNavigate }) {
  const [minimized, setMinimized] = useState(false);
  const firstPending = steps.findIndex(([, done]) => !done);
  const complete = firstPending < 0;
  const collapsed = minimized && !complete;
  const percentage = Math.round(steps.filter(([, done]) => done).length / steps.length * 100);
  const title = complete ? "Account setup complete" : collapsed ? `Account setup pending at step ${firstPending + 1}` : "Account Setup";
  const description = complete ? "All account setup steps are complete."
    : seller ? "Complete each step to activate all seller benefits." : "Complete each step to activate all reseller benefits.";

  return <View style={[styles.setup, !complete && styles.setupIncomplete, collapsed && styles.setupCollapsed]}>
    <View style={styles.setupMain}>
      <Text accessibilityRole="header" style={[styles.setupTitle, collapsed && styles.setupTitleCollapsed]}>{title}</Text>
      {!collapsed && <>
        <Text style={styles.setupDescription}>{description}</Text>
        <ScrollView horizontal nestedScrollEnabled showsHorizontalScrollIndicator={false} accessibilityLabel="Account setup steps" contentContainerStyle={styles.setupSteps}>
          {steps.map(([label, done, route], index) => <Pressable
            key={label} accessibilityRole="button" accessibilityLabel={`Step ${index + 1}, ${label}, ${done ? "Completed" : "Pending"}`}
            onPress={() => onNavigate(route)} style={styles.setupStep}
          >
            {index !== steps.length - 1 && <View pointerEvents="none" style={[styles.setupConnector, !complete && styles.setupConnectorPending]} />}
            <View style={[styles.setupNumber, done ? styles.setupNumberDone : styles.setupNumberPending]}>
              <Text style={styles.setupNumberText}>{index + 1}</Text>
            </View>
            <Text style={[styles.setupStepLabel, !done && styles.setupStepPending]}>{label}</Text>
            <Text style={[styles.setupStepStatus, !done && styles.setupStepPending]}>{done ? "Completed" : "Pending"}</Text>
          </Pressable>)}
        </ScrollView>
      </>}
    </View>
    <View style={[styles.setupActions, collapsed && styles.setupActionsCollapsed]}>
      <View accessible accessibilityLabel={`Account setup ${percentage}% complete`} style={[styles.setupShieldHalo, !complete && styles.setupShieldHaloPending]}>
        <View style={[styles.setupShieldRing, !complete && styles.setupShieldRingPending]}>
          <View style={[styles.setupShield, !complete && styles.setupShieldPending]}>
            <Ionicons name={complete ? "shield-checkmark-outline" : "shield-outline"} size={34} color="#fff" />
            <Text style={styles.setupPercentage}>{percentage}%</Text>
          </View>
        </View>
      </View>
      {!complete && <Pressable accessibilityRole="button" accessibilityLabel={collapsed ? "Expand account setup" : "Minimize account setup"}
        accessibilityState={{expanded:!collapsed}} style={styles.setupToggle} onPress={() => setMinimized(value => !value)}>
        <Ionicons name={collapsed ? "chevron-down" : "remove"} size={19} color="#627168" />
      </Pressable>}
    </View>
  </View>;
}

function PickupVerification({ account }) {
  const [result, setResult] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const address = account.pickupSameAsBusiness !== false
    ? [account.address, account.city, account.state, account.pinCode]
    : [account.pickupAddress, account.pickupCity, account.pickupState, account.pickupPinCode];
  const addressText = address.filter(Boolean).join(", ");
  useEffect(() => {
    let active = true;
    setResult(null);
    setError("");
    setBusy(true);
    api.pickupVerification(false).then(value => { if (active) setResult(value); })
      .catch(failure => { if (active) setError(failure.message); })
      .finally(() => { if (active) setBusy(false); });
    return () => { active = false; };
  }, [addressText]);

  const check = async () => {
    setBusy(true);
    setError("");
    try { setResult(await api.pickupVerification()); }
    catch (failure) { setError(failure.message); }
    finally { setBusy(false); }
  };
  if (result?.status === "verified") return null;

  return <Panel title="Shiprocket pickup verification">
    <Text style={styles.muted}>{addressText}</Text>
    {result && <Text style={styles.bold}>Address {result.registered ? "registered" : "registration pending"} · Verification pending</Text>}
    <Notice message={error || result?.message} error={Boolean(error)} />
    <Button title="Register & verify pickup address" loading={busy} outline onPress={check} />
  </Panel>;
}

function Metrics({ cards, seller, onNavigate }) {
  const { width, fontScale } = useWindowDimensions();
  const availableWidth = Math.min(width, 1100) / Math.max(fontScale, 1);
  const cardWidth = availableWidth >= 860 ? (seller ? "31%" : "23%") : availableWidth >= 360 ? "47%" : "100%";
  const tones = seller ? sellerMetricTones : resellerMetricTones;

  return <View style={styles.metrics}>
    {cards.map(([label, value, icon, route, params, note], index) => {
      const {ink, accent, tint, border} = dashboardTones[tones[index]];
      return <Pressable
        key={label}
        accessibilityRole="button"
        onPress={() => onNavigate(route, params)}
        style={({pressed}) => [
          styles.metric, {width:cardWidth, backgroundColor:tint, borderColor:border},
          gradient(`linear-gradient(145deg, #ffffff, ${tint} 88%)`), pressed && styles.pressed
        ]}
      >
        <View pointerEvents="none" style={[styles.metricGlow, {backgroundColor:tint, borderColor:border}]} />
        {seller ? <>
          <View style={styles.heading}>
            <View style={[styles.metricIcon, {backgroundColor:accent}]}><Ionicons name={icon} size={20} color="#fff" /></View>
            <Ionicons name="chevron-forward" size={15} color={ink} />
          </View>
          <View style={styles.metricCopy}>
            <Text style={styles.metricLabel}>{label}</Text>
            <Text style={[styles.value, {color:ink}]}>{value}</Text>
            {!!note && <Text style={[styles.metricNote, {color:ink}]}>{note}</Text>}
          </View>
        </> : <>
          <View style={styles.resellerMetricRow}>
            <View style={[styles.metricIcon, { backgroundColor: accent }]}><Ionicons name={icon} size={20} color="#fff" /></View>
            <View style={styles.resellerMetricCopy}>
              <Text style={styles.metricLabel}>{label}</Text>
              <Text style={[styles.resellerMetricValue, { color: ink }]}>{value}</Text>
            </View>
          </View>
          <View style={[styles.heading, styles.resellerMetricFooter]}>
            <Text style={[styles.metricNote, { color: ink }]}>View details</Text>
            <Ionicons name="chevron-forward" size={15} color={ink} />
          </View>
        </>}
      </Pressable>;
    })}
  </View>;
}

function SalesOverview({ seller, data, orders }) {
  const [period, setPeriod] = useState(seller ? 7 : 30);
  const points = seller ? (data.salesSeries || []).slice(-period) : resellerSalesSeries(orders, period);
  const total = sum(points, point => point.sales);
  const count = sum(points, point => point.orders);
  const max = Math.max(1, ...points.map(point => point.sales));
  return <Panel title="Sales Overview" icon="trending-up-outline" tone={seller ? "violet" : "rose"} style={!seller && styles.resellerSales}>
    <SelectChips label="Sales period" options={seller ? [[7,"This Week"],[30,"This Month"]] : [[7,"7 Days"],[30,"30 Days"],[90,"90 Days"]]} value={period} onChange={setPeriod} optionColors={resellerSalesPeriods} optionIcons={{ 7: "calendar-outline", 30: "calendar-number-outline", 90: "stats-chart-outline" }} />
    {seller ? <View style={styles.salesMetrics}>
      {[
        ["Total sales", formatMoney(total), "cash-outline", taskTones.emerald],
        ["Seller orders", count, "receipt-outline", taskTones.blue],
        ["Average order", formatMoney(total / Math.max(1, count)), "calculator-outline", taskTones.amber],
      ].map(([label, value, icon, tone]) => <View key={label} style={[styles.salesMetric, { backgroundColor: tone.backgroundColor }]}>
        <View style={styles.salesMetricLabel}>
          <Ionicons name={icon} size={16} color={tone.color} />
          <Text style={[styles.muted, { color: tone.color }]}>{label}</Text>
        </View>
        <Text style={[styles.salesMetricValue, { color: tone.color }]}>{value}</Text>
      </View>)}
    </View> : <Text style={[styles.value, { color: resellerSalesPeriods[period].color }]}>{formatMoney(total)}</Text>}
    {seller ? <SellerSalesChart points={points} accessibilityLabel={`Sales overview, ${formatMoney(total)} over ${period} days`} /> : <View accessibilityLabel={`Sales overview, ${formatMoney(total)} over ${period} days`} style={[styles.chart, {backgroundColor:resellerSalesPeriods[period].backgroundColor}]}>
      {points.map(point => <View key={point.date} style={[styles.bar, {height:`${Math.max(2, point.sales / max * 100)}%`, backgroundColor:point.sales ? resellerSalesPeriods[period].color : dashboardTones.violet.border}]} />)}
    </View>}
    <View style={styles.heading}>
      {(seller ? points.filter((_, index) => index % (period === 7 ? 2 : 7) === 0 || index === points.length - 1) : points.filter((_, index) => index === 0 || index === points.length - 1))
        .map(point => <Text key={point.date} style={styles.chartDate}>{dateLabel(point.date)}</Text>)}
    </View>
  </Panel>;
}

function Breakdown({ title, rows, total, onNavigate, money = false }) {
  const theme = usePartnerTheme();
  return <Panel title={title} icon={money ? "wallet-outline" : "pie-chart-outline"} tone={money ? "violet" : "emerald"} style={money && styles.resellerEarnings}>
    <Text style={[styles.value, money && {color:dashboardTones.violet.ink}]}>{money ? formatMoney(total) : `${total} total`}</Text>
    <View style={styles.segments}>{rows.map(([label, value, tone]) => value > 0 && <View key={label} style={{flex:value, backgroundColor:tone || theme.primary}} />)}</View>
    {rows.map(([label, value, tone, target, params]) => <Pressable
      key={label} accessibilityRole={target ? "button" : undefined} disabled={!target} onPress={() => onNavigate(target, params)} style={styles.breakdown}
    >
      <View style={[styles.dot, {backgroundColor:tone || theme.primary}]} />
      <Text style={styles.rowLabel}>{label}</Text>
      <Text style={styles.bold}>{money ? formatMoney(value) : value}</Text>
    </Pressable>)}
  </Panel>;
}

export default function DashboardScreen({ role, user, dashboard = {}, orders = [], products = [], wallet = {}, withdrawals = [], announcements = [], activity, referrals, onNavigate }) {
  const seller = role === "seller";
  const account = {...(seller ? dashboard.seller : dashboard.reseller), ...user};
  const counts = Object.fromEntries(sellerStatuses.map(status => [
    status, Number(dashboard.orderStatus?.[status] ?? (status === "Ready to Ship" ? dashboard.orderStatus?.["Ready to Dispatch"] : 0)) || 0,
  ]));
  const pending = counts.Pending + counts.Processing;
  const recent = seller ? dashboard.recentOrders || orders : orders;
  const sales = sum(orders.filter(countsAsSale), order => order.grandTotal);
  const available = (seller ? wallet.walletBalance : wallet.balance) ?? dashboard.walletBalance ?? 0;
  const rating = `${Number(dashboard.averageRating || 0).toFixed(1)} ★`;
  const cards = seller ? [
    ["Total Orders", dashboard.ordersCount || 0, "receipt-outline", "orders", {tab:"all"}, "View all orders"],
    ["Total Sales", formatMoney(dashboard.sales), "trending-up-outline", "orders", {tab:"all"}, "Live gross sales"],
    ["Total Earnings", formatMoney(dashboard.totalEarnings), "cash-outline", "wallet", undefined, "Net seller earnings"],
    ["Wallet Balance", formatMoney(dashboard.walletBalance ?? available), "wallet-outline", "wallet", undefined, "View details"],
    ["Pending Payout", formatMoney(dashboard.pendingWithdrawal), "time-outline", "payouts", undefined, "View payouts"],
    ["Store Rating", rating, "star-outline", "reviews", undefined, `${dashboard.totalRatings || 0} customer ratings`],
  ] : [
    ["Total Orders", orders.length, "receipt-outline", "orders"],
    ["Total Sales", formatMoney(sales), "trending-up-outline", "performance"],
    ["My Earnings", formatMoney(dashboard.totalEarnings), "cash-outline", "earnings"],
    ["Pending Earnings", formatMoney(dashboard.pendingEarnings), "time-outline", "earnings"],
    ["Available Balance", formatMoney(available), "wallet-outline", "payouts"],
    ["Delivered Orders", orders.filter(order => order.status === "Delivered").length, "checkmark-circle-outline", "orders", {status:"Delivered"}],
    ["Cancelled Orders", orders.filter(order => order.status === "Cancelled").length, "close-circle-outline", "orders", {status:"Cancelled"}],
    ["Return / RTO Orders", orders.filter(isReturn).length, "return-up-back-outline", "returns"],
  ];
  const inventory = dashboard.products || products;
  const active = inventory.filter(product => product.status === "active" && product.sellerEnabled !== false).length;
  const low = inventory.filter(product => product.isStockManageable && product.stock > 0 && product.stock <= (product.lowStockThreshold || 5)).length;
  const out = inventory.filter(product => product.isStockManageable && product.stock <= 0).length;
  const top = seller ? dashboard.topProducts || [] : resellerTopProducts(orders);
  const earnings = [
    ["Available", Number(available) || 0, "#36b777"],
    ["Pending earnings", Number(dashboard.pendingEarnings) || 0, "#ffa21c"],
    ["Withdrawn", sum(withdrawals.filter(row => row.status === "paid"), row => row.amount), "#4542c7"],
  ];
  const kyc = [
    ["Bank Details", account.kyc?.cancelledCheque?.status === "approved", "bank", "card-outline", "blue"],
    ["KYC Verification", account.kyc?.pan?.status === "approved", "kyc", "id-card-outline", "teal"],
    ["Seller Approval", account.approvalStatus === "approved", "profile", "shield-checkmark-outline", "violet"],
  ];
  const health = Math.round((kyc.filter(([, verified]) => verified).length + Number(active > 0)) / 4 * 100);
  const [linkError, setLinkError] = useState("");
  const storeId = account.id || account._id || account.sellerNumber;

  const recentOrdersPanel = <Panel title="Recent Orders" icon={seller ? undefined : "receipt-outline"} tone="blue" style={!seller && styles.resellerOrders} action="View All" actionColor={seller ? undefined : dashboardTones.blue.ink} onAction={() => onNavigate("orders", seller ? {tab:"all"} : undefined)}>
      {recent.slice(0, seller ? 5 : 3).map(order => {
        const key = order._id || order.orderNumber;
        const onPress = () => onNavigate("orders", {orderId:order._id});
        const date = dateLabel(order.createdAt, true);
        if (!seller) return <DataRow key={key} title={order.orderNumber} subtitle={date}
          status={order.status} statusStyle={[styles.status, orderStatusAppearance(order.status).tone]}
          right={formatMoney(order.grandTotal)} icon="receipt-outline" onPress={onPress} />;

        const status = order.items?.[0]?.sellerStatus || order.status;
        const amount = sum(order.items || [], item => Number(item.price) * Number(item.quantity));
        const customer = order.customer?.name || order.address?.name || "Customer";
        const time = date && !/^\d{4}-\d{2}-\d{2}$/.test(order.createdAt)
          ? new Date(order.createdAt).toLocaleTimeString("en-IN", {hour:"numeric", minute:"2-digit", hour12:true})
          : "";
        const location = [order.address?.city, order.address?.state].filter(Boolean).join(", ");
        const cod = orderPaymentMode(order) === "COD";
        return <Pressable key={key} accessibilityRole="button" onPress={onPress} style={styles.recentOrder}>
          <View style={styles.recentOrderRow}>
            <View style={styles.recentOrderMain}>
              <Text style={styles.recentOrderValue}>{order.orderNumber}</Text>
              {!!date && <Text style={styles.muted}>{[date, time].filter(Boolean).join(", ")}</Text>}
            </View>
            <View style={styles.recentOrderCustomer}>
              <Text style={styles.recentOrderValue}>{customer}</Text>
              {!!location && <Text style={styles.muted}>{location}</Text>}
            </View>
          </View>
          <View style={[styles.recentOrderRow, styles.recentOrderFooter]}>
            <View style={styles.recentOrderMain}>
              <Text style={styles.recentOrderValue}>{formatMoney(amount)}</Text>
              <Text style={[styles.status, cod ? styles.recentOrderCod : styles.recentOrderPrepaid]}>{cod ? "COD" : "Prepaid"}</Text>
            </View>
            {!!status && <Text style={[styles.status, orderStatusAppearance(status).tone, styles.recentOrderStatus]}>{status}</Text>}
          </View>
        </Pressable>;
      })}
      {!recent.length && <Text style={styles.muted}>{seller ? "Your latest orders will appear here." : "Orders from your shared links will appear here."}</Text>}
    </Panel>;

  return <View style={styles.stack}>
    <Announcements items={announcements} role={role} show={seller ? "text" : undefined} />
    {seller && account.approvalStatus === "approved" && account.shippingMode === "shiprocket" && <PickupVerification account={account} />}
    <AccountSummary account={account} seller={seller} onNavigate={onNavigate} />
    {activity?.pendingCount > 0 && <Panel title={`${activity.pendingCount} new ${activity.pendingCount === 1 ? "order" : "orders"} awaiting processing`} action="View orders" onAction={() => onNavigate("orders")} style={styles.newOrder} titleStyle={styles.newOrderText} actionStyle={styles.newOrderAction} actionColor="#fff">
      <Text style={styles.newOrderText}>{(activity.pendingOrders || []).map(order => order.orderNumber).filter(Boolean).join(", ")}</Text>
    </Panel>}
    {seller && <Announcements items={announcements} role={role} show="media" />}
    {seller && <Setup seller steps={sellerSetup(account)} onNavigate={onNavigate} />}
    <View style={styles.metricCopy}>
      <Text accessibilityRole="header" style={styles.sectionTitle}>{seller ? "At a glance" : "Dashboard Overview"}</Text>
      {!seller && <Text style={styles.muted}>Your business at a glance</Text>}
    </View>
    <Metrics seller={seller} cards={cards} onNavigate={onNavigate} />
    {!seller && <Setup seller={false} steps={resellerSetup(account)} onNavigate={onNavigate} />}
    <Panel title="Quick Actions" icon="flash-outline" tone="amber">
      <View style={styles.quick}>{(seller ? sellerActions : resellerActions).map(([label, icon, route, params], index) => {
        const {ink, accent, tint, border} = dashboardTones[quickTones[index % quickTones.length]];
        return <Pressable
          key={label}
          accessibilityRole="button"
          onPress={() => onNavigate(route, params)}
          style={({pressed}) => [styles.quickItem, {backgroundColor:tint, borderColor:border}, pressed && styles.pressed]}
        >
          <View style={[styles.quickIcon, {backgroundColor:accent}]}>
            <Ionicons name={icon} size={19} color="#fff" />
            {seller && route === "orders" && pending > 0 && <Text style={styles.quickBadge}>{pending}</Text>}
          </View>
          <Text style={[styles.quickText, {color:ink}]}>{label}</Text>
        </Pressable>;
      })}</View>
    </Panel>
    <SalesOverview seller={seller} data={dashboard} orders={orders} />
    {seller ? <Panel title="Order Status" icon="pie-chart-outline" tone="blue">
      <SellerOrderChart total={dashboard.ordersCount || 0} onNavigate={onNavigate}
        rows={sellerStatuses.map(status => [status, counts[status], orderStatusAppearance(status).tone.color, "orders", {tab:"all", status: status === "Ready to Ship" && !dashboard.orderStatus?.[status] ? "Ready to Dispatch" : status}])} />
    </Panel>
      : <Breakdown title="Earnings Summary" total={sum(earnings, row => row[1])} rows={earnings} money />}
    {seller && <Panel title="Store Summary" icon="storefront-outline" tone="teal" action="View Products" onAction={() => onNavigate("products")}>
      {[
        ["Active Products", active, "pricetags-outline", "blue", "products", {filter:"active"}],
        ["Low Stock Products", low, "warning-outline", "amber", "products", {filter:"low-stock"}],
        ["Out of Stock Products", out, "file-tray-outline", "red", "products", {filter:"out-of-stock"}],
        ["Pending Orders", pending, "time-outline", "amber", "orders", {tab:"pending"}],
        ["Completed Orders", counts.Completed, "checkmark-circle-outline", "emerald", "orders", {tab:"all",status:"Completed"}],
        ["Cancelled Orders", counts.Cancelled, "close-circle-outline", "red", "orders", {tab:"all",status:"Cancelled"}],
        ["Return Requests", counts.Returned, "return-down-back-outline", "rose", "returns"],
      ].map(([label, value, icon, tone, route, params]) => <DataRow key={label} title={label} right={String(value)}
        rightStyle={{color:dashboardTones[tone].ink}} icon={icon} tone={rowTone(tone)} onPress={() => onNavigate(route, params)} />)}
    </Panel>}
    {!seller && recentOrdersPanel}
    <Panel title="Top Selling Products" icon="trophy-outline" tone="amber" style={!seller && styles.resellerTopProducts} action="View All" actionColor={seller ? undefined : dashboardTones.amber.ink} onAction={() => onNavigate(seller ? "products" : "performance")}>
      {top.map(product => <DataRow key={product._id || product.name} title={product.name}
        subtitle={seller ? `${product.units || 0} units · ${product.orders || 0} orders` : `Sold: ${product.units}`}
        image={productThumbnail(product) || productThumbnail(products.find(entry => product._id ? entry._id === product._id : entry.name === product.name))}
        right={seller ? formatMoney(product.sales) : undefined} />)}
      {!top.length && <Text style={styles.muted}>Top products will appear after your first orders.</Text>}
    </Panel>
    {seller && <Panel title="KYC Status" icon="shield-checkmark-outline" tone="emerald">
        {kyc.map(([label, verified, route, icon, tone]) => <DataRow key={label} title={label} right={verified ? "Verified" : "Pending"}
          rightStyle={[styles.status, verified ? verifiedTone : pendingTone]} icon={icon} tone={rowTone(tone)} onPress={() => onNavigate(route)} />)}
        <DataRow title="Store Rating" right={rating} rightStyle={{color:dashboardTones.amber.ink}} icon="star-outline" tone={rowTone("amber")} onPress={() => onNavigate("reviews")} />
        <Text style={styles.setupProgress}>{health === 100 ? "Your store is fully verified." : `Store setup is ${health}% complete.`}</Text>
        {storeId && <Button title="View My Store" outline onPress={() => Linking.openURL(publicUrl(`/sellers/${encodeURIComponent(storeId)}`)).catch(failure => setLinkError(failure.message))} />}
        <Notice message={linkError} error />
    </Panel>}
    {seller && recentOrdersPanel}
    {seller ? <>
      <Panel inverse style={styles.salesPromo} title="Boost Your Sales" action="Start Campaign" onAction={() => onNavigate("marketing")}>
        <Text style={styles.inverseText}>Run ads and reach more customers</Text>
      </Panel>
      <SellerReferralCard title="Refer & Earn" user={account} referrals={{...dashboard, ...referrals}} onView={() => onNavigate("referrals")} />
    </> : <Panel inverse icon="pricetags-outline" tone="rose" style={styles.resellerPromo} title="Discover your next bestseller" action="View Offers" onAction={() => onNavigate("offers")} />}
  </View>;
}

const styles = StyleSheet.create({
  stack:{gap:16},
  panel:{...portalPanel, borderRadius:19, gap:12, padding:15, boxShadow:"0 3px 12px #2415400c"},
  panelTitle:{flex:1, flexDirection:"row", alignItems:"center", gap:9},
  panelIcon:{width:34, height:34, borderRadius:11, alignItems:"center", justifyContent:"center"},
  sectionTitle:{color:colors.ink, fontWeight:"900", fontSize:20},
  heading:{flexDirection:"row", justifyContent:"space-between", alignItems:"center", gap:8},
  title:{flexShrink:1, color:colors.ink, fontWeight:"900", fontSize:17},
  account:{flexDirection:"row", alignItems:"flex-start", gap:12, padding:18, borderWidth:0, borderRadius:23, overflow:"hidden"},
  accountBackground:{backgroundColor:"#101d17", ...gradient("linear-gradient(110deg, #101d17, #1b3020)")},
  sellerAccountName:{fontSize:20, fontWeight:"600"},
  sellerAccountBadge:{borderRadius:20, fontSize:10, textTransform:"uppercase"},
  accountBusinessMuted:{color:"#d4dfd7", fontSize:14, fontWeight:"400", marginTop:3},
  accountContactMuted:{color:"#b8c5bd", fontSize:14},
  accountMetaMuted:{color:"#a7b8ad"},
  accountAvatarAccent:{width:80, height:80, borderWidth:0, backgroundColor:"#099982", ...gradient("linear-gradient(145deg, #20cc60, #099982)")},
  accountEditAccent:{backgroundColor:"#20cc60", borderRadius:9},
  accountEditAccentText:{color:"#10251a"},
  accountGlow:{position:"absolute", width:208, height:208, borderRadius:104, right:-58, top:-106, borderColor:"#ffffff36", borderWidth:1, backgroundColor:"#ffffff19"},
  accountRing:{position:"absolute", width:174, height:174, borderRadius:87, right:-44, top:-89, borderColor:"#ffffff40", borderWidth:1},
  accountRole:{color:"#fff", fontSize:11, fontWeight:"700", marginBottom:5},
  accountBusiness:{color:"#fff", fontWeight:"600"},
  accountContact:{color:"#f3edff", fontSize:13},
  accountMeta:{color:"#f3edff", fontSize:13},
  accountEdit:{backgroundColor:"#fff", paddingHorizontal:10, minHeight:38, justifyContent:"center", borderRadius:11},
  accountEditText:{color:"#292043", fontSize:12, fontWeight:"700"},
  setup:{flexDirection:"row", alignItems:"center", gap:8, paddingHorizontal:16, paddingVertical:22, borderWidth:1, borderRadius:21, backgroundColor:"#f1fff7", borderColor:"#c3ead2", borderLeftWidth:4, borderLeftColor:"#20ad58", ...gradient("linear-gradient(110deg, #fff, #f1fff7)")},
  setupIncomplete:{backgroundColor:"#fff7f7", borderColor:"#fecaca", borderLeftColor:"#ef4444", ...gradient("linear-gradient(110deg, #fff, #fff7f7)")},
  setupCollapsed:{paddingVertical:10},
  setupMain:{flex:1, minWidth:0},
  setupTitle:{color:colors.ink, fontSize:18, fontWeight:"800"},
  setupTitleCollapsed:{fontSize:15},
  setupDescription:{color:"#777d90", fontSize:12, marginTop:7},
  setupSteps:{paddingTop:20, paddingBottom:4, gap:4},
  setupStep:{width:78, alignItems:"center"},
  setupConnector:{position:"absolute", left:60, top:21, width:40, borderTopWidth:2, borderStyle:"dashed", borderColor:"#a9dbbd"},
  setupConnectorPending:{borderColor:"#f5b7b7"},
  setupNumber:{width:43, height:43, borderRadius:22, alignItems:"center", justifyContent:"center", zIndex:1},
  setupNumberDone:{backgroundColor:"#09a94b", ...gradient("linear-gradient(145deg, #35ce71, #09a94b)")},
  setupNumberPending:{backgroundColor:"#ef4444", borderWidth:1, borderColor:"#f87171"},
  setupNumberText:{color:"#fff", fontSize:12, fontWeight:"800"},
  setupStepLabel:{color:"#278f50", textAlign:"center", fontSize:11, fontWeight:"800", marginTop:8},
  setupStepStatus:{color:"#59a979", textAlign:"center", fontSize:10, marginTop:3},
  setupStepPending:{color:"#dc2626"},
  setupActions:{alignItems:"center", justifyContent:"center", gap:6},
  setupActionsCollapsed:{flexDirection:"row"},
  setupShieldHalo:{borderRadius:45, padding:4, backgroundColor:"#dcf7e68c"},
  setupShieldHaloPending:{backgroundColor:"#fee2e28c"},
  setupShieldRing:{borderRadius:40, padding:5, backgroundColor:"#dcf7e6"},
  setupShieldRingPending:{backgroundColor:"#fee2e2"},
  setupShield:{position:"relative", alignItems:"center", justifyContent:"center", width:58, height:58, borderRadius:29, backgroundColor:"#13ad55", ...gradient("linear-gradient(145deg, #4bd782, #13ad55)")},
  setupShieldPending:{backgroundColor:"#dc2626", ...gradient("linear-gradient(145deg, #fb7185, #dc2626)")},
  setupPercentage:{position:"absolute", borderRadius:12, paddingHorizontal:3, lineHeight:17, backgroundColor:"#fff", color:"#dc2626", fontSize:9, fontWeight:"800", textAlign:"center"},
  setupToggle:{width:34, height:34, borderRadius:10, borderWidth:1, borderColor:"#dbe7df", backgroundColor:"#fff", alignItems:"center", justifyContent:"center"},
  newOrder:{backgroundColor:"#eef6ff", borderColor:"#bfdbfe"},
  newOrderText:{color:"#173b64"},
  newOrderAction:{backgroundColor:"#1d4ed8", paddingHorizontal:9, paddingVertical:4, borderRadius:8},
  setupProgress:{color:"#159257", backgroundColor:"#edfaf3", fontWeight:"800", padding:10, borderRadius:9},
  recentOrder:{borderTopWidth:StyleSheet.hairlineWidth, borderTopColor:colors.line, paddingTop:14, paddingBottom:4, gap:12},
  recentOrderRow:{flexDirection:"row", gap:12},
  recentOrderMain:{flex:1.65, minWidth:0, gap:5},
  recentOrderCustomer:{flex:1, minWidth:0, gap:5},
  recentOrderValue:{color:colors.ink, fontSize:14, fontWeight:"800"},
  recentOrderFooter:{alignItems:"flex-end"},
  recentOrderStatus:{alignSelf:"flex-end", maxWidth:"46%", textAlign:"center"},
  recentOrderCod:{backgroundColor:"#ffedcc", color:"#864100"},
  recentOrderPrepaid:{backgroundColor:"#dcf6ea", color:"#056649"},
  status:{paddingHorizontal:8, paddingVertical:4, borderRadius:20, fontSize:11, fontWeight:"700", alignSelf:"flex-start"},
  salesPromo:{borderWidth:0, backgroundColor:"#4520cb", ...gradient("linear-gradient(110deg, #4520cb, #7723dd)")},
  resellerSales:{borderColor:dashboardTones.rose.border},
  resellerEarnings:{backgroundColor:"#fbf7ff", borderColor:dashboardTones.violet.border},
  resellerOrders:{backgroundColor:"#f5f8ff", borderColor:dashboardTones.blue.border},
  resellerTopProducts:{backgroundColor:"#fffaf0", borderColor:dashboardTones.amber.border},
  resellerPromo:{borderWidth:0, backgroundColor:resellerPalette.hero.deep, ...gradient(`linear-gradient(110deg, ${resellerPalette.hero.gradient})`)},
  inverseText:{color:"#fff"},
  promoAction:{backgroundColor:"#fff", borderRadius:6, paddingHorizontal:8},
  accountCopy:{flex:1, gap:5},
  accountActions:{alignItems:"center", gap:10},
  wrap:{flexDirection:"row", flexWrap:"wrap", alignItems:"center", gap:6},
  name:{flexShrink:1, color:"#fff", fontWeight:"900", fontSize:21},
  badge:{paddingHorizontal:7, paddingVertical:3, borderRadius:8, fontSize:11, fontWeight:"800", textTransform:"capitalize"},
  gst:{color:"#fff", backgroundColor:"#2563eb", borderRadius:20, paddingHorizontal:7, paddingVertical:3, fontSize:11, fontWeight:"800"},
  avatar:{width:64, height:64, borderRadius:15, alignItems:"center", justifyContent:"center", overflow:"hidden", backgroundColor:"#ffffff26", borderColor:"#ffffff55", borderWidth:1},
  avatarImage:{width:"100%", height:"100%"},
  muted:{color:colors.muted, fontSize:13},
  bold:{color:colors.ink, fontWeight:"800"},
  link:{fontSize:12, fontWeight:"800", paddingVertical:4},
  metrics:{flexDirection:"row", flexWrap:"wrap", gap:10},
  resellerMetricRow:{flexDirection:"row", alignItems:"center", gap:8, flex:1},
  resellerMetricCopy:{flex:1, minWidth:0, gap:4},
  resellerMetricValue:{fontSize:17, fontWeight:"900"},
  resellerMetricFooter:{borderTopWidth:1, borderTopColor:colors.line, paddingTop:8},
  metric:{flexGrow:1, minHeight:118, gap:9, padding:13, borderWidth:1, borderRadius:17, overflow:"hidden"},
  metricGlow:{position:"absolute", top:-33, right:-19, width:88, height:88, borderRadius:44, borderWidth:1},
  metricLabel:{color:"#303649", fontSize:13, fontWeight:"700"},
  metricNote:{fontSize:11, fontWeight:"600"},
  chartDate:{color:colors.muted, fontSize:10},
  metricCopy:{minWidth:0, gap:3},
  metricIcon:{width:34, height:34, borderRadius:10, alignItems:"center", justifyContent:"center"},
  pressed:{opacity:0.78},
  value:{fontSize:21, color:colors.ink, fontWeight:"900"},
  salesMetrics: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  salesMetric: { flexGrow: 1, padding: 9, borderRadius: 9, gap: 4 },
  salesMetricLabel: { flexDirection: "row", alignItems: "center", gap: 5 },
  salesMetricValue: { fontSize: 17, fontWeight: "900" },
  chart:{flexDirection:"row", gap:2, height:108, alignItems:"flex-end", borderRadius:10, paddingHorizontal:6, backgroundColor:resellerPalette.blue.backgroundColor, borderBottomWidth:1, borderColor:colors.line},
  bar:{flex:1, borderTopLeftRadius:3, borderTopRightRadius:3},
  segments:{flexDirection:"row", height:9, borderRadius:5, overflow:"hidden", backgroundColor:colors.line},
  breakdown:{flexDirection:"row", alignItems:"center", gap:8, minHeight:28},
  dot:{width:8, height:8, borderRadius:4},
  rowLabel:{flex:1, color:colors.ink},
  quick:{flexDirection:"row", flexWrap:"wrap", gap:8},
  quickItem:{width:"47%", flexGrow:1, minHeight:58, padding:8, borderWidth:1, borderRadius:12, gap:8, flexDirection:"row", alignItems:"center"},
  quickIcon:{width:34, height:34, borderRadius:10, alignItems:"center", justifyContent:"center"},
  quickBadge:{position:"absolute", top:-5, right:-5, backgroundColor:"#7024df", color:"#fff", borderRadius:10, paddingHorizontal:5, fontSize:10, fontWeight:"800"},
  quickText:{flex:1, fontWeight:"800", fontSize:12},
});
