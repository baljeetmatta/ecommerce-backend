import { Ionicons } from "@expo/vector-icons";
import { Modal, Platform, Pressable, ScrollView, StyleSheet, View } from "react-native";
import { Text } from "@/components/Typography";
import { Button, DataRow, Notice } from "@/components/Ui";
import { formatMoney, publicUrl } from "@/lib/api";
import { orderItemThumbnail } from "@/lib/business.mjs";
import { colors, portalPanel, taskTones } from "@/theme";

const number = value => Number(value) || 0;
const date = value => value ? new Date(value).toLocaleDateString("en-IN", { timeZone: "Asia/Kolkata" }) : "—";
const charge = value => `${value < 0 ? "+ " : "− "}${formatMoney(Math.abs(value))}`;
const paymentTone = { ink: "#864100", tint: "#fff3df", border: "#f4ddba", icon: "card-outline" };
const blockTones = {
  "Order Value": { ink: "#194e9d", tint: "#e9f0ff", border: "#cfddff", icon: "receipt-outline" },
  "Platform & Payment Charges": paymentTone,
  "Platform charges": paymentTone,
  "Shipping & Logistics": { ink: "#60278d", tint: "#f1e5fc", border: "#e4d3ff", icon: "cube-outline" },
  "Reseller margin": { ink: "#075b69", tint: "#e0f7fa", border: "#bcebf0", icon: "trending-up-outline" },
  "Settlement Summary": { ink: "#0c684a", tint: "#e4f8ee", border: "#c3ecda", icon: "wallet-outline" },
};

function SettlementBadge({ settled }) {
  const tone = settled ? taskTones.emerald : taskTones.amber;
  return <View style={[styles.badge, { backgroundColor: tone.backgroundColor, borderColor: tone.color }]}>
    <Ionicons name={settled ? "checkmark-circle" : "time"} color={tone.color} size={16} />
    <Text style={{ color: tone.color, fontSize: 13, fontWeight: "800" }}>{settled ? "Completed" : "Pending"}</Text>
  </View>;
}

function Block({ title, rows }) {
  const { ink, tint, border, icon } = blockTones[title];
  const gradient = `linear-gradient(145deg, #ffffff, ${tint} 88%)`;
  return <View style={[styles.block, { backgroundColor: tint, borderColor: border },
    Platform.select({ web: { backgroundImage: gradient }, default: { experimental_backgroundImage: gradient } })]}>
    <View style={styles.blockHeader}>
      <View style={[styles.blockIcon, { backgroundColor: ink }]}>
        <Ionicons name={icon} size={17} color={colors.surface} />
      </View>
      <Text accessibilityRole="header" style={[styles.heading, styles.blockTitle, { color: ink }]}>{title}</Text>
    </View>
    {rows.map(([label, value, tone]) => <View key={label} style={styles.row}>
      <Text style={styles.label}>{label}</Text>
      {tone === "status" ? <SettlementBadge settled={value} /> : <Text style={[styles.value, tone === "debit" && styles.debit, tone === "credit" && styles.credit]}>{value}</Text>}
    </View>)}
  </View>;
}

function NetSettlement({ received, deductions, net }) {
  return <View style={[styles.netCard, net < 0 && styles.netCardDebit]}>
    <View style={styles.row}>
      <Text style={styles.label}>Total Order Received</Text>
      <Text style={styles.value}>{formatMoney(received)}</Text>
    </View>
    <View style={styles.row}>
      <Text style={styles.label}>Total Deductions</Text>
      <Text style={[styles.value, deductions < 0 ? styles.credit : styles.debit]}>{charge(deductions)}</Text>
    </View>
    <View style={styles.netTotal}>
      <Text accessibilityRole="header" style={[styles.netLabel, net < 0 && styles.debit]}>Net Seller Settlement</Text>
      <Text style={[styles.netAmount, net < 0 && styles.debit]}>{formatMoney(net)}</Text>
    </View>
  </View>;
}

export default function SettlementDetails({ order, item, settlement, sellerShippingMode, onClose }) {
  const thumbnail = orderItemThumbnail(item);
  const selfShipping = settlement.selfShipping ?? ((item.sellerShippingMode || item.seller?.shippingMode || sellerShippingMode) === "self");
  const cod = [order.payment?.provider, order.payment?.methodCode, order.payment?.method]
    .some(value => /^(cod|cash[ _-]on[ _-]delivery)$/i.test(value || ""));
  const sellerCollected = settlement.sellerCollectedCod || (selfShipping && cod);
  const settled = Boolean(settlement.settledAt || item.sellerPayoutCredited || item.sellerStatus === "Completed");
  const closesAt = settlement.returnWindowClosesAt || item.returnWindowClosesAt;
  const net = number(settlement.netAmount);
  const gross = number(settlement.grossAmount ?? number(item.price) * number(item.quantity));
  const customerShipping = settlement.shippingPaidBy === "customer" ? number(settlement.customerPaidShipping ?? number(item.shippingCharge) * number(item.quantity || 1)) : 0;
  const customerCod = !selfShipping && (order.codChargePaidBy === "customer" || item.codChargePaidBy === "customer") ? number(order.codCharge) : 0;
  const received = gross + (selfShipping ? customerShipping : 0);
  const commission = number(settlement.commissionAmount ?? settlement.platformFee);
  const commissionTax = number(settlement.gstOnCommission);
  const gateway = number(settlement.paymentGatewayFee);
  const gatewayTax = number(settlement.paymentGatewayGst);
  const platform = commission + commissionTax + gateway + gatewayTax;
  const shipping = number(settlement.shippingDeduction ?? (settlement.shippingPaidBy === "seller" ? settlement.shippingCharge : 0));
  const returns = number(settlement.returnRtoCharge);
  const codCharge = number(settlement.codCharge);
  const logistics = shipping + returns + codCharge;
  const margin = number(settlement.resellerMargin);
  const deductions = platform + logistics + margin;
  const chargeRow = (label, amount) => [label, charge(amount), amount < 0 ? "credit" : "debit"];

  return <Modal visible transparent animationType="fade" onRequestClose={onClose}>
    <View style={styles.overlay}>
      <View style={styles.dialog} accessibilityViewIsModal>
        <View style={styles.dialogHeader}>
          <View style={styles.dialogTitle}>
            <Text accessibilityRole="header" style={styles.title}>{sellerCollected ? "Platform charges" : "Order Settlement Details"}</Text>
            <Text style={styles.heading}>{order.orderNumber || "Order"}</Text>
          </View>
          <Pressable accessibilityRole="button" accessibilityLabel="Close settlement details" onPress={onClose} style={styles.closeButton}>
            <Ionicons name="close" size={24} color={colors.primaryDark} />
          </Pressable>
        </View>
        <ScrollView contentContainerStyle={styles.body}>
          <DataRow title={item.name || "Product"} subtitle={`Qty ${item.quantity ?? "—"} · SKU ${item.sku || "—"}`}
            image={thumbnail ? publicUrl(thumbnail) : undefined} icon="cube-outline" />
          {sellerCollected ? <>
            <Text style={styles.label}>The seller collected the COD payment. No order amount is payable by the platform.</Text>
            <Block title="Platform charges" rows={[
              chargeRow("Platform fee", commission), chargeRow("GST on platform fee", commissionTax), chargeRow("Reseller margin", margin),
              [settled ? "Deducted from wallet" : "Due after the return window closes", formatMoney(Math.abs(net)), "debit"],
            ]} />
          </> : <>
            <Notice warning={!settled} message={settled
              ? `Settlement completed. The net amount was ${net < 0 ? "debited from" : "credited to"} the seller wallet${settlement.settledAt ? ` on ${date(settlement.settledAt)}` : ""}.`
              : `Settlement pending. The amount is released after the return window closes${closesAt ? ` on ${date(closesAt)}` : ""}.`} />
            <Block title="Order Value" rows={[
              ["Total Order Value", formatMoney(gross + customerShipping + customerCod)],
              ...(customerCod ? [chargeRow("COD Charges", customerCod)] : []),
              ...(customerShipping ? [chargeRow("Shipping Charges", selfShipping ? -customerShipping : customerShipping)] : []),
              ["Total Order Received", formatMoney(received)],
            ]} />
            <Block title="Platform & Payment Charges" rows={[
              chargeRow(`Platform Fee (${settlement.commissionRate || 0}%)`, commission), chargeRow("GST on Platform Fee", commissionTax),
              ...(!cod ? [chargeRow("Payment Gateway Fee", gateway), chargeRow("GST on Payment Gateway Fee", gatewayTax)] : []),
              chargeRow("Total Platform & Payment Charges", platform),
            ]} />
            {!selfShipping && <Block title="Shipping & Logistics" rows={[
              chargeRow(settlement.shippingPaidBy === "seller" ? "Forward Shipping (Seller)" : shipping < 0 ? "ShipRocket Shipping Surplus" : "ShipRocket Shipping Balance", shipping),
              chargeRow("Reverse Shipping / Return Pickup", returns), chargeRow("COD / RTO Shipping", codCharge), chargeRow("Total Shipping & Logistics", logistics),
            ]} />}
            {!!margin && <Block title="Reseller margin" rows={[chargeRow("Reseller margin", margin)]} />}
            <NetSettlement received={received} deductions={deductions} net={net} />
            <Block title="Settlement Summary" rows={[
              ["Settlement Status", settled, "status"],
              [settled ? "Settlement Date" : "Expected Settlement Date", date(settled ? settlement.settledAt : closesAt)],
              ["Destination", "Seller Wallet"],
            ]} />
          </>}
          <Button title="Close" onPress={onClose} />
        </ScrollView>
      </View>
    </View>
  </Modal>;
}

const styles = StyleSheet.create({
  overlay: { flex: 1, justifyContent: "center", padding: 14, backgroundColor: "#0008" },
  dialog: { ...portalPanel, width: "100%", maxWidth: 600, maxHeight: "93%", alignSelf: "center", overflow: "hidden" },
  dialogHeader: { flexDirection: "row", alignItems: "flex-start", gap: 8, padding: 15, borderBottomWidth: 1, borderBottomColor: colors.line },
  dialogTitle: { flex: 1, minWidth: 0, gap: 4 },
  closeButton: { width: 44, height: 44, alignItems: "center", justifyContent: "center", borderRadius: 10, backgroundColor: colors.primarySoft },
  body: { padding: 15, gap: 12 },
  title: { color: colors.ink, fontSize: 22, fontWeight: "900" },
  heading: { color: colors.ink, fontSize: 15, fontWeight: "800" },
  block: { ...portalPanel, padding: 12, gap: 10 },
  blockHeader: { flexDirection: "row", alignItems: "center", gap: 8 },
  blockIcon: { width: 30, height: 30, borderRadius: 8, alignItems: "center", justifyContent: "center" },
  blockTitle: { flexShrink: 1 },
  badge: { marginLeft: "auto", flexDirection: "row", alignItems: "center", gap: 5, paddingHorizontal: 9, paddingVertical: 5, borderRadius: 16, borderWidth: 1 },
  row: { flexDirection: "row", alignItems: "center", gap: 12 },
  label: { flexShrink: 1, color: colors.muted, fontSize: 13 },
  value: { marginLeft: "auto", color: colors.ink, fontWeight: "800", textAlign: "right", flexShrink: 0 },
  debit: { color: colors.danger },
  credit: { color: colors.success },
  netCard: { ...portalPanel, padding: 14, gap: 10, backgroundColor: "#eef9f2", borderColor: "#c3ecda" },
  netCardDebit: { backgroundColor: "#fff2f1", borderColor: "#f2ccc8" },
  netTotal: { flexDirection: "row", flexWrap: "wrap", justifyContent: "space-between", alignItems: "center", gap: 8,
    borderTopWidth: 1, borderTopColor: colors.line, paddingTop: 12 },
  netLabel: { flexShrink: 1, color: "#0c684a", fontSize: 16, fontWeight: "800" },
  netAmount: { marginLeft: "auto", color: "#0c684a", fontSize: 23, fontWeight: "900" },
});
