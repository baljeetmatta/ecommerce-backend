import { useState } from "react";
import { Linking, StyleSheet, View } from "react-native";
import { Text } from "@/components/Typography";
import { Button, DataRow, EmptyState, Field, Notice, SelectChips } from "@/components/Ui";
import { api, formatMoney, publicUrl } from "@/lib/api";
import { downloadPdf, shareOrderDocument } from "@/lib/files";
import { colors, portalPanel } from "@/theme";
import OrderIdentity from "@/components/OrderIdentity";
import SettlementDetails from "@/components/SettlementDetails";
import { isPendingItem } from "@/lib/business.mjs";

const statuses = [
  ["Pending", "Placed"], ["Accepted", "Confirmed"], ["Processing", "Processing"],
  ["Packed", "Packed"], ["Ready to Dispatch", "Ready to Ship"], ["Shipped", "Shipped"],
  ["Delivered", "Delivered"], ["Cancelled", "Cancelled"],
];
const detailTabs = [["summary", "Summary"], ["people", "Customer & seller"], ["fulfillment", "Fulfillment"], ["history", "Status history"]];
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
  const saveShipmentDocument = async kind => {
    setDownloading(kind);
    setDownloadError("");
    setDownloadNotice("");
    try {
      const message = await downloadPdf(await api.shipmentDocument(order._id, kind));
      if (message) setDownloadNotice(message);
    } catch (failure) {
      setDownloadError(failure.message || `Unable to download the ShipRocket ${kind}.`);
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
  const reached = Math.max(0, rank(order.status), ...items.map(item => rank(item.sellerStatus)), ...(order.timeline || []).map(event => rank(event.status)));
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
    <Button title={returnsOnly ? "Back to returns" : "Back to orders"} outline onPress={onBack} />
    <View style={styles.panel}>
      <Text accessibilityRole="header" style={styles.title}>{seller && !returnsOnly ? "Order Tracking" : "Order details"}</Text>
      <OrderIdentity order={order} date={order.createdAt ? `Placed on ${dateText(order.createdAt)}` : ""} />
      <Text style={styles.muted}>{join([order.status, order.paymentStatus])}</Text>
    </View>
    <Notice message={error} error />
    {seller && !returnsOnly && <SelectChips label="Order details" options={detailTabs} value={tab} onChange={setTab} tabs />}
    {tab === "summary" && <>
      {seller && !returnsOnly && <>
        <View style={styles.panel}>
          <Text style={styles.muted}>Estimated Delivery</Text>
          <Text style={styles.title}>{cancelled ? "Cancelled" : delivered ? "Delivered" : shipping.estimatedDelivery ? dateText(shipping.estimatedDelivery) : "On the way"}</Text>
          <View style={styles.milestones}>
            {milestones.map(([label], index) => <Text key={label} style={[styles.stage, !cancelled && index <= reached && styles.stageComplete]}>{label}</Text>)}
          </View>
          {!!(shipping.courierName || shipping.awbCode || order.fulfillment?.carrier || order.fulfillment?.trackingNumber) && <DataRow title={shipping.courierName || order.fulfillment?.carrier || "Delivery partner"} subtitle={shipping.awbCode || order.fulfillment?.trackingNumber || "Awaiting assignment"} icon="navigate-outline" />}
        </View>
        <Text style={styles.sectionTitle}>Order Summary</Text>
      </>}
      {shownItems.map((item, index) => {
        const request = item.returnRequest;
        const product = item.productDetails || item.product;
        const thumbnail = product?.imageVariants?.storefront || product?.mainImage || product?.media?.find(media => media.type === "image")?.url;
        return <View key={itemKey(item, index)} style={{ gap: 8 }}>
          <DataRow title={item.name || item.productDetails?.name || "Product"} image={thumbnail ? publicUrl(thumbnail) : undefined} subtitle={join([item.sku, `Qty ${item.quantity}`, item.sellerStatus || order.status])} right={formatMoney(Number(item.price || 0) * Number(item.quantity || 0))} />
          {request?.status && <>
            <DataRow title={`Return · ${request.status}`} subtitle={join([request.reason, dateText(request.requestedAt)])} icon="return-down-back-outline" />
            {!!request.comments && <Text>{request.comments}</Text>}
            {!!request.reviewNote && <Text>Admin update: {request.reviewNote}</Text>}
            {!!request.pickupDate && <Text>Pickup: {dateText(request.pickupDate)}</Text>}
            {!!request.receivedAt && <Text>Received: {dateText(request.receivedAt)}</Text>}
            {(request.evidence || request.images || []).map((entry, evidenceIndex) => {
              const url = typeof entry === "string" ? entry : entry.url;
              return url ? <Button key={`${url}:${evidenceIndex}`} title={entry.category || `View return evidence ${evidenceIndex + 1}`} outline onPress={() => openLink(url)} /> : null;
            })}
            {!!request.returnShipment?.trackingUrl && <Button title="Track return shipment" outline onPress={() => openLink(request.returnShipment.trackingUrl)} />}
          </>}
        </View>;
      })}
      {!returnsOnly && seller && <>
        <View style={styles.panel}>
          {totals.map(([label, value]) => <View key={label} style={styles.summaryRow}>
            <Text style={styles.muted}>{label}</Text><Text style={styles.strong}>{value}</Text>
          </View>)}
        </View>
        <View style={styles.panel}>
          <Text style={styles.sectionTitle}>Delivery Address</Text>
          <Text style={styles.strong}>{order.customer?.name || address.name || "Customer"}</Text>
          <Text style={styles.muted}>{deliveryAddress || "Address unavailable"}</Text>
          {!!(order.customer?.phone || address.phone) && <Text style={styles.muted}>{order.customer?.phone || address.phone}</Text>}
          {!!deliveryAddress && <Button title="View on Map" icon="location-outline" outline onPress={() => openLink(`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(deliveryAddress)}`)} />}
        </View>
      </>}
      {returnsOnly && seller && <DataRow title={order.customer?.name || address.name || "Customer"} subtitle={join([order.customer?.email || address.email, order.customer?.phone || address.phone])} icon="person-outline" />}
      {!!shipping.trackingUrl && <Button title="Track delivery" outline onPress={() => openLink(shipping.trackingUrl)} />}
    </>}
    {tab === "people" && <>
      <DataRow title={order.customer?.name || address.name || "Customer"} subtitle={join([order.customer?.email || address.email, order.customer?.phone || address.phone])} icon="person-outline" />
      <Text>{join([address.shippingAddress || address.billingAddress || address.address, address.city, address.state, address.postalCode || address.pinCode]) || "No shipping address available."}</Text>
      <DataRow title={user.companyName || user.name || "Seller"} subtitle={join([user.sellerNumber, user.email, user.mobile])} icon="storefront-outline" />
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
          <DataRow title={item.name} subtitle={join([item.sku, current])} />
          {ambiguous && <Notice warning message="This order has multiple variants of the same product. Contact support for item-level updates or settlement." />}
          {canEdit && edit?.key !== key && <Button title="Change item status" outline disabled={busy} onPress={() => setEdit({ key, status: current, note: "", date: today() })} />}
          {canEdit && edit?.key === key && <>
            <SelectChips label="New status" options={choices} value={edit.status} onChange={status => setEdit(currentEdit => ({ ...currentEdit, status }))} />
            {!shiprocket && <Field label="Status date (YYYY-MM-DD)" value={edit.date} onChangeText={date => setEdit(currentEdit => ({ ...currentEdit, date }))} />}
            <Field label="Verification note" value={edit.note} onChangeText={note => setEdit(currentEdit => ({ ...currentEdit, note }))} multiline />
            <Button title="Save status" loading={busy} disabled={edit.status === current || !choices.some(([value]) => value === edit.status) || !edit.note.trim() || (!shiprocket && !/^\d{4}-\d{2}-\d{2}$/.test(edit.date))} onPress={() => saveStatus(item)} />
            <Button title="Cancel status change" outline disabled={busy} onPress={() => setEdit(null)} />
          </>}
          {canSettle && <Button title="View settlement" outline loading={busy} onPress={async () => {
            const result = item.settlement?.settledAt ? { payout: item.settlement } : await run(() => api.settle(order._id, item.product?._id || item.product), "Settlement refreshed.");
            if (result) setSettlement({ item, data: { ...result.payout, returnWindowClosesAt: result.returnWindowClosesAt || result.payout?.returnWindowClosesAt } });
          }} />}

        </View>;
      })}
      {shipping.awbCode && <DataRow title={shipping.courierName || "Courier"} subtitle={join([shipping.awbCode, shipping.currentStatus || shipping.syncStatus])} icon="navigate-outline" />}
      {!order.invoiceNumber && ready && <Button title="Generate invoice" outline loading={busy} onPress={() => run(() => api.invoice(order._id), "Invoice generated.")} />}
      {!!order.invoiceNumber && <Button title="Share invoice" outline onPress={() => run(() => shareOrderDocument(order, user, "invoice"))} />}
      <Button title="Share packing slip" outline onPress={() => run(() => shareOrderDocument(order, user, "packing-slip"))} />
      {shiprocket && <>
        {ready && !shipping.shipmentId && <Button title="Dispatch with ShipRocket" loading={busy} onPress={() => run(() => api.dispatch(order._id), "Shipment created.")} />}
        {!!shipping.shipmentId && <>
          <Button title="Refresh tracking" outline loading={busy} onPress={() => run(() => api.shipmentStatus(order._id), "Tracking refreshed.")} />
          {["label", "invoice", "manifest"].map(kind => <Button key={kind} title={`Download ShipRocket ${kind}`} outline icon="download-outline" loading={downloading === kind} disabled={busy || Boolean(downloading)} onPress={() => saveShipmentDocument(kind)} />)}
          <Notice message={downloadNotice} />
          <Notice message={downloadError} error />
        </>}
      </>}
      {courierEditable && <>
        {[["courierName", "Courier name"], ["trackingId", "Tracking ID"], ["trackingUrl", "Tracking URL"]].map(([key, label]) => <Field key={key} label={label} value={courier[key]} onChangeText={value => setCourier(current => ({ ...current, [key]: value }))} />)}
        <Button title={manual ? "Update courier details" : "Save courier and mark shipped"} loading={busy} disabled={!courier.courierName.trim() || !courier.trackingId.trim() || !/^https?:\/\/\S+$/i.test(courier.trackingUrl.trim())} onPress={() => run(() => api.manualCourier(order._id, courier), "Courier saved.")} />
      </>}
      {!!shipping.trackingUrl && <Button title="Track delivery" outline onPress={() => openLink(shipping.trackingUrl)} />}
    </>}
    {(tab === "history" || !seller) && <>
      {[...(order.timeline || [])].reverse().map((event, index) => <DataRow key={event._id || index} title={event.title || event.status || "Status update"} subtitle={join([dateText(event.createdAt), event.comment, event.details])} icon="time-outline" />)}
      {(shipping.trackingEvents || []).map((event, index) => <DataRow key={index} title={event.activity || event.status || "Tracking update"} subtitle={join([event.date, event.location])} icon="navigate-outline" />)}
      {!order.timeline?.length && !shipping.trackingEvents?.length && <EmptyState title="No status updates yet" />}
    </>}
    <Button title="Get order support" outline onPress={() => onNavigate("support")} />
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
  stage: { padding: 7, borderRadius: 8, overflow: "hidden", backgroundColor: colors.canvas, color: colors.muted, fontSize: 12, fontWeight: "700" },
  stageComplete: { backgroundColor: colors.successSoft, color: colors.success },
});
