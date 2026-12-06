import { useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { Text } from "@/components/Typography";
import { SellerSalesChart } from "@/components/SellerDashboardCharts";
import { Button, DataRow, EmptyState, Field, MetricCard, Notice, SelectChips } from "@/components/Ui";
import { earning, filterOrders } from "@/lib/business.mjs";
import { formatMoney } from "@/lib/api";
import { colors, portalPanel } from "@/theme";
import { exportCsv } from "@/lib/files";
export default function ReportsScreen({ role, orders = [], performance = false, links = [], dashboard = {}, products: catalog = [], onNavigate }) {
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
  return <View style={{ gap: 13 }}><Text style={{ fontSize: 22, fontWeight: "800" }}>{performance ? "My performance" : role === "seller" ? "Sales Summary Report" : "Reports"}</Text><Notice message={error} error />
    {role === "seller" && <>
      <Text style={styles.muted}>Live sales, order, inventory, product and customer performance.</Text>
      <View style={styles.metricGrid}>
        {[
          ["Total Orders", dashboard.ordersCount || 0, "receipt-outline", "orders", "#1467e7", "#eef2ff", {tab: "all"}],
          ["Total Sales", formatMoney(dashboard.sales), "trending-up-outline", "orders", "#159653", "#e7f8eb", {tab: "all"}],
          ["Total Earnings", formatMoney(dashboard.totalEarnings), "cash-outline", "wallet", "#e89616", "#fff1e4"],
          ["Wallet Balance", formatMoney(dashboard.walletBalance), "wallet-outline", "wallet", "#6d28d9", "#eee9ff"],
          ["Low Stock", lowStock.length, "cube-outline", "products", "#d6404d", "#ffeaf2", {filter: "low-stock"}],
          ["Store Rating", `${Number(dashboard.averageRating || 0).toFixed(1)} ★`, "star-outline", "reviews", "#c88b08", "#fff5d7"],
        ].map(([label, value, icon, destination, ink, surface, params]) => <Pressable key={label} style={styles.metricCell} accessibilityRole="button" onPress={() => onNavigate(destination, params)}>
          <MetricCard label={label} value={value} icon={icon} tone={{ink, surface}} style={styles.metricCard} />
        </Pressable>)}
      </View>
      <View style={styles.panel}>
        <Text accessibilityRole="header" style={styles.heading}>Sales Overview</Text>
        <SelectChips label="Sales period" tabs value={period} options={[[7, "This Week"], [30, "This Month"]]} onChange={setPeriod} />
        <Text style={styles.heading}>{salesTotal}</Text>
        <SellerSalesChart points={salesSeries} accessibilityLabel={`Sales overview, ${salesTotal} over ${period} days`} />
        <View style={styles.dates}>
          {salesSeries.filter((_, index) => index % (period === 7 ? 2 : 7) === 0 || index === salesSeries.length - 1).map(point =>
            <Text key={point.date} style={styles.muted}>{new Date(`${point.date}T00:00:00`).toLocaleDateString("en-IN", {day: "numeric", month: "short"})}</Text>)}
        </View>
      </View>
      <View style={styles.panel}>
        <Text accessibilityRole="header" style={styles.heading}>Product Performance</Text>
        <Text style={styles.muted}>Top 5 products</Text>
        <SelectChips label="Product metric" tabs value={metric} options={[["sales", "Sales"], ["units", "Units Sold"], ["orders", "Orders"]]} onChange={setMetric} />
        {topProducts.map(product => <ReportBar key={product._id || product.name} label={product.name}
          value={metric === "sales" ? formatMoney(product.sales) : String(product[metric] || 0)}
          fraction={(Number(product[metric]) || 0) / maxProductValue} />)}
        {!topProducts.length && <EmptyState title="No product sales yet" />}
      </View>
      <View style={styles.panel}>
        <Text accessibilityRole="header" style={styles.heading}>Analytics</Text>
        {statuses.map(([status, count]) => <ReportBar key={status} label={status} value={String(count)} fraction={Number(count) / maxStatusCount} />)}
        {!statuses.length && <Text style={styles.muted}>No orders recorded.</Text>}
      </View>
      <Text accessibilityRole="header" style={styles.heading}>Order Summary</Text>
      {statuses.map(([status, count]) => <DataRow key={status} title={status} right={String(count)} icon="receipt-outline" onPress={() => onNavigate("orders", {tab: "all", status})} />)}
      <Button title="View orders" outline onPress={() => onNavigate("orders")} />
      <Text accessibilityRole="header" style={styles.heading}>5 Highest Sold Products</Text>
      {(dashboard.topProducts || []).slice(0, 5).map(product => <DataRow key={product._id || product.name} title={product.name}
        subtitle={`${product.units || 0} units · ${product.orders || 0} orders`} right={formatMoney(product.sales)} />)}
      {!topProducts.length && <EmptyState title="No product sales yet" />}
      <Text accessibilityRole="header" style={styles.heading}>Low Stock</Text>
      {lowStock.slice(0, 5).map(product => <DataRow key={product._id} title={product.name} subtitle={product.sku} right={`${product.stock} left`} onPress={() => onNavigate("products")} />)}
      {!lowStock.length && <EmptyState title="No low-stock products" />}
      <Text accessibilityRole="header" style={styles.heading}>Recent Orders</Text>
      {(dashboard.recentOrders || []).slice(0, 5).map(order => <DataRow key={order._id || order.orderNumber} title={order.orderNumber}
        subtitle={[order.customer?.name || order.address?.name, order.items?.[0]?.sellerStatus || order.status].filter(Boolean).join(" · ")}
        icon="receipt-outline" onPress={() => onNavigate("orders", {orderId: order._id})} />)}
      {!dashboard.recentOrders?.length && <EmptyState title="No recent orders" />}
      <Text accessibilityRole="header" style={styles.heading}>Latest 5 New Customers</Text>
      {(dashboard.recentCustomers || []).slice(0, 5).map(customer => <DataRow key={customer._id || customer.email} title={customer.name || "Customer"} subtitle={customer.email} icon="person-outline" />)}
      {!dashboard.recentCustomers?.length && <EmptyState title="No customers yet" />}
      <Text accessibilityRole="header" style={{ fontSize: 18, fontWeight: "800" }}>Export reports</Text>
    </>}
    <Field label="From (YYYY-MM-DD)" value={from} onChangeText={setFrom} /><Field label="To (YYYY-MM-DD)" value={to} onChangeText={setTo} />
    <MetricCard label="Orders" value={rows.length} /><MetricCard label="Sales" value={formatMoney(sales)} />{role === "reseller" && <><MetricCard label="Order earnings" value={formatMoney(totalEarnings)} /><MetricCard label="Link visits" value={links.reduce((n, l) => n + Number(l.clicks || 0), 0)} /></>}
    <Button title="Export sales CSV" outline onPress={() => download("sales.csv", [["Order", "Date", "Status", "Sales"], ...rows.map(o => [o.orderNumber, o.createdAt, o.status, role === "seller" ? o.items.reduce((n, i) => n + i.price * i.quantity, 0) : o.grandTotal])])} />
    {role === "reseller" && <Button title="Export earnings CSV" outline onPress={() => download("earnings.csv", [["Order", "Earnings", "Status"], ...rows.map(o => [o.orderNumber, earning(o), o.resellerAttribution?.status])])} />}
    <Button title="Export product CSV" outline onPress={() => download("products.csv", [["Product", "Units sold"], ...products])} />
    {[...products].sort((a, b) => b[1] - a[1]).map(([name, count]) => <DataRow key={name} title={name} subtitle="Units sold" right={String(count)} />)}
  </View>;
}


function ReportBar({ label, value, fraction }) {
  return <View accessible accessibilityLabel={`${label}, ${value}`} style={styles.barRow}>
    <View style={styles.dates}>
      <Text style={styles.barLabel}>{label}</Text>
      <Text style={styles.barValue}>{value}</Text>
    </View>
    <View style={styles.barTrack}>
      <View style={[styles.barFill, {width: `${Math.min(100, Math.max(0, fraction * 100))}%`}]} />
    </View>
  </View>;
}

const styles = StyleSheet.create({
  metricGrid: { flexDirection: "row", flexWrap: "wrap", justifyContent: "space-between", rowGap: 12 },
  metricCell: { width: "48%" },
  metricCard: { width: "100%", flex: 1 },
  panel: {...portalPanel, padding: 14, gap: 10},
  heading: {color: colors.ink, fontSize: 18, fontWeight: "800"},
  muted: {color: colors.muted, fontSize: 12},
  dates: {flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8},
  barRow: {gap: 6},
  barLabel: {flex: 1, color: colors.navInk},
  barValue: {color: colors.ink, fontWeight: "800"},
  barTrack: {height: 8, borderRadius: 8, overflow: "hidden", backgroundColor: colors.primarySoft},
  barFill: {height: "100%", backgroundColor: colors.button, borderRadius: 8},
});
