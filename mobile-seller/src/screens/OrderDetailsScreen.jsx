import { Ionicons } from "@expo/vector-icons";
import { useState } from "react";
import { Linking, StyleSheet, View } from "react-native";
import { Text } from "@/components/Typography";
import { Button, DataRow, EmptyState, Field, Notice, SelectChips } from "@/components/Ui";
import { api, formatMoney, publicUrl } from "@/lib/api";
import { downloadPackingSlip, downloadPdf, shareOrderDocument } from "@/lib/files";
import { colors, portalPanel, taskTones } from "@/theme";
import { historyIcons, orderStatusAppearance, statusColors, statusTones } from "@/lib/orderAppearance";
import OrderIdentity from "@/components/OrderIdentity";
import SettlementDetails from "@/components/SettlementDetails";
import { isPendingItem, orderItemThumbnail } from "@/lib/business.mjs";

const statuses = [
  ["Pending", "Placed"], ["Accepted", "Confirmed"], ["Processing", "Processing"],
  ["Packed", "Packed"], ["Ready to Dispatch", "Ready to Ship"], ["Shipped", "Shipped"],
  ["Delivered", "Delivered"], ["Cancelled", "Cancelled"],
];
const detailTabs = [["summary", "Summary"], ["people", "Customer & seller"], ["fulfillment", "Fulfillment"], ["history", "Status history"]];
const detailTabIcons = { summary: "receipt-outline", people: "people-outline", fulfillment: "cube-outline", history: "time-outline" };
const detailTabColors = { summary: taskTones.violet, people: taskTones.blue, fulfillment: taskTones.teal, history: taskTones.amber };
const milestoneIcons = { Placed: "bag-handle-outline", Confirmed: "shield-checkmark-outline", Packed: "cube-outline", Shipped: "car-outline", Delivered: "checkmark-circle-outline" };
const shipmentDocuments = {
  label: ["pricetag-outline", taskTones.amber],
  invoice: ["receipt-outline", taskTones.violet],
  manifest: ["list-outline", taskTones.blue],
};

function StatusBadge({ label, status, icon, tone }) {
  const appearance = orderStatusAppearance(status);
  const color = tone || appearance.tone;
  return <View style={[styles.stage, color]}>
    <Ionicons name={icon || appearance.icon} size={14} color={color.color} />
    <Text style={[styles.stageText, { color: color.color }]}>{label || status}</Text>
  </View>;
}

function historyTone(status, activity = "") {
  if (/\bcancell?ation\b|\bcancell?ed\b/i.test(activity)) return "issue";
  if (/\bawb assigned\b/i.test(activity)) return "shipped";
  return statusTones[status] || statusTones[activity] || "packed";
}
const summaryColors = {
  Subtotal: "#194e9d",
  Shipping: "#217a4a",
  Total: "#60278d",
  "Payment Method": "#864100",
};
const dateText = value => value ? new Date(value).toLocaleString("en-IN") : "";
const join = values => values.filter(Boolean).join(" · ");
const today = () => {
  const now = new Date();
  return [now.getFullYear(), now.getMonth() + 1, now.getDate()].map(value => String(value).padStart(2, "0")).join("-");
};
const productId = item => item.product?._id || item.product;
const itemKey = (item, index) => item._id || `${productId(item)}:${item.sku || ""}:${index}`;

export default function OrderDetailsScreen({ role, order, user, withAction, busy, onBack, returnsOnly, onNavigate, initialTab = "summary" }) {
  const [tab, setTab] = useState(initialTab);
  const [edit, setEdit] = useState(null);
  const [courier, setCourier] = useState({ courierName: order.shipping?.courierName || "", trackingId: order.shipping?.awbCode || "", trackingUrl: order.shipping?.trackingUrl || "" });
  const [settlement, setSettlement] = useState(null);
  const [error, setError] = useState("");
  const [downloading, setDownloading] = useState(null);
  const [downloadError, setDownloadError] = useState("");
  const [downloadNotice, setDownloadNotice] = useState("");
  const seller = role === "seller";
  const shipping = order.shipping || {};
  const shiprocket = user?.shippingMode === "shiprocket";
  const items = order.items || [];
  const itemStatuses = [...new Set(items.map(item => item.sellerStatus || order.status).filter(Boolean))];
  const displayOrderStatus = seller && itemStatuses.length === 1 ? itemStatuses[0] : order.status;
  const ready = items.length > 0 && items.every(item => item.sellerStatus === "Ready to Dispatch");
  const manual = Boolean(shipping.awbCode && shipping.syncStatus === "Manual courier details added");
  const courierEditable = !shiprocket && (ready || (manual && items.some(isPendingItem) && items.every(item => item.sellerStatus === "Shipped")));
  const address = order.address || order.shippingAddress || {};
  const returningItems = items.filter(item => item.returnRequest?.status);
  const shownItems = returnsOnly && returningItems.length ? returningItems : items;
  const subtotal = items.reduce((sum, item) => sum + Number(item.price || 0) * Number(item.quantity || 0), 0);
  const run = async (action, message) => {
    setError("");
    try {
      return message ? await withAction(action, message) : await action();
    } catch (failure) {
      setError(failure.message || "Unable to complete this action.");
      return undefined;
    }
  };
  const openLink = url => run(async () => {
    if (!/^https?:\/\//i.test(url || "")) throw new Error("This link is unavailable.");
    await Linking.openURL(url);
  });
  const saveDocument = async (kind, download) => {
    setDownloading(kind);
    setDownloadError("");
    setDownloadNotice("");
    try {
      const message = await download();
      if (message) setDownloadNotice(message);
    } catch (failure) {
      setDownloadError(failure.message || "Unable to download the document.");
    } finally {
      setDownloading(null);
    }
  };
  const saveStatus = async item => {
    const id = productId(item);
    const result = await run(() => api.updateSellerOrderItem(order._id, id, {
      status: edit.status,
      note: edit.note.trim(),
      ...(shiprocket ? {} : { statusDate: edit.date }),
    }), "Item status updated.");
    if (result) setEdit(null);
  };

  const milestones = [
    ["Placed", ["Pending", "Placed"]], ["Confirmed", ["Accepted", "Confirmed", "Processing"]],
    ["Packed", ["Packed", "Ready to Dispatch", "Ready to Ship"]], ["Shipped", ["Shipped", "Out for Delivery"]],
    ["Delivered", ["Delivered", "Completed"]],
  ];
  const rank = status => milestones.findIndex(([, values]) => values.includes(status));
  const timeline = [...(order.timeline || [])].sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
  const trackingEvents = shipping.trackingEvents || [];
  const reached = Math.max(0, rank(order.status), ...items.map(item => rank(item.sellerStatus)), ...timeline.map(event => rank(event.status)));
  const trackingDetails = <>
    {timeline.map((event, index) => {
      const tone = historyTone(event.status, event.title);
      return <DataRow key={event._id || index} title={event.title || event.status || "Status update"}
        subtitle={join([dateText(event.createdAt), event.comment, event.details])}
        icon={historyIcons[tone] || "time-outline"} tone={statusColors[tone]} titleStyle={{ color: statusColors[tone].color }} />;
    })}
    {trackingEvents.map((event, index) => {
      const tone = historyTone(event.status, event.activity);
      return <DataRow key={index} title={event.activity || event.status || "Tracking update"}
        subtitle={join([event.date, event.location])}
        icon={historyIcons[tone] || "navigate-outline"} tone={statusColors[tone]} titleStyle={{ color: statusColors[tone].color }} />;
    })}
    {!timeline.length && !trackingEvents.length && <EmptyState title="No tracking updates yet" />}
  </>;
  const delivered = items.length ? items.every(item => rank(item.sellerStatus || order.status) === 4) : rank(order.status) === 4;
  const shippingAmount = Number(shipping.amount || order.shippingTotal || 0);
  const tax = Number(order.taxTotal || 0);
  const discount = Number(order.discountTotal || order.discount || 0);
  const customerCod = order.codChargePaidBy === "customer" ? Number(order.codCharge || 0) : 0;
  const deliveryAddress = [address.shippingAddress || address.billingAddress || address.line1 || address.address, address.city, address.state, address.postalCode || address.pinCode, address.country].filter(Boolean).join(", ");
  const totals = [
    ["Subtotal", formatMoney(order.subtotal ?? subtotal)],
    ...(order.status === "Cancelled" ? [] : [["Shipping", shippingAmount ? formatMoney(shippingAmount) : "FREE"]]),
    ...(tax > 0 ? [["GST", formatMoney(tax)]] : []),
    ...(customerCod > 0 ? [["COD charges", formatMoney(customerCod)]] : []),
    ...(discount > 0 ? [["Discount", `− ${formatMoney(discount)}`]] : []),
    ["Total", formatMoney(order.grandTotal)],
    ["Payment Method", order.payment?.methodName || order.payment?.provider || order.paymentMethod || order.paymentStatus || "—"],
  ];
  const cancelled = order.status === "Cancelled" || (items.length > 0 && items.every(item => item.sellerStatus === "Cancelled"));
  return <View style={styles.stack}>
    <Button title={returnsOnly ? "Back to returns" : "Back to orders"} icon="arrow-back-outline" tone={taskTones.violet} outline onPress={onBack} />
    <View style={styles.panel}>
      <Text accessibilityRole="header" style={styles.title}>{seller && !returnsOnly ? "Order Tracking" : "Order details"}</Text>
      <OrderIdentity order={order} date={order.createdAt ? `Placed on ${dateText(order.createdAt)}` : ""} />
      <View style={styles.milestones}>
        {[["Order", displayOrderStatus], ["Payment", order.paymentStatus]].map(([label, status]) =>
          status ? <StatusBadge key={label} label={`${label}: ${status}`} status={status} icon={label === "Payment" ? "wallet-outline" : undefined} /> : null)}
      </View>
    </View>
    <Notice message={error} error />
    {seller && !returnsOnly && <SelectChips label="Order details" options={detailTabs} value={tab} onChange={setTab} optionIcons={detailTabIcons} optionColors={detailTabColors} tabs />}
    {tab === "summary" && <>
      {seller && !returnsOnly && <>
        <View style={styles.panel}>
          <Text style={styles.muted}>Estimated Delivery</Text>
          <Text style={styles.title}>{cancelled ? "Cancelled" : delivered ? "Delivered" : shipping.estimatedDelivery ? dateText(shipping.estimatedDelivery) : "On the way"}</Text>
          <View style={styles.milestones}>
            {milestones.map(([label], index) => <StatusBadge key={label} label={label} status={label} icon={milestoneIcons[label]} tone={!cancelled && index <= reached ? undefined : { color: colors.muted, backgroundColor: colors.imageSurface }} />)}
          </View>
          {!!(shipping.courierName || shipping.awbCode || order.fulfillment?.carrier || order.fulfillment?.trackingNumber) && <DataRow title={shipping.courierName || order.fulfillment?.carrier || "Delivery partner"} subtitle={shipping.awbCode || order.fulfillment?.trackingNumber || "Awaiting assignment"} icon="car-outline" tone={taskTones.teal} />}
          {!!(order.fulfillment?.packingSlipUrl || shipping.labelUrl) && <Button title="Open packaging slip" icon="document-text-outline" tone={taskTones.amber} outline onPress={() => openLink(publicUrl(order.fulfillment?.packingSlipUrl || shipping.labelUrl))} />}
        </View>
        <View style={styles.panel}>
          <Text accessibilityRole="header" style={styles.sectionTitle}>Tracking Details</Text>
          {milestones.map(([label], index) => {
            const event = timeline.find(entry => rank(entry.status) === index);
            const timestamp = event?.createdAt || (index === 0 ? order.createdAt : null);
            return <DataRow key={label} title={label}
              status={timestamp ? undefined : index <= reached ? "Completed" : "Pending"}
              subtitle={join([timestamp && dateText(timestamp), event?.comment || event?.details])}
              icon={milestoneIcons[label]} tone={index <= reached ? orderStatusAppearance(label).tone : undefined} />;
          })}
          {trackingDetails}
        </View>
        <Text style={styles.sectionTitle}>Order Summary</Text>
      </>}
      {shownItems.map((item, index) => {
        const request = item.returnRequest;
        const thumbnail = orderItemThumbnail(item);
        return <View key={itemKey(item, index)} style={{ gap: 8 }}>
          <DataRow title={item.name || item.productDetails?.name || "Product"} image={thumbnail ? publicUrl(thumbnail) : undefined} subtitle={join([item.sku, `Qty ${item.quantity}`])} status={item.sellerStatus || order.status} statusStyle={[styles.itemStatus, orderStatusAppearance(item.sellerStatus || order.status).tone]} right={formatMoney(Number(item.price || 0) * Number(item.quantity || 0))} />
          {request?.status && <>
            <DataRow title="Return / Refund" status={request.status} subtitle={join([request.reason, dateText(request.requestedAt)])} icon="return-down-back-outline" tone={orderStatusAppearance(request.status).tone} />
            {!!request.comments && <Text>{request.comments}</Text>}
            {!!request.reviewNote && <Text>Admin update: {request.reviewNote}</Text>}
            {!!request.pickupDate && <Text>Pickup: {dateText(request.pickupDate)}</Text>}
            {!!request.receivedAt && <Text>Received: {dateText(request.receivedAt)}</Text>}
            {(request.evidence || request.images || []).map((entry, evidenceIndex) => {
              const url = typeof entry === "string" ? entry : entry.url;
              return url ? <Button key={`${url}:${evidenceIndex}`} title={entry.category || `View return evidence ${evidenceIndex + 1}`} icon={entry.type === "video" || /video/i.test(entry.category || "") ? "videocam-outline" : "attach-outline"} tone={taskTones.violet} outline onPress={() => openLink(url)} /> : null;
            })}
            {!!request.returnShipment?.trackingUrl && <Button title="Track return shipment" icon="location-outline" tone={taskTones.teal} outline onPress={() => openLink(request.returnShipment.trackingUrl)} />}
          </>}
        </View>;
      })}
      {!returnsOnly && seller && <>
        <View style={styles.panel}>
          {totals.map(([label, value]) => {
            const color = summaryColors[label];
            return <View key={label} style={styles.summaryRow}>
              <Text style={[styles.muted, color && { color }]}>{label}</Text>
              <Text style={[styles.strong, color && { color }]}>{value}</Text>
            </View>;
          })}
        </View>
        <View style={styles.panel}>
          <Text style={styles.sectionTitle}>Delivery Address</Text>
          <Text style={styles.strong}>{order.customer?.name || address.name || "Customer"}</Text>
          <Text style={styles.muted}>{deliveryAddress || "Address unavailable"}</Text>
          {!!(order.customer?.phone || address.phone) && <Text style={styles.muted}>{order.customer?.phone || address.phone}</Text>}
          {!!deliveryAddress && <Button title="View on Map" icon="location-outline" outline onPress={() => openLink(`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(deliveryAddress)}`)} />}
        </View>
      </>}
      {returnsOnly && seller && <DataRow title={order.customer?.name || address.name || "Customer"} subtitle={join([order.customer?.email || address.email, order.customer?.phone || address.phone])} icon="person-outline" tone={taskTones.blue} />}
      {!!shipping.trackingUrl && <Button title="Track delivery" icon="location-outline" tone={taskTones.blue} outline onPress={() => openLink(shipping.trackingUrl)} />}
    </>}
    {tab === "people" && <>
      <DataRow title={order.customer?.name || address.name || "Customer"} subtitle={join([order.customer?.email || address.email, order.customer?.phone || address.phone])} icon="person-outline" tone={taskTones.blue} />
      <Text>{join([address.shippingAddress || address.billingAddress || address.address, address.city, address.state, address.postalCode || address.pinCode]) || "No shipping address available."}</Text>
      <DataRow title={user.companyName || user.name || "Seller"} subtitle={join([user.sellerNumber, user.email, user.mobile])} icon="storefront-outline" tone={taskTones.emerald} />
      <Text>{join([user.address, user.city, user.state, user.pinCode])}</Text>
    </>}
    {tab === "fulfillment" && <>
      {items.map((item, index) => {
        const key = itemKey(item, index);
        const current = item.sellerStatus || "Pending";
        const choices = statuses.filter(([status]) => status !== "Shipped" || !!shipping.awbCode);
        const ambiguous = items.filter(entry => productId(entry) === productId(item)).length > 1;
        const canEdit = !ambiguous && !["Completed", "Cancelled", "Returned"].includes(current) && !item.returnRequest?.status;
        const canSettle = !ambiguous && ["Delivered", "Completed"].includes(current) && (!item.returnRequest?.status || item.returnRequest.status === "Rejected");
        return <View key={key} style={{ gap: 8 }}>
          <DataRow title={item.name} image={orderItemThumbnail(item) && publicUrl(orderItemThumbnail(item))} subtitle={item.sku} icon="cube-outline" tone={orderStatusAppearance(current).tone} status={current} statusStyle={[styles.itemStatus, orderStatusAppearance(current).tone]} />
          {ambiguous && <Notice warning message="This order has multiple variants of the same product. Contact support for item-level updates or settlement." />}
          {canEdit && edit?.key !== key && <Button title="Change item status" icon="swap-horizontal-outline" tone={taskTones.blue} outline disabled={busy} onPress={() => setEdit({ key, status: current, note: "", date: today() })} />}
          {canEdit && edit?.key === key && <>
            <SelectChips label="New status" options={choices} value={edit.status} onChange={status => setEdit(currentEdit => ({ ...currentEdit, status }))} />
            {!shiprocket && <Field label="Status date (YYYY-MM-DD)" value={edit.date} onChangeText={date => setEdit(currentEdit => ({ ...currentEdit, date }))} />}
            <Field label="Verification note" value={edit.note} onChangeText={note => setEdit(currentEdit => ({ ...currentEdit, note }))} multiline />
            <Button title="Save status" icon="checkmark-outline" color={taskTones.emerald.color} loading={busy} disabled={edit.status === current || !choices.some(([value]) => value === edit.status) || !edit.note.trim() || (!shiprocket && !/^\d{4}-\d{2}-\d{2}$/.test(edit.date))} onPress={() => saveStatus(item)} />
            <Button title="Cancel status change" icon="close-outline" tone={taskTones.rose} outline disabled={busy} onPress={() => setEdit(null)} />
          </>}
          {canSettle && <Button title="View settlement" icon="wallet-outline" tone={taskTones.emerald} outline loading={busy} onPress={async () => {
            const result = item.settlement?.settledAt ? { payout: item.settlement } : await run(() => api.settle(order._id, item.product?._id || item.product), "Settlement refreshed.");
            if (result) setSettlement({ item, data: { ...result.payout, returnWindowClosesAt: result.returnWindowClosesAt || result.payout?.returnWindowClosesAt } });
          }} />}

        </View>;
      })}
      {(shipping.awbCode || shipping.trackingUrl || (shiprocket && (ready || shipping.shipmentId))) && <View style={styles.panel}>
        <Text accessibilityRole="header" style={styles.sectionTitle}>Shipment tracking</Text>
        {shipping.awbCode && <DataRow title={shipping.courierName || "Courier"} subtitle={shipping.awbCode} status={shipping.currentStatus || shipping.syncStatus} icon="car-outline" tone={taskTones.teal} />}
        {shiprocket && ready && !shipping.shipmentId && <Button title="Dispatch with ShipRocket" icon="car-outline" color={taskTones.teal.color} loading={busy} onPress={() => run(() => api.dispatch(order._id), "Shipment created.")} />}
        {shiprocket && !!shipping.shipmentId && <Button title="Refresh tracking" icon="refresh-outline" tone={taskTones.teal} outline loading={busy} onPress={() => run(() => api.shipmentStatus(order._id), "Tracking refreshed.")} />}
        {!!shipping.trackingUrl && <Button title="Track delivery" icon="location-outline" tone={taskTones.blue} outline onPress={() => openLink(shipping.trackingUrl)} />}
      </View>}
      <View style={styles.panel}>
        <Text accessibilityRole="header" style={styles.sectionTitle}>Order documents</Text>
        {!order.invoiceNumber && ready && <Button title="Generate invoice" icon="receipt-outline" tone={taskTones.violet} outline loading={busy} onPress={() => run(() => api.invoice(order._id), "Invoice generated.")} />}
        {!!order.invoiceNumber && <Button title="Share invoice" icon="share-social-outline" tone={taskTones.violet} outline onPress={() => run(() => shareOrderDocument(order, user, "invoice"))} />}
        <Button title="Download packing slip" outline icon="download-outline" tone={taskTones.amber} loading={downloading === "packing-slip"}
          disabled={busy || Boolean(downloading)} onPress={() => saveDocument("packing-slip", () => downloadPackingSlip(order, user))} />
        {shiprocket && !!shipping.shipmentId && Object.entries(shipmentDocuments).map(([kind, [icon, tone]]) =>
          <Button key={kind} title={`Download ShipRocket ${kind}`} outline icon={icon} tone={tone} loading={downloading === kind} disabled={busy || Boolean(downloading)}
            onPress={() => saveDocument(kind, async () => downloadPdf(await api.shipmentDocument(order._id, kind)))} />)}
        <Notice message={downloadNotice} icon="checkmark-circle-outline" />
        <Notice message={downloadError} icon="alert-circle-outline" error />
      </View>
      {courierEditable && <>
        {[["courierName", "Courier name"], ["trackingId", "Tracking ID"], ["trackingUrl", "Tracking URL"]].map(([key, label]) => <Field key={key} label={label} value={courier[key]} onChangeText={value => setCourier(current => ({ ...current, [key]: value }))} />)}
        <Button title={manual ? "Update courier details" : "Save courier and mark shipped"} loading={busy} disabled={!courier.courierName.trim() || !courier.trackingId.trim() || !/^https?:\/\/\S+$/i.test(courier.trackingUrl.trim())} onPress={() => run(() => api.manualCourier(order._id, courier), "Courier saved.")} />
      </>}
    </>}
    {(tab === "history" || !seller) && trackingDetails}
    <Button title="Get order support" icon="headset-outline" tone={taskTones.rose} outline onPress={() => onNavigate("support")} />
    {settlement && <SettlementDetails order={order} item={settlement.item} settlement={settlement.data} sellerShippingMode={user?.shippingMode} onClose={() => setSettlement(null)} />}
  </View>;
}


const styles = StyleSheet.create({
  stack: { gap: 13 },
  panel: { ...portalPanel, padding: 13, gap: 8 },
  title: { color: colors.ink, fontSize: 22, fontWeight: "900" },
  sectionTitle: { color: colors.ink, fontSize: 17, fontWeight: "800" },
  strong: { color: colors.ink, fontWeight: "800" },
  muted: { color: colors.muted, fontSize: 13 },
  summaryRow: { flexDirection: "row", flexWrap: "wrap", justifyContent: "space-between", gap: 8 },
  milestones: { flexDirection: "row", flexWrap: "wrap", gap: 6 },
  stage: { flexDirection: "row", alignItems: "center", gap: 5, padding: 7, borderRadius: 8, maxWidth: "100%" },
  stageText: { flexShrink: 1, fontSize: 12, fontWeight: "800" },
  itemStatus: { alignSelf: "flex-start", borderRadius: 7, overflow: "hidden", paddingHorizontal: 7, paddingVertical: 3, fontSize: 12, fontWeight: "800" },
});
