import { useState } from "react";
import { Ionicons } from "@expo/vector-icons";
import { Pressable, StyleSheet, useWindowDimensions, View } from "react-native";
import { Text } from "@/components/Typography";
import { SellerSalesChart } from "@/components/SellerDashboardCharts";
import { Button, DataRow, EmptyState, Field, MetricCard, Notice, SelectChips } from "@/components/Ui";
import { earning, filterOrders } from "@/lib/business.mjs";
import { formatMoney } from "@/lib/api";
import { colors, dashboardTones, portalPanel, sellerGradient, taskTones } from "@/theme";
import { exportCsv } from "@/lib/files";
export default function ReportsScreen({ role, orders = [], performance = false, links = [], dashboard = {}, products: catalog = [], onNavigate }) {
  const { width, fontScale } = useWindowDimensions();
  const metricWidth = width / Math.max(1, fontScale) < 350 ? "100%" : "48%";
  const seller = role === "seller";
  const title = performance ? "My performance" : seller ? "Sales Summary Report" : "Reports";
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [error, setError] = useState("");
  const [period, setPeriod] = useState(7);
  const [metric, setMetric] = useState("sales");
  const lowStock = catalog.filter(product => product.isStockManageable && Number(product.stock) > 0 && Number(product.stock) <= Number(product.lowStockThreshold || 5));
  const salesSeries = (dashboard.salesSeries || []).slice(-period);
  const topProducts = [...(dashboard.topProducts || [])].sort((a, b) => Number(b[metric] || 0) - Number(a[metric] || 0)).slice(0, 5);
  const salesTotal = formatMoney(salesSeries.reduce((sum, point) => sum + Number(point.sales || 0), 0));
  const maxProductValue = Math.max(1, ...topProducts.map(product => Number(product[metric]) || 0));
  const statuses = Object.entries(dashboard.orderStatus || {}).sort((a, b) => Number(b[1]) - Number(a[1]));
  const maxStatusCount = Math.max(1, ...statuses.map(([, count]) => Number(count) || 0));
  const rows = filterOrders(orders, { from, to });
  const sales = rows.reduce((sum, o) => sum + (role === "seller" ? (o.items || []).reduce((n, i) => n + Number(i.price || 0) * Number(i.quantity || 1), 0) : Number(o.grandTotal || 0)), 0);
  const totalEarnings = rows.reduce((sum, o) => sum + earning(o), 0);
  const products = new Map(); rows.filter(o => !/cancel|return|rto/i.test(o.status)).forEach(o => (o.items || []).forEach(i => products.set(i.name, (products.get(i.name) || 0) + Number(i.quantity || 0))));
  const download = async (name, data) => { try { setError(""); await exportCsv(name, data); } catch (e) { setError(e.message); } };
  return <View style={styles.content}>
    {seller ? <View style={styles.hero}>
      <View style={styles.heroIcon}><Ionicons name="bar-chart-outline" size={24} color="#fff" /></View>
      <View style={styles.heroCopy}>
        <Text accessibilityRole="header" style={styles.heroTitle}>{title}</Text>
        <Text style={styles.heroDescription}>Live sales, order, inventory, product and customer performance.</Text>
      </View>
    </View> : <Text style={styles.title}>{title}</Text>}
    <Notice message={error} error />
    {seller && <>
      <View style={styles.metricGrid}>
        {[
          ["Total Orders", dashboard.ordersCount || 0, "receipt-outline", "orders", "blue", {tab: "all"}],
          ["Total Sales", formatMoney(dashboard.sales), "trending-up-outline", "orders", "emerald", {tab: "all"}],
          ["Total Earnings", formatMoney(dashboard.totalEarnings), "cash-outline", "wallet", "amber"],
          ["Wallet Balance", formatMoney(dashboard.walletBalance), "wallet-outline", "wallet", "violet"],
          ["Low Stock", lowStock.length, "cube-outline", "products", "rose", {filter: "low-stock"}],
          ["Store Rating", `${Number(dashboard.averageRating || 0).toFixed(1)} ★`, "star-outline", "reviews", "teal"],
        ].map(([label, value, icon, destination, tone, params]) => <Pressable key={label} style={({ pressed }) => [{ width: metricWidth }, pressed && styles.pressed]} accessibilityRole="button" onPress={() => onNavigate(destination, params)}>
          <MetricCard label={label} value={value} icon={icon} tone={metricTone(tone)} style={styles.metricCard} />
        </Pressable>)}
      </View>
      <ReportPanel title="Sales Overview" icon="trending-up-outline" tone="violet">
        <SelectChips label="Sales period" tabs value={period} options={[[7, "This Week"], [30, "This Month"]]} onChange={setPeriod} />
        <Text style={styles.salesTotal}>{salesTotal}</Text>
        <SellerSalesChart points={salesSeries} accessibilityLabel={`Sales overview, ${salesTotal} over ${period} days`} />
        <View style={styles.dates}>
          {salesSeries.filter((_, index) => index % (period === 7 ? 2 : 7) === 0 || index === salesSeries.length - 1).map(point =>
            <Text key={point.date} style={styles.muted}>{new Date(`${point.date}T00:00:00`).toLocaleDateString("en-IN", {day: "numeric", month: "short"})}</Text>)}
        </View>
      </ReportPanel>
      <ReportPanel title="Product Performance" icon="cube-outline" tone="emerald">
        <Text style={styles.muted}>Top 5 products</Text>
        <SelectChips label="Product metric" tabs value={metric} options={[["sales", "Sales"], ["units", "Units Sold"], ["orders", "Orders"]]} onChange={setMetric} />
        {topProducts.map(product => <ReportBar key={product._id || product.name} label={product.name}
          value={metric === "sales" ? formatMoney(product.sales) : String(product[metric] || 0)}
          fraction={(Number(product[metric]) || 0) / maxProductValue} tone="emerald" />)}
        {!topProducts.length && <EmptyState title="No product sales yet" icon="cube-outline" tone={rowTone("emerald")} />}
      </ReportPanel>
      <ReportPanel title="Analytics" icon="pie-chart-outline" tone="teal">
        {statuses.map(([status, count]) => <ReportBar key={status} label={status} value={String(count)} fraction={Number(count) / maxStatusCount} tone="teal" />)}
        {!statuses.length && <Text style={styles.muted}>No orders recorded.</Text>}
      </ReportPanel>
      <ReportPanel title="Order Summary" icon="receipt-outline" tone="blue">
        {statuses.map(([status, count]) => <DataRow key={status} title={status} right={String(count)} icon="receipt-outline" tone={rowTone("blue")} onPress={() => onNavigate("orders", {tab: "all", status})} />)}
        <Button title="View orders" outline onPress={() => onNavigate("orders")} />
      </ReportPanel>
      <ReportPanel title="5 Highest Sold Products" icon="trophy-outline" tone="amber">
        {(dashboard.topProducts || []).slice(0, 5).map(product => <DataRow key={product._id || product.name} title={product.name}
          subtitle={`${product.units || 0} units · ${product.orders || 0} orders`} right={formatMoney(product.sales)} tone={rowTone("amber")} />)}
        {!topProducts.length && <EmptyState title="No product sales yet" icon="trophy-outline" tone={rowTone("amber")} />}
      </ReportPanel>
      <ReportPanel title="Low Stock" icon="cube-outline" tone="rose">
        {lowStock.slice(0, 5).map(product => <DataRow key={product._id} title={product.name} subtitle={product.sku} right={`${product.stock} left`} tone={rowTone("rose")} onPress={() => onNavigate("products")} />)}
        {!lowStock.length && <EmptyState title="No low-stock products" icon="cube-outline" tone={rowTone("rose")} />}
      </ReportPanel>
      <ReportPanel title="Recent Orders" icon="receipt-outline" tone="blue">
        {(dashboard.recentOrders || []).slice(0, 5).map(order => <DataRow key={order._id || order.orderNumber} title={order.orderNumber}
          subtitle={[order.customer?.name || order.address?.name, order.items?.[0]?.sellerStatus || order.status].filter(Boolean).join(" · ")}
          icon="receipt-outline" tone={rowTone("blue")} onPress={() => onNavigate("orders", {orderId: order._id})} />)}
        {!dashboard.recentOrders?.length && <EmptyState title="No recent orders" icon="receipt-outline" tone={rowTone("blue")} />}
      </ReportPanel>
      <ReportPanel title="Latest 5 New Customers" icon="people-outline" tone="violet">
        {(dashboard.recentCustomers || []).slice(0, 5).map(customer => <DataRow key={customer._id || customer.email} title={customer.name || "Customer"} subtitle={customer.email} icon="person-outline" tone={rowTone("violet")} />)}
        {!dashboard.recentCustomers?.length && <EmptyState title="No customers yet" icon="people-outline" tone={rowTone("violet")} />}
      </ReportPanel>
    </>}
    <ReportPanel title={seller ? "Export reports" : undefined} icon="download-outline" tone="teal">
      <Field label="From (YYYY-MM-DD)" icon="calendar-outline" value={from} onChangeText={setFrom} />
      <Field label="To (YYYY-MM-DD)" icon="calendar-outline" value={to} onChangeText={setTo} />
      <View style={styles.metricGrid}>
        {[
          ["Orders", rows.length, "receipt-outline", taskTones.blue],
          ["Sales", formatMoney(sales), "trending-up-outline", taskTones.violet],
          ...(role === "reseller" ? [
            ["Order earnings", formatMoney(totalEarnings), "wallet-outline", taskTones.amber],
            ["Link visits", links.reduce((n, link) => n + Number(link.clicks || 0), 0), "link-outline", taskTones.rose],
          ] : []),
        ].map(([label, value, icon, tone]) => (
          <View key={label} style={seller ? { width: metricWidth } : styles.metricCell}>
            <MetricCard label={label} value={value} icon={icon} style={styles.metricCard}
              tone={{ ink: tone.color, surface: colors.surface, card: { backgroundColor: tone.backgroundColor }, value: { color: tone.color } }} />
          </View>
        ))}
      </View>
      <Button title="Export sales CSV" icon="trending-up-outline" tone={taskTones.violet} outline onPress={() => download("sales.csv", [["Order", "Date", "Status", "Sales"], ...rows.map(o => [o.orderNumber, o.createdAt, o.status, role === "seller" ? o.items.reduce((n, i) => n + i.price * i.quantity, 0) : o.grandTotal])])} />
      {role === "reseller" && <Button title="Export earnings CSV" icon="wallet-outline" tone={taskTones.amber} outline onPress={() => download("earnings.csv", [["Order", "Earnings", "Status"], ...rows.map(o => [o.orderNumber, earning(o), o.resellerAttribution?.status])])} />}
      <Button title="Export product CSV" icon="cube-outline" tone={taskTones.blue} outline onPress={() => download("products.csv", [["Product", "Units sold"], ...products])} />
      {[...products].sort((a, b) => b[1] - a[1]).map(([name, count]) => <DataRow key={name} title={name} subtitle="Units sold" right={String(count)} />)}
    </ReportPanel>
  </View>;
}


function rowTone(tone) {
  const { ink, tint } = dashboardTones[tone];
  return { color: ink, backgroundColor: tint };
}

function metricTone(tone) {
  const { ink, tint, border } = dashboardTones[tone];
  return {
    ink, surface: colors.surface,
    card: { backgroundColor: tint, borderColor: border, ...sellerGradient(`#ffffff, ${tint}`) },
    value: { color: ink },
  };
}

function ReportPanel({ title, icon, tone, children }) {
  if (!title) return children;
  const { ink, tint, border } = dashboardTones[tone];
  return <View style={[styles.panel, { borderColor: border }]}>
    <View style={[styles.panelHeader, { backgroundColor: tint }]}>
      <Ionicons name={icon} size={20} color={ink} />
      <Text accessibilityRole="header" style={[styles.heading, { color: ink }]}>{title}</Text>
    </View>
    <View style={styles.panelBody}>{children}</View>
  </View>;
}

function ReportBar({ label, value, fraction, tone }) {
  const { accent, tint } = dashboardTones[tone];
  return <View accessible accessibilityLabel={`${label}, ${value}`} style={styles.barRow}>
    <View style={styles.dates}>
      <Text style={styles.barLabel}>{label}</Text>
      <Text style={styles.barValue}>{value}</Text>
    </View>
    <View style={[styles.barTrack, { backgroundColor: tint }]}>
      <View style={[styles.barFill, { backgroundColor: accent, width: `${Math.min(100, Math.max(0, fraction * 100))}%` }]} />
    </View>
  </View>;
}

const styles = StyleSheet.create({
  content: { gap: 13 },
  title: { color: colors.ink, fontSize: 22, fontWeight: "800" },
  hero: { flexDirection: "row", alignItems: "center", gap: 12, padding: 16, borderRadius: 18, backgroundColor: colors.primaryDark, ...sellerGradient("#471798, #7134cf") },
  heroIcon: { width: 44, height: 44, borderRadius: 12, backgroundColor: "#ffffff26", alignItems: "center", justifyContent: "center" },
  heroCopy: { flex: 1, gap: 5 },
  heroTitle: { color: "#fff", fontSize: 22, fontWeight: "900" },
  heroDescription: { color: "#f4eaff", fontSize: 12, lineHeight: 17 },
  metricGrid: { flexDirection: "row", flexWrap: "wrap", justifyContent: "space-between", rowGap: 12 },
  metricCell: { width: "48%" },
  metricCard: { width: "100%", flex: 1 },
  pressed: { opacity: 0.78 },
  panel: { ...portalPanel, overflow: "hidden" },
  panelHeader: { flexDirection: "row", alignItems: "center", gap: 9, paddingHorizontal: 14, paddingVertical: 12 },
  panelBody: { padding: 13, gap: 10 },
  heading: { flexShrink: 1, fontSize: 17, fontWeight: "800" },
  salesTotal: { color: dashboardTones.violet.ink, fontSize: 22, fontWeight: "900" },
  muted: {color: colors.muted, fontSize: 12},
  dates: {flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8},
  barRow: {gap: 6},
  barLabel: {flex: 1, color: colors.navInk},
  barValue: {color: colors.ink, fontWeight: "800"},
  barTrack: {height: 8, borderRadius: 8, overflow: "hidden"},
  barFill: {height: "100%", borderRadius: 8},
});
