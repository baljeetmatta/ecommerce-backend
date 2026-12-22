import { useEffect, useMemo, useState } from "react";
import { Image, Modal, ScrollView, StyleSheet, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { SafeAreaView } from "react-native-safe-area-context";
import { Text } from "@/components/Typography";
import { Button, DataRow, EmptyState, Field, Notice, SelectChips, SelectMenu } from "@/components/Ui";
import { earning, filterOrders, groupPendingItems, isPendingItem, orderItemThumbnail, orderPaymentMode } from "@/lib/business.mjs";
import { formatMoney, publicUrl } from "@/lib/api";
import { colors, portalPanel, taskTones } from "@/theme";
import { orderStatusAppearance } from "@/lib/orderAppearance";
import OrderIdentity from "@/components/OrderIdentity";
import OrderDetailsScreen from "@/screens/OrderDetailsScreen";

const fulfillmentTabs = [
  ["pending", "Current Pending Orders"],
  ["grouping", "Pending Item Grouping"],
  ["delivered", "Delivered Orders"],
];

const fulfillmentIcons = { all: "layers-outline", pending: "hourglass-outline", grouping: "cube-outline", delivered: "checkmark-circle-outline" };
const fulfillmentColors = { all: taskTones.violet, pending: taskTones.amber, grouping: taskTones.blue, delivered: taskTones.emerald };

const paymentOptionIcons = { all: "layers-outline", COD: "cash-outline", Online: "card-outline" };

const paymentOptionColors = {
  all: { color: "#5323a6", backgroundColor: "#eee4ff" },
  COD: { color: "#864100", backgroundColor: "#ffedcc" },
  Online: { color: "#056649", backgroundColor: "#dcf6ea" },
};

export default function OrdersScreen({ role, orders: sourceOrders = [], products = [], returnsOnly = false, user, withAction, busy, onNavigate, onDetailChange, scrollToTop, initialStatus = "All", initialTab = "pending", initialOrderId = null }) {
  const [query, setQuery] = useState("");
  const [paymentMode, setPaymentMode] = useState("all");
  const [status, setStatus] = useState(initialStatus);
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [tab, setTab] = useState(initialTab);
  const [detailTab, setDetailTab] = useState("summary");
  const [selected, setSelected] = useState(initialOrderId);
  const sellerFulfillment = role === "seller" && !returnsOnly;
  const orders = useMemo(() => {
    const catalog = new Map(products.map(product => [product._id, product]));
    return sourceOrders.map(entry => ({
      ...entry,
      items: (entry.items || []).map(item => {
        const product = catalog.get(item.product?._id || item.product);
        return product && !orderItemThumbnail(item) ? { ...item, mainImage: orderItemThumbnail(product) } : item;
      }),
    }));
  }, [sourceOrders, products]);
  const order = orders.find(entry => entry._id === selected);
  const selectOrder = (id, nextDetailTab = "summary") => {
    setDetailTab(nextDetailTab);
    setSelected(id);
    onDetailChange?.(id ? () => selectOrder(null) : null);
    if (!sellerFulfillment) scrollToTop?.();
  };
  useEffect(() => {
    if (order && initialOrderId) onDetailChange?.(() => selectOrder(null));
  }, [initialOrderId]);
  if (order && !sellerFulfillment) {
    return <OrderDetailsScreen key={order._id} {...{ role, order, user, withAction, busy, returnsOnly, onNavigate }} initialTab={detailTab} onBack={() => selectOrder(null)} />;
  }

  const tabOrders = sellerFulfillment && ["pending", "delivered"].includes(tab) ? orders.filter(entry => {
    const delivered = entry.items?.length > 0 && entry.items.every(item => !isPendingItem(item));
    return tab === "delivered" ? delivered : !delivered;
  }) : orders;
  const statuses = [...new Set(tabOrders.flatMap(entry => returnsOnly
    ? (entry.items || []).map(item => item.returnRequest?.status)
    : [entry.status, ...(entry.items || []).map(item => item.sellerStatus)]).filter(Boolean))];
  const statusOptions = [
    ["All", "All statuses"],
    ...(sellerFulfillment ? [["open", "Pending & processing"]] : []),
    ...[...new Set([...statuses, status])].filter(value => !["All", "open"].includes(value)).map(value => [value, value]),
  ];
  const statusAppearance = statusOptions.map(([key]) => [key, orderStatusAppearance(key)]);
  const rows = filterOrders(tabOrders, { query, status: status === "open" ? "All" : status, returnsOnly, from, to })
    .filter(entry => status !== "open" || entry.items?.some(isPendingItem))
    .filter(entry => paymentMode === "all" || orderPaymentMode(entry) === paymentMode);
  const groups = sellerFulfillment && tab === "grouping" ? groupPendingItems(orders) : null;

  return (
    <View style={{ gap: 13 }}>
      <Text accessibilityRole="header" style={{ color: colors.ink, fontSize: 22, fontWeight: "800" }}>{returnsOnly ? (role === "seller" ? "Returns & Refunds" : "Returns & refunds") : "Orders"}</Text>
      {returnsOnly && role === "seller" && <Notice message="Admin manages return and refund processing. View each request and its latest update here." />}
      {sellerFulfillment && <SelectChips label="Fulfillment views" tabs optionIcons={fulfillmentIcons} optionColors={fulfillmentColors} options={initialTab === "all" ? [["all", "All Orders"], ...fulfillmentTabs] : fulfillmentTabs} value={tab} onChange={next => { setStatus("All"); setTab(next); }} />}
      {groups ? <>
        {groups.map(group => <DataRow key={group.key} image={group.thumbnail && publicUrl(group.thumbnail)} title={group.name} subtitle={[group.sku, [...group.orders].join(", ")].filter(Boolean).join(" · ")} right={`Qty ${group.quantity}`} />)}
        {!groups.length && <EmptyState title="No pending items" />}
      </> : <>
        <View style={{ ...portalPanel, gap: 12, padding: 13 }}>
          <Field label="Search orders, products or customers" icon="search-outline" value={query} onChangeText={setQuery} />
          <SelectMenu label="Payment mode" value={paymentMode} options={[["all", "All"], ["COD", "COD"], ["Online", "Online / Prepaid"]]}
            onChange={setPaymentMode} optionColors={paymentOptionColors} optionIcons={paymentOptionIcons} icon="wallet-outline" />
          <SelectMenu label="Status" value={status} options={statusOptions} onChange={setStatus} icon="filter-outline"
            optionColors={Object.fromEntries(statusAppearance.map(([key, visual]) => [key, visual.tone]))}
            optionIcons={Object.fromEntries(statusAppearance.map(([key, visual]) => [key, key === "All" ? "layers-outline" : visual.icon]))} />
          {role === "seller" && <>
            <Field label="From (YYYY-MM-DD)" icon="calendar-outline" value={from} onChangeText={setFrom} autoCapitalize="none" />
            <Field label="To (YYYY-MM-DD)" icon="calendar-outline" value={to} onChangeText={setTo} autoCapitalize="none" />
          </>}
        </View>
        {rows.map(entry => {
          const items = entry.items || [];
          const visibleItems = returnsOnly ? items.filter(item => item.returnRequest?.status) : items;
          const orderStatus = entry.status || "Pending";
          const appearance = orderStatusAppearance(orderStatus);
          const amount = role === "reseller" ? earning(entry) : items.reduce((sum, item) => sum + Number(item.price || 0) * Number(item.quantity || 1), 0);
          if (sellerFulfillment) return <View key={entry._id} style={styles.card}>
            <OrderIdentity order={entry} date={entry.createdAt ? new Date(entry.createdAt).toLocaleDateString("en-IN", { timeZone: "Asia/Kolkata" }) : ""} />
            {items.map((item, index) => {
              const thumbnail = orderItemThumbnail(item);
              const state = item.sellerStatus || entry.status || "Pending";
              const visual = orderStatusAppearance(state);
              const returnStatus = item.returnRequest?.status;
              const returnTone = orderStatusAppearance(returnStatus).tone;
              return <View key={item._id || index} style={styles.item}>
                <View style={styles.thumbnail}>
                  {thumbnail ? <Image source={{ uri: publicUrl(thumbnail) }} style={styles.thumbnailImage} resizeMode="contain" /> :
                    <Ionicons name="cube-outline" size={20} color={taskTones.violet.color} />}
                </View>
                <View style={styles.grow}><Text style={styles.strong}>{item.name}</Text><Text style={styles.muted}>{[item.sku, `Qty ${item.quantity ?? 0}`, !returnStatus && item.returnWindowClosesAt && `Return window until ${new Date(item.returnWindowClosesAt).toLocaleDateString("en-IN", { timeZone: "Asia/Kolkata" })}`].filter(Boolean).join(" · ")}</Text>
                  <View style={styles.itemStatuses}>
                    <View style={[styles.statusTag, visual.tone]}>
                      <Ionicons name={visual.icon} size={14} color={visual.tone.color} />
                      <Text style={[styles.badge, { color: visual.tone.color }]}>{state}</Text>
                    </View>
                    {!!returnStatus && <View style={[styles.statusTag, returnTone]}>
                      <Ionicons name="return-down-back-outline" size={14} color={returnTone.color} />
                      <Text style={[styles.badge, { color: returnTone.color }]}>Return {returnStatus}</Text>
                    </View>}
                  </View>
                </View>
              </View>;
            })}
            <View style={styles.row}><Text style={styles.muted}>Seller item total</Text><Text style={styles.strong}>{formatMoney(amount)}</Text></View>
            <Button title="View order" icon="eye-outline" tone={taskTones.blue} outline onPress={() => selectOrder(entry._id)} />
            <Button title="Manage fulfillment" icon="cube-outline" tone={taskTones.teal} outline onPress={() => selectOrder(entry._id, "fulfillment")} />
          </View>;
          return <View key={entry._id} style={styles.card}>
            <OrderIdentity order={entry} date={entry.createdAt ? new Date(entry.createdAt).toLocaleDateString("en-IN", { timeZone: "Asia/Kolkata" }) : ""} />
            <DataRow title={orderStatus} titleStyle={{ color: appearance.tone.color }} right={formatMoney(amount)}
              {...appearance} onPress={() => selectOrder(entry._id)} />
            {(visibleItems.length ? visibleItems : items).map((item, index) => {
              const photo = orderItemThumbnail(item);
              const state = returnsOnly ? item.returnRequest?.status : item.sellerStatus;
              return <DataRow key={item._id || index} title={item.name || "Product"} status={state}
                image={photo && publicUrl(photo)} tone={orderStatusAppearance(state || orderStatus).tone}
                onPress={() => selectOrder(entry._id)} />;
            })}
          </View>;
        })}
        {!rows.length && <EmptyState title={returnsOnly ? "No matching returns" : "No matching orders"} />}
      </>}
      {sellerFulfillment && <Modal visible={Boolean(order)} animationType="slide" presentationStyle="fullScreen" onRequestClose={() => selectOrder(null)}>
        {order && <SafeAreaView style={styles.detailPage}>
          <ScrollView key={order._id} contentContainerStyle={styles.detailContent} keyboardShouldPersistTaps="handled">
            <OrderDetailsScreen key={order._id} {...{ role, order, user, withAction, busy, returnsOnly }} initialTab={detailTab}
              onBack={() => selectOrder(null)} onNavigate={(...args) => {
                selectOrder(null);
                onNavigate(...args);
              }} />
          </ScrollView>
        </SafeAreaView>}
      </Modal>}
    </View>
  );
}


const styles = StyleSheet.create({
  detailPage: { flex: 1, backgroundColor: colors.canvas },
  detailContent: { padding: 16 },
  card: { ...portalPanel, padding: 13, gap: 11 },
  row: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: 8 },
  item: { flexDirection: "row", alignItems: "center", gap: 8, borderTopWidth: 1, borderColor: colors.line, paddingTop: 8 },
  thumbnail: { width: 44, height: 44, borderRadius: 8, overflow: "hidden", alignItems: "center", justifyContent: "center", backgroundColor: colors.canvas },
  thumbnailImage: { width: "100%", height: "100%" },
  grow: { flex: 1, gap: 4 },
  strong: { color: colors.ink, fontWeight: "800" },
  muted: { color: colors.muted, fontSize: 12 },
  itemStatuses: { flexDirection: "row", flexWrap: "wrap", gap: 5, marginTop: 5 },
  statusTag: { flexDirection: "row", alignItems: "center", gap: 4, borderRadius: 7, paddingHorizontal: 6, maxWidth: "100%" },
  badge: { flexShrink: 1, paddingVertical: 4, fontSize: 11, fontWeight: "800" },
});
