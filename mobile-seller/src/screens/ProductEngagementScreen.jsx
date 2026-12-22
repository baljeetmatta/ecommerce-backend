import { Ionicons } from "@expo/vector-icons";
import { useEffect, useState } from "react";
import { ActivityIndicator, Image, Pressable, StyleSheet, View } from "react-native";
import { Text } from "@/components/Typography";
import { Button, DataRow, EmptyState, Field, Notice, SelectChips } from "@/components/Ui";
import { orderStatusAppearance } from "@/lib/orderAppearance";
import { api, productThumbnail, publicUrl, shareProductImage } from "@/lib/api";
import { colors, dashboardTones, portalPanel, resellerPalette, sellerGradient, taskTones } from "@/theme";

const metricDetails = {
  impressions: ["Impressions", "eye-outline", taskTones.blue],
  clicks: ["Clicks", "hand-left-outline", taskTones.violet],
  cartUsers: ["Cart customers", "people-outline", taskTones.amber],
  cartUnits: ["Units in carts", "cart-outline", taskTones.teal],
  orders: ["Orders", "receipt-outline", taskTones.emerald],
};
const dashboardMetricTones = { impressions: "blue", clicks: "violet", cartUsers: "amber", cartUnits: "teal", orders: "emerald" };
const metrics = ["impressions", "clicks", "cartUsers"].map(key => [key, metricDetails[key][0]]);
const metricIcons = Object.fromEntries(Object.entries(metricDetails).map(([key, [, icon]]) => [key, icon]));
const metricColors = Object.fromEntries(Object.entries(metricDetails).map(([key, [, , tone]]) => [key, tone]));
const activityMetrics = ["impressions", "clicks", "orders"];
const cartMetrics = ["cartUsers", "cartUnits"];
const detailIcons = { daily: "pulse-outline", cart: "people-outline", orders: "receipt-outline" };
const detailColors = { daily: taskTones.blue, cart: taskTones.amber, orders: taskTones.emerald };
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

function Stats({ keys, values, compact = false }) {
  return <View style={styles.row}>
    {keys.map(key => {
      const [label, icon, tone] = metricDetails[key];
      const { accent, tint, border, ink } = dashboardTones[dashboardMetricTones[key]];
      return <View key={key} style={[
        styles.stat, { backgroundColor: tint, borderColor: border },
        compact ? styles.compactStat : sellerGradient(`#ffffff, ${tint} 88%`),
      ]}>
        <View style={[styles.statIcon, { backgroundColor: accent }, compact && styles.compactIcon]}>
          <Ionicons name={icon} size={compact ? 13 : 17} color={colors.surface} />
        </View>
        <Text style={[compact ? styles.metricLabel : styles.metricValue, { color: ink }]}>
          {count(values?.[key])}{compact ? ` ${label.toLowerCase()}` : ""}
        </Text>
        {!compact && <Text style={[styles.metricLabel, { color: tone.color }]}>{label}</Text>}
      </View>;
    })}
  </View>;
}

function DetailBadge({ tone, icon, text }) {
  return <View style={[styles.badge, { backgroundColor: tone.backgroundColor }]}>
    <Ionicons name={icon} size={15} color={tone.color} />
    <Text selectable style={[styles.metricLabel, { color: tone.color }]}>{text}</Text>
  </View>;
}

function StatusBadge({ label, status }) {
  if (!status) return null;
  return <DetailBadge {...orderStatusAppearance(status)} text={`${label}: ${status}`} />;
}

function ResellerProductCard({ product, linkedProduct }) {
  const [index, setIndex] = useState(0);
  const photos = [...new Set([product, linkedProduct].flatMap(item => [
    shareProductImage(item), item?.mainImage,
    ...(item?.media || []).filter(media => media.type === "image").map(media => media.url),
  ]).filter(Boolean))];
  const photo = photos[index];
  return <View style={styles.productCard}>
    {photo ? <Image key={photo} accessibilityLabel={product.name} resizeMode="contain"
      source={{ uri: /^data:/i.test(photo) ? photo : publicUrl(photo) }}
      style={styles.photo} onError={() => setIndex(current => current + 1)} />
      : <Ionicons name="cube-outline" size={36} color={taskTones.violet.color} />}
    <View style={styles.flex}>
      <Text style={styles.productName}>{product.name}</Text>
      {!!product.sku && <Text style={styles.muted}>{product.sku}</Text>}
    </View>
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

  const linkedProduct = !seller && links.find(link => String(link.product?._id) === productId)?.product;
  const byId = new Map(products.map(item => [String(item._id), item]));
  const photoFor = item => productThumbnail(byId.get(String(item._id))) || productThumbnail(item);
  const product = byId.get(productId) || linkedProduct;
  const thumbnail = productThumbnail(product);
  const catalogIds = new Set(links.map(link => String(link.product?._id || link.product)));
  const catalog = products.filter(item => catalogIds.has(String(item._id)) &&
    `${item.name} ${item.sku || ""}`.toLowerCase().includes(query.trim().toLowerCase()));
  const daily = data?.daily;
  const lifetime = data?.lifetime;
  return <>
    <View style={[styles.panel, styles.hero]}>
      {productId && <Button title="All products" icon="arrow-back-outline" tone={seller ? taskTones.violet : resellerPalette.violet} outline onPress={() => openProduct(undefined)} />}
      <View style={styles.heroHeading}>
        <Ionicons name="stats-chart-outline" size={25} color={taskTones.violet.color} />
        <Text accessibilityRole="header" style={[styles.title, styles.flex]}>Product engagement</Text>
        {(seller || productId) && <Pressable accessibilityRole="button" accessibilityLabel="Refresh engagement"
          onPress={() => setRevision(value => value + 1)} style={[styles.refresh, !seller && { backgroundColor: resellerPalette.blue.backgroundColor }]}>
          <Ionicons name="refresh-outline" size={22} color={seller ? taskTones.teal.color : resellerPalette.blue.color} />
        </Pressable>}
      </View>
      {!!product && !seller && <ResellerProductCard key={productId} product={product} linkedProduct={linkedProduct} />}
      {!!product && seller && <DataRow image={thumbnail} title={product.name} titleLines={0} subtitle={product.sku} icon="cube-outline" tone={taskTones.violet} />}
    </View>
    {(seller || !!productId) && <View style={styles.panel}>
      {!productId && seller && <>
        <Field label="Product name or SKU" icon="search-outline" value={query} onChangeText={setQuery} />
        <Button title="Search products" icon="search-outline" tone={taskTones.blue} outline onPress={() => { setAppliedQuery(query.trim()); setPage(1); }} />
        <SelectChips label="Rank by" options={metrics} optionColors={metricColors} optionIcons={metricIcons} value={sort}
          onChange={value => { setSort(value); setPage(1); }} wrap />
      </>}
      {!!productId && seller && <SelectChips label="Details" options={[["daily", "Activity"], ["cart", "Cart contacts"], ["orders", "Orders"]]}
        value={section} optionColors={detailColors} optionIcons={detailIcons} onChange={value => { setSection(value); setDetailPage(1); }} wrap />}
      {!!productId && section === "daily" && <>
        <Text style={styles.muted}>Dates use India Standard Time.</Text>
        <View style={styles.dateFields}>
          <Field style={styles.dateField} label="From (YYYY-MM-DD)" tone={seller ? undefined : resellerPalette.blue} value={range.from} onChangeText={from => setRange({ ...range, from })} />
          <Field style={styles.dateField} label="To (YYYY-MM-DD)" tone={seller ? undefined : resellerPalette.gold} value={range.to} onChangeText={to => setRange({ ...range, to })} />
        </View>
        <Button title="Apply dates" icon="calendar-outline" color={seller ? undefined : resellerPalette.rose.color} onPress={() => { setApplied({ from: range.from.trim(), to: range.to.trim() }); setRevision(value => value + 1); }} />
      </>}
    </View>}
    {(seller || productId) && !current && <ActivityIndicator accessibilityLabel="Loading engagement" color={colors.primary} />}
    <Notice error message={current?.error} />
    {!productId && !seller && <View style={styles.panel}>
      <Field label="Search your catalog" value={query} onChangeText={setQuery} placeholder="Product name or SKU" />
      {catalog.map(item => {
        return <DataRow key={item._id} title={item.name} subtitle={item.sku}
          image={productThumbnail(item)}
          onPress={() => openProduct(String(item._id))} />;
      })}
      {!catalog.length && <EmptyState title="No matching catalog products" />}
    </View>}
    {!productId && seller && data && <>
      <View style={styles.panel}>
        <Text style={styles.value}>Top products by {metrics.find(([key]) => key === sort)[1].toLowerCase()}</Text>
        {data.top[sort].map(item => <DataRow key={item._id} title={item.name} image={photoFor(item)} icon={metricIcons[sort]} tone={metricColors[sort]} rightStyle={{ color: metricColors[sort].color }} right={count(item[sort])} onPress={() => openProduct(String(item._id))} />)}
        {!data.top[sort].length && <Text style={styles.muted}>No activity recorded yet.</Text>}
      </View>
      <View style={styles.panel}>
        <Text accessibilityRole="header" style={styles.value}>Product breakdown</Text>
        {data.items.map(item => <DataRow key={item._id} title={item.name} image={photoFor(item)}
          icon="cube-outline" tone={taskTones.violet} onPress={() => openProduct(String(item._id))}>
          <Stats keys={[...activityMetrics.slice(0, 2), ...cartMetrics]} values={item} compact />
        </DataRow>)}
        {!data.items.length && <EmptyState title="No products on this page" />}
        <Pagination data={data} onChange={setPage} />
      </View>
    </>}
    {daily && <>
      {lifetime && <View style={styles.panel}>
        <Text style={styles.value}>Lifetime activity</Text>
        <Stats keys={activityMetrics.slice(0, 2)} values={lifetime} />
      </View>}
      <View style={styles.panel}>
        <Text style={styles.value}>Current signed-in carts</Text>
        <Stats keys={cartMetrics} values={daily.cart} />
      </View>
      <View style={styles.panel}>
        <Text style={styles.value}>{daily.from} to {daily.to}</Text>
        {!seller && <Text style={styles.muted}>Impressions and clicks are product-wide. Orders are attributed to your reseller account.</Text>}
        <Stats keys={activityMetrics} values={daily.totals} />
      </View>
      <View style={styles.panel}>
        <Text accessibilityRole="header" style={styles.value}>Daily activity</Text>
        {daily.days.map(day => <DataRow key={day.date} title={day.date} icon="calendar-outline" tone={seller ? taskTones.teal : resellerPalette.violet}>
          <Stats keys={activityMetrics} values={day} compact />
        </DataRow>)}
        {!daily.days.length && <Text style={styles.muted}>No recorded activity in this date range.</Text>}
      </View>
    </>}
    {productId && section === "cart" && data && <View style={styles.panel}>
      <Text style={[styles.value, { color: taskTones.amber.color }]}>{count(data.total)} cart customers</Text>
      {data.items.map(contact => <DataRow key={contact._id} icon="person-outline" title={contact.name || "Customer"}
        tone={taskTones.amber}>
        {!!contact.email && <DetailBadge tone={taskTones.blue} icon="mail-outline" text={contact.email} />}
        {!!contact.phone && <DetailBadge tone={taskTones.teal} icon="call-outline" text={contact.phone} />}
      </DataRow>)}
      {!data.items.length && <EmptyState title="No current cart contacts" />}
      <Pagination data={data} onChange={setDetailPage} />
    </View>}
    {productId && section === "orders" && data && <View style={styles.panel}>
      <Text style={[styles.value, { color: taskTones.emerald.color }]}>{count(data.total)} product orders</Text>
      {data.items.map(order => <DataRow key={order._id} image={thumbnail} icon="receipt-outline" title={order.orderNumber}
        tone={taskTones.emerald}>
        {!!order.customerName && <DetailBadge tone={taskTones.blue} icon="person-outline" text={order.customerName} />}
        {order.lines.map((line, index) => <View key={line._id || index} style={styles.row}>
          <DetailBadge tone={taskTones.violet} icon="barcode-outline" text={line.sku || "Item"} />
          <DetailBadge tone={taskTones.amber} icon="layers-outline" text={`Qty: ${line.quantity}`} />
          <StatusBadge label="Item" status={line.status} />
        </View>)}
        <StatusBadge label="Order" status={order.status} />
      </DataRow>)}
      {!data.items.length && <EmptyState title="No orders for this product" />}
      <Pagination data={data} onChange={setDetailPage} />
    </View>}
  </>;
}

const styles = StyleSheet.create({
  productCard: { flexDirection: "row", alignItems: "center", gap: 12, padding: 12, borderRadius: 14, backgroundColor: colors.surface, borderLeftWidth: 3, borderLeftColor: taskTones.violet.color },
  photo: { width: 76, height: 76, borderRadius: 10 },
  productName: { fontSize: 14, fontWeight: "800", color: colors.ink, marginBottom: 5 },
  badge: { alignSelf: "flex-start", maxWidth: "100%", flexDirection: "row", alignItems: "center", gap: 5, borderRadius: 10, paddingHorizontal: 9, paddingVertical: 5 },
  panel: { ...portalPanel, padding: 14, gap: 10 },
  hero: { backgroundColor: "#f0e8ff", borderColor: "#e4d3ff" },
  heroHeading: { flexDirection: "row", alignItems: "center", gap: 9 },
  flex: { flex: 1 },
  refresh: { width: 44, height: 44, borderRadius: 12, alignItems: "center", justifyContent: "center", backgroundColor: colors.surface },
  dateFields: { flexDirection: "row", flexWrap: "wrap", gap: 10 },
  dateField: { flexGrow: 1, flexBasis: 130 },
  title: { color: colors.ink, fontSize: 22, fontWeight: "800" },
  value: { color: colors.ink, fontSize: 16, fontWeight: "800" },
  muted: { color: colors.muted, fontSize: 13 },
  row: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: 10 },
  metricLabel: { flexShrink: 1, fontSize: 12, fontWeight: "700" },
  statIcon: { width: 32, height: 32, borderRadius: 9, alignItems: "center", justifyContent: "center" },
  compactIcon: { width: 22, height: 22, borderRadius: 6 },
  metricValue: { fontSize: 20, fontWeight: "900" },
  compactStat: { flexGrow: 0, flexDirection: "row", alignItems: "center", maxWidth: "100%", padding: 5 },
  stat: { flexGrow: 1, borderWidth: 1, borderRadius: 12, padding: 10, gap: 5 },
});
