import { useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { Text } from "@/components/Typography";
import WalletScreen from "@/components/WalletScreen";
import SettlementDetails from "@/components/SettlementDetails";
import { Button, EmptyState } from "@/components/Ui";
import { formatMoney } from "@/lib/api";
import { colors, portalPanel } from "@/theme";

export default function PayoutsScreen(props) {
  return props.role === "seller" ? <SellerPayouts {...props} /> : <WalletScreen {...props} />;
}

function SellerPayouts({ wallet, user, onNavigate }) {
  const [selected, setSelected] = useState(null);
  const settlements = wallet?.payouts || [];
  const total = settlements.reduce((sum, payout) => sum + Number(payout.netAmount || 0), 0);

  return <View style={styles.stack}>
    <View style={styles.card}>
      <Text style={styles.muted}>Wallet settlements</Text>
      <Text accessibilityRole="header" style={styles.heading}>Payouts</Text>
      <Text style={styles.muted}>Order credits and platform fee deductions from your seller wallet.</Text>
      <Text style={styles.total}>Total {formatMoney(total)}</Text>
    </View>
    <Button title="Back to wallet" outline onPress={() => onNavigate("wallet")} />
    {settlements.map(payout => {
      const deductions = Number(payout.commissionAmount ?? payout.platformFee ?? 0) + Number(payout.gstOnCommission || 0) +
        Number(payout.paymentGatewayFee || 0) + Number(payout.paymentGatewayGst || 0) +
        Number(payout.shippingDeduction ?? (payout.shippingPaidBy === "seller" ? payout.shippingCharge || 0 : 0)) +
        Number(payout.codCharge || 0) + Number(payout.returnRtoCharge || 0);
      const date = payout.settledAt || payout.createdAt;
      return <Pressable key={payout._id} accessibilityRole="button" accessibilityHint="Opens settlement details" style={styles.card} onPress={() => setSelected(payout)}>
        <View style={styles.row}>
          <Text style={styles.strong}>{payout.order?.orderNumber || "Settlement"}</Text>
          <Text style={[styles.badge, payout.settledAt ? styles.completed : styles.pending]}>{payout.settledAt ? "Completed" : "Pending"}</Text>
        </View>
        <Text style={styles.muted}>{date ? new Date(date).toLocaleDateString("en-IN", { timeZone: "Asia/Kolkata" }) : "—"}</Text>
        <Text style={styles.strong}>{payout.product?.name || payout.description || "Product"}</Text>
        {!!payout.product?.sku && <Text style={styles.muted}>SKU {payout.product.sku}</Text>}
        <View style={styles.row}><Text style={styles.muted}>Gross Amount</Text><Text style={styles.strong}>{payout.sellerCollectedCod ? "Collected by seller (COD)" : formatMoney(payout.grossAmount)}</Text></View>
        <View style={styles.row}><Text style={styles.muted}>Deductions</Text><Text style={deductions < 0 ? styles.credit : styles.debit}>{deductions < 0 ? "+" : "−"} {formatMoney(Math.abs(deductions))}</Text></View>
        <View style={styles.row}><Text style={styles.muted}>Settlement Amount</Text><Text style={Number(payout.netAmount) < 0 ? styles.debit : styles.credit}>{formatMoney(payout.netAmount)}</Text></View>
      </Pressable>;
    })}
    {!settlements.length && <EmptyState title="No settlement payouts yet" icon="wallet-outline" />}
    {selected && <SettlementDetails order={selected.order || {}} item={{ ...selected.product, name: selected.product?.name || selected.description, quantity: selected.quantity }} settlement={selected} sellerShippingMode={user?.shippingMode} onClose={() => setSelected(null)} />}
  </View>;
}

const styles = StyleSheet.create({
  stack: { gap: 13 },
  card: { ...portalPanel, padding: 13, gap: 8 },
  row: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: 8 },
  heading: { color: colors.ink, fontSize: 22, fontWeight: "900" },
  strong: { color: colors.ink, fontWeight: "800" },
  muted: { color: colors.muted, fontSize: 13 },
  total: { alignSelf: "flex-start", padding: 9, overflow: "hidden", borderRadius: 9, backgroundColor: colors.primarySoft, color: colors.primaryDark, fontSize: 17, fontWeight: "800" },
  badge: { paddingHorizontal: 8, paddingVertical: 4, borderRadius: 7, overflow: "hidden", fontSize: 11, fontWeight: "800" },
  completed: { color: colors.success, backgroundColor: colors.successSoft },
  pending: { color: colors.pending, backgroundColor: colors.pendingSoft },
  credit: { color: colors.success, fontWeight: "800" },
  debit: { color: colors.danger, fontWeight: "800" },
});
