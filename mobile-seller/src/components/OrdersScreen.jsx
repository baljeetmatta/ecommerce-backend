import { useEffect, useState } from "react";
import { Image, Modal, ScrollView, StyleSheet, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { SafeAreaView } from "react-native-safe-area-context";
import { Text } from "@/components/Typography";
import { Button, DataRow, EmptyState, Field, Notice, SelectChips, SelectMenu } from "@/components/Ui";
import { earning, filterOrders, groupPendingItems, isPendingItem, orderItemThumbnail, orderPaymentMode } from "@/lib/business.mjs";
import { formatMoney, publicUrl } from "@/lib/api";
import { colors, portalPanel } from "@/theme";
import OrderIdentity from "@/components/OrderIdentity";
import OrderDetailsScreen from "@/screens/OrderDetailsScreen";

const fulfillmentTabs = [
  ["pending", "Current Pending Orders"],
  ["grouping", "Pending Item Grouping"],
  ["delivered", "Delivered Orders"],
];

const paymentOptionIcons = { all: "layers-outline", COD: "cash-outline", Online: "card-outline" };

const paymentOptionColors = {
  all: { color: "#5323a6", backgroundColor: "#eee4ff" },
  COD: { color: "#864100", backgroundColor: "#ffedcc" },
  Online: { color: "#056649", backgroundColor: "#dcf6ea" },
};

export default function OrdersScreen({ role, orders = [], returnsOnly = false, user, withAction, busy, onNavigate, onDetailChange, scrollToTop, initialStatus = "All", initialTab = "pending", initialOrderId = null }) {
  const [query, setQuery] = useState("");
  const [paymentMode, setPaymentMode] = useState("all");
  const [status, setStatus] = useState(initialStatus);
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [tab, setTab] = useState(initialTab);
  const [detailTab, setDetailTab] = useState("summary");
  const [selected, setSelected] = useState(initialOrderId);
  const sellerFulfillment = role === "seller" && !returnsOnly;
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
  const rows = filterOrders(tabOrders, { query, status: status === "open" ? "All" : status, returnsOnly, from, to })
    .filter(entry => status !== "open" || entry.items?.some(isPendingItem))
    .filter(entry => paymentMode === "all" || orderPaymentMode(entry) === paymentMode);
  const groups = sellerFulfillment && tab === "grouping" ? groupPendingItems(orders) : null;

  return (
    <View style={{ gap: 13 }}>
      <Text accessibilityRole="header" style={{ color: colors.ink, fontSize: 22, fontWeight: "800" }}>{returnsOnly ? (role === "seller" ? "Returns & Refunds" : "Returns & refunds") : "Orders"}</Text>
      {returnsOnly && role === "seller" && <Notice message="Admin manages return and refund processing. View each request and its latest update here." />}
      {sellerFulfillment && <SelectChips label="Fulfillment views" tabs options={initialTab === "all" ? [["all", "All Orders"], ...fulfillmentTabs] : fulfillmentTabs} value={tab} onChange={next => { setStatus("All"); setTab(next); }} />}
      {groups ? <>
        {groups.map(group => <DataRow key={group.key} title={group.name} subtitle={[group.sku, [...group.orders].join(", ")].filter(Boolean).join(" · ")} right={`Qty ${group.quantity}`} />)}
        {!groups.length && <EmptyState title="No pending items" />}
      </> : <>
        <View style={{ ...portalPanel, gap: 12, padding: 13 }}>
          <Field label="Search orders, products or customers" value={query} onChangeText={setQuery} />
          <SelectMenu label="Payment mode" value={paymentMode} options={[["all", "All"], ["COD", "COD"], ["Online", "Online / Prepaid"]]}
            onChange={setPaymentMode} optionColors={paymentOptionColors} optionIcons={paymentOptionIcons} icon="wallet-outline" />
          <SelectMenu label="Status" value={status} options={[["All", "All statuses"], ...(sellerFulfillment ? [["open", "Pending & processing"]] : []), ...[...new Set([...statuses, status])].filter(value => !["All", "open"].includes(value)).map(value => [value, value])]} onChange={setStatus} />
          {role === "seller" && <>
            <Field label="From (YYYY-MM-DD)" value={from} onChangeText={setFrom} autoCapitalize="none" />
            <Field label="To (YYYY-MM-DD)" value={to} onChangeText={setTo} autoCapitalize="none" />
          </>}
        </View>
        {rows.map(entry => {
          const items = entry.items || [];
          const visibleItems = returnsOnly ? items.filter(item => item.returnRequest?.status) : items;
          const itemSummary = (visibleItems.length ? visibleItems : items)
            .map(item => [item.name, returnsOnly ? item.returnRequest?.status : item.sellerStatus].filter(Boolean).join(" · ")).join(", ");
          const amount = role === "reseller" ? earning(entry) : items.reduce((sum, item) => sum + Number(item.price || 0) * Number(item.quantity || 1), 0);
          if (sellerFulfillment) return <View key={entry._id} style={styles.card}>
            <OrderIdentity order={entry} date={entry.createdAt ? new Date(entry.createdAt).toLocaleDateString("en-IN", { timeZone: "Asia/Kolkata" }) : ""} />
            {items.map((item, index) => {
              const thumbnail = orderItemThumbnail(item);
              const state = item.sellerStatus || entry.status || "Pending";
              const tone = ["Delivered", "Completed"].includes(state) ? styles.complete : ["Cancelled", "Returned", "RTO"].includes(state) ? styles.issue : styles.pending;
              return <View key={item._id || index} style={styles.item}>
                <View style={styles.thumbnail}>
                  {thumbnail ? <Image source={{ uri: publicUrl(thumbnail) }} style={styles.thumbnailImage} resizeMode="contain" /> :
                    <Ionicons name="cube-outline" size={20} color={colors.muted} />}
                </View>
                <View style={styles.grow}><Text style={styles.strong}>{item.name}</Text><Text style={styles.muted}>{[item.sku, `Qty ${item.quantity ?? 0}`, item.returnRequest?.status ? `Return ${item.returnRequest.status}` : item.returnWindowClosesAt && `Return window until ${new Date(item.returnWindowClosesAt).toLocaleDateString("en-IN", { timeZone: "Asia/Kolkata" })}`].filter(Boolean).join(" · ")}</Text></View>
                <Text style={[styles.badge, tone]}>{state}</Text>
              </View>;
            })}
            <View style={styles.row}><Text style={styles.muted}>Seller item total</Text><Text style={styles.strong}>{formatMoney(amount)}</Text></View>
            <Button title="View order" outline onPress={() => selectOrder(entry._id)} />
            <Button title="Manage fulfillment" outline onPress={() => selectOrder(entry._id, "fulfillment")} />
          </View>;
          return <View key={entry._id} style={styles.card}>
            <OrderIdentity order={entry} date={entry.createdAt ? new Date(entry.createdAt).toLocaleDateString("en-IN", { timeZone: "Asia/Kolkata" }) : ""} />
            <DataRow title={entry.status || "Pending"} subtitle={itemSummary} right={formatMoney(amount)} icon="receipt-outline" onPress={() => selectOrder(entry._id)} />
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
  badge: { paddingVertical: 4, paddingHorizontal: 7, borderRadius: 7, overflow: "hidden", fontSize: 11, fontWeight: "800" },
  complete: { color: colors.success, backgroundColor: colors.successSoft },
  issue: { color: colors.danger, backgroundColor: colors.dangerSoft },
  pending: { color: colors.pending, backgroundColor: colors.pendingSoft },
});
