import { useEffect, useState } from "react";
import { ActivityIndicator, StyleSheet, View } from "react-native";
import { Text } from "@/components/Typography";
import { Button, DataRow, EmptyState, Field, Notice, SelectChips } from "@/components/Ui";
import { api } from "@/lib/api";
import { colors, portalPanel } from "@/theme";

const metrics = [["impressions", "Impressions"], ["clicks", "Clicks"], ["cartUsers", "Cart customers"]];
const number = new Intl.NumberFormat("en-IN");
const count = value => number.format(value ?? 0);

function recentRange() {
  const indiaToday = new Date(Date.now() + 330 * 60_000);
  const to = indiaToday.toISOString().slice(0, 10);
  indiaToday.setUTCDate(indiaToday.getUTCDate() - 29);
  return { from: indiaToday.toISOString().slice(0, 10), to };
}

function Pagination({ data, onChange }) {
  const pages = Math.max(1, Math.ceil(data.total / data.pageSize));
  if (data.page === 1 && pages === 1) return null;
  return <View style={styles.row}>
    <Button title="Previous" outline disabled={data.page <= 1} onPress={() => onChange(data.page - 1)} />
    <Text style={styles.muted}>Page {data.page} of {pages}</Text>
    <Button title="Next" outline disabled={data.page >= pages} onPress={() => onChange(data.page + 1)} />
  </View>;
}

function Stats({ values }) {
  return <View style={styles.row}>
    {values.map(([label, value]) => <View key={label} style={styles.stat}>
      <Text style={styles.value}>{count(value)}</Text>
      <Text style={styles.muted}>{label}</Text>
    </View>)}
  </View>;
}

export default function ProductEngagementScreen({ role, products, links, initialProductId, onDetailChange, scrollToTop }) {
  const seller = role === "seller";
  const [productId, setProductId] = useState(initialProductId);
  const [sort, setSort] = useState("impressions");
  const [page, setPage] = useState(1);
  const [section, setSection] = useState("daily");
  const [detailPage, setDetailPage] = useState(1);
  const [range, setRange] = useState(recentRange);
  const [applied, setApplied] = useState(range);
  const [revision, setRevision] = useState(0);
  const [query, setQuery] = useState("");
  const [appliedQuery, setAppliedQuery] = useState("");
  const [result, setResult] = useState(null);
  const requestKey = JSON.stringify([role, productId, sort, page, section, detailPage, applied, revision, appliedQuery]);
  const current = result?.key === requestKey ? result : null;
  const data = current?.data;

  const openProduct = id => {
    setProductId(id);
    setSection("daily");
    setDetailPage(1);
    scrollToTop?.();
  };
  useEffect(() => {
    onDetailChange?.(productId ? () => openProduct(undefined) : null);
    return () => onDetailChange?.(null);
  }, [productId]);

  useEffect(() => {
    if (!seller && !productId) return;
    let active = true;
    let request;
    if (!productId) {
      request = api.productEngagement(page, sort, appliedQuery);
    } else if (section === "daily") {
      request = Promise.all([
        api.dailyProductEngagement(role, productId, applied),
        seller ? api.selectedProductEngagement(productId) : null
      ]).then(([daily, lifetime]) => ({ daily, lifetime }));
    } else {
      request = api.productEngagementDetails(productId, section, detailPage);
    }
    request.then(data => { if (active) setResult({ key: requestKey, data }); })
      .catch(error => { if (active) setResult({ key: requestKey, error: error.message }); });
    return () => { active = false; };
  }, [requestKey]);

  const product = products.find(item => String(item._id) === productId);
  const catalogIds = new Set(links.map(link => String(link.product?._id || link.product)));
  const catalog = products.filter(item => catalogIds.has(String(item._id)) &&
    `${item.name} ${item.sku || ""}`.toLowerCase().includes(query.trim().toLowerCase()));
  const daily = data?.daily;
  const lifetime = data?.lifetime;
  return <>
    <View style={styles.panel}>
      <Text accessibilityRole="header" style={styles.title}>Product engagement</Text>
      {productId && <>
        {!!product && <Text style={styles.value}>{product.name}</Text>}
        <Button title="All engagement products" outline onPress={() => openProduct(undefined)} />
      </>}
      {(seller || productId) && <Button title="Refresh" outline icon="refresh-outline" onPress={() => setRevision(value => value + 1)} />}
      {!productId && seller && <>
        <Field label="Product name or SKU" value={query} onChangeText={setQuery} />
        <Button title="Search products" outline onPress={() => { setAppliedQuery(query.trim()); setPage(1); }} />
        <SelectChips label="Rank by" options={metrics} value={sort}
          onChange={value => { setSort(value); setPage(1); }} wrap />
      </>}
      {!!productId && seller && <SelectChips label="Details" options={[["daily", "Activity"], ["cart", "Cart contacts"], ["orders", "Orders"]]}
        value={section} onChange={value => { setSection(value); setDetailPage(1); }} wrap />}
      {!!productId && section === "daily" && <>
        <Text style={styles.muted}>Dates use India Standard Time.</Text>
        <Field label="From (YYYY-MM-DD)" value={range.from} onChangeText={from => setRange({ ...range, from })} />
        <Field label="To (YYYY-MM-DD)" value={range.to} onChangeText={to => setRange({ ...range, to })} />
        <Button title="Apply dates" onPress={() => { setApplied({ from: range.from.trim(), to: range.to.trim() }); setRevision(value => value + 1); }} />
      </>}
    </View>
    {(seller || productId) && !current && <ActivityIndicator accessibilityLabel="Loading engagement" color={colors.primary} />}
    <Notice error message={current?.error} />
    {!productId && !seller && <View style={styles.panel}>
      <Field label="Search your catalog" value={query} onChangeText={setQuery} placeholder="Product name or SKU" />
      {catalog.map(item => <DataRow key={item._id} title={item.name} subtitle={item.sku} onPress={() => openProduct(String(item._id))} />)}
      {!catalog.length && <EmptyState title="No matching catalog products" />}
    </View>}
    {!productId && seller && data && <>
      <View style={styles.panel}>
        <Text style={styles.value}>Top products by {metrics.find(([key]) => key === sort)[1].toLowerCase()}</Text>
        {data.top[sort].map(item => <DataRow key={item._id} title={item.name} right={count(item[sort])} onPress={() => openProduct(String(item._id))} />)}
        {!data.top[sort].length && <Text style={styles.muted}>No activity recorded yet.</Text>}
      </View>
      <View style={styles.panel}>
        {data.items.map(item => <DataRow key={item._id} title={item.name}
          subtitle={`${count(item.impressions)} impressions · ${count(item.clicks)} clicks · ${count(item.cartUsers)} cart customers · ${count(item.cartUnits)} units`}
          onPress={() => openProduct(String(item._id))} />)}
        {!data.items.length && <EmptyState title="No products on this page" />}
        <Pagination data={data} onChange={setPage} />
      </View>
    </>}
    {daily && <>
      {lifetime && <View style={styles.panel}>
        <Text style={styles.value}>Lifetime activity</Text>
        <Stats values={[[ "Impressions", lifetime.impressions ], [ "Clicks", lifetime.clicks ]]} />
      </View>}
      <View style={styles.panel}>
        <Text style={styles.value}>Current signed-in carts</Text>
        <Stats values={[[ "Customers", daily.cart?.cartUsers ], [ "Units", daily.cart?.cartUnits ]]} />
      </View>
      <View style={styles.panel}>
        <Text style={styles.value}>{daily.from} to {daily.to}</Text>
        {!seller && <Text style={styles.muted}>Impressions and clicks are product-wide. Orders are attributed to your reseller account.</Text>}
        <Stats values={[[ "Impressions", daily.totals.impressions ], [ "Clicks", daily.totals.clicks ], [ "Orders", daily.totals.orders ]]} />
        {daily.days.map(day => <DataRow key={day.date} title={day.date} icon="calendar-outline"
          subtitle={`${count(day.impressions)} impressions · ${count(day.clicks)} clicks · ${count(day.orders)} orders`} />)}
        {!daily.days.length && <Text style={styles.muted}>No recorded activity in this date range.</Text>}
      </View>
    </>}
    {productId && section === "cart" && data && <View style={styles.panel}>
      <Text style={styles.value}>{count(data.total)} cart customers</Text>
      {data.items.map(contact => <DataRow key={contact._id} icon="person-outline" title={contact.name || "Customer"}
        subtitle={[contact.email, contact.phone].filter(Boolean).join(" · ")} />)}
      {!data.items.length && <EmptyState title="No current cart contacts" />}
      <Pagination data={data} onChange={setDetailPage} />
    </View>}
    {productId && section === "orders" && data && <View style={styles.panel}>
      <Text style={styles.value}>{count(data.total)} product orders</Text>
      {data.items.map(order => <DataRow key={order._id} icon="receipt-outline" title={order.orderNumber}
        subtitle={[order.customerName, ...order.lines.map(line => `${line.sku || "Item"} × ${line.quantity} · ${line.status}`)].filter(Boolean).join("\n")}
        status={order.status} />)}
      {!data.items.length && <EmptyState title="No orders for this product" />}
      <Pagination data={data} onChange={setDetailPage} />
    </View>}
  </>;
}

const styles = StyleSheet.create({
  panel: { ...portalPanel, padding: 14, gap: 10 },
  title: { color: colors.ink, fontSize: 22, fontWeight: "800" },
  value: { color: colors.ink, fontSize: 16, fontWeight: "800" },
  muted: { color: colors.muted, fontSize: 13 },
  row: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: 10 },
  stat: { flexGrow: 1, backgroundColor: colors.canvas, borderRadius: 9, padding: 9, gap: 3 },
});
