import { Modal, ScrollView, StyleSheet, View } from "react-native";
import { Text } from "@/components/Typography";
import { Button, DataRow, Notice } from "@/components/Ui";
import { formatMoney } from "@/lib/api";
import { colors, portalPanel } from "@/theme";

const number = value => Number(value) || 0;
const date = value => value ? new Date(value).toLocaleDateString("en-IN", { timeZone: "Asia/Kolkata" }) : "—";
const charge = value => `${value < 0 ? "+ " : "− "}${formatMoney(Math.abs(value))}`;

function Block({ title, rows }) {
  return <View style={styles.block}>
    <Text style={styles.heading}>{title}</Text>
    {rows.map(([label, value, tone]) => <View key={label} style={styles.row}>
      <Text style={styles.label}>{label}</Text>
      <Text style={[styles.value, tone === "debit" && styles.debit, tone === "credit" && styles.credit]}>{value}</Text>
    </View>)}
  </View>;
}

export default function SettlementDetails({ order, item, settlement, sellerShippingMode, onClose }) {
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
        <ScrollView contentContainerStyle={styles.body}>
          <Text accessibilityRole="header" style={styles.title}>{sellerCollected ? "Platform charges" : "Order Settlement Details"}</Text>
          <Text style={styles.heading}>{order.orderNumber || "Order"}</Text>
          <DataRow title={item.name || "Product"} subtitle={`Qty ${item.quantity ?? "—"} · SKU ${item.sku || "—"}`} icon="cube-outline" />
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
            <Block title="Settlement Summary" rows={[
              ["Total Order Received", formatMoney(received)], chargeRow("Total Deductions", deductions),
              ["Net Seller Settlement", formatMoney(net), net < 0 ? "debit" : "credit"],
              ["Settlement Status", settled ? "Completed" : "Pending"],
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
  dialog: { ...portalPanel, width: "100%", maxWidth: 600, maxHeight: "93%", alignSelf: "center" },
  body: { padding: 15, gap: 12 },
  title: { color: colors.ink, fontSize: 22, fontWeight: "900" },
  heading: { color: colors.ink, fontSize: 15, fontWeight: "800" },
  block: { ...portalPanel, padding: 12, gap: 10 },
  row: { flexDirection: "row", gap: 12 },
  label: { flexShrink: 1, color: colors.muted, fontSize: 13 },
  value: { marginLeft: "auto", color: colors.ink, fontWeight: "800", textAlign: "right", flexShrink: 0 },
  debit: { color: colors.danger },
  credit: { color: colors.success },
});
