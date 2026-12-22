import { Ionicons } from "@expo/vector-icons";
import { useState } from "react";
import { Image, Pressable, StyleSheet, View } from "react-native";
import { Text } from "@/components/Typography";
import WalletScreen from "@/components/WalletScreen";
import SettlementDetails from "@/components/SettlementDetails";
import { Button, EmptyState } from "@/components/Ui";
import { formatMoney, publicUrl, shareProductImage } from "@/lib/api";
import { colors, portalPanel } from "@/theme";

export default function PayoutsScreen(props) {
  return props.role === "seller" ? <SellerPayouts {...props} /> : <WalletScreen {...props} />;
}

function SellerPayouts({ wallet, user, products = [], onNavigate }) {
  const [selected, setSelected] = useState(null);
  const catalog = new Map(products.map(product => [String(product._id), product]));
  const catalogProductFor = product => catalog.get(String(product?._id || product));
  const selectedProduct = selected?.product;
  const catalogProduct = catalogProductFor(selectedProduct);
  const settlements = wallet?.payouts || [];
  const total = settlements.reduce((sum, payout) => sum + Number(payout.netAmount || 0), 0);

  return <View style={styles.stack}>
    <View style={styles.card}>
      <Text style={styles.muted}>Wallet settlements</Text>
      <Text accessibilityRole="header" style={styles.heading}>Payouts</Text>
      <Text style={styles.muted}>Order credits and platform fee deductions from your seller wallet.</Text>
      <Text style={styles.total}>Total {formatMoney(total)}</Text>
    </View>
    <Button title="Back to wallet" icon="arrow-back-outline" outline onPress={() => onNavigate("wallet")} />
    {settlements.map(payout => {
      const deductions = Number(payout.commissionAmount ?? payout.platformFee ?? 0) + Number(payout.gstOnCommission || 0) +
        Number(payout.paymentGatewayFee || 0) + Number(payout.paymentGatewayGst || 0) +
        Number(payout.shippingDeduction ?? (payout.shippingPaidBy === "seller" ? payout.shippingCharge || 0 : 0)) +
        Number(payout.codCharge || 0) + Number(payout.returnRtoCharge || 0);
      const date = payout.settledAt || payout.createdAt;
      const photo = shareProductImage(payout.product) || shareProductImage(catalogProductFor(payout.product));
      return <Pressable key={payout._id} accessibilityRole="button" accessibilityHint="Opens settlement details" style={styles.card} onPress={() => setSelected(payout)}>
        <View style={styles.row}>
          <Text style={styles.strong}>{payout.order?.orderNumber || "Settlement"}</Text>
          <Text style={[styles.badge, payout.settledAt ? styles.completed : styles.pending]}>{payout.settledAt ? "Completed" : "Pending"}</Text>
        </View>
        <Text style={styles.muted}>{date ? new Date(date).toLocaleDateString("en-IN", { timeZone: "Asia/Kolkata" }) : "—"}</Text>
        <View style={styles.productRow}>
          <PayoutThumbnail key={photo || "empty"} photo={photo} />
          <View style={styles.productCopy}>
            <Text style={styles.strong}>{payout.product?.name || payout.description || "Product"}</Text>
            {!!payout.product?.sku && <Text style={styles.muted}>SKU {payout.product.sku}</Text>}
          </View>
        </View>
        <View style={styles.row}><Text style={styles.muted}>Gross Amount</Text><Text style={styles.strong}>{payout.sellerCollectedCod ? "Collected by seller (COD)" : formatMoney(payout.grossAmount)}</Text></View>
        <View style={styles.row}><Text style={styles.muted}>Deductions</Text><Text style={deductions < 0 ? styles.credit : styles.debit}>{deductions < 0 ? "+" : "−"} {formatMoney(Math.abs(deductions))}</Text></View>
        <View style={styles.row}><Text style={styles.muted}>Settlement Amount</Text><Text style={Number(payout.netAmount) < 0 ? styles.debit : styles.credit}>{formatMoney(payout.netAmount)}</Text></View>
      </Pressable>;
    })}
    {!settlements.length && <EmptyState title="No settlement payouts yet" icon="wallet-outline" />}
    {selected && <SettlementDetails order={selected.order || {}}
      item={{ ...selectedProduct, productDetails: catalogProduct || selectedProduct, name: selectedProduct?.name || selected.description, quantity: selected.quantity }}
      settlement={selected} sellerShippingMode={user?.shippingMode} onClose={() => setSelected(null)} />}
  </View>;
}

function PayoutThumbnail({ photo }) {
  const [failed, setFailed] = useState(false);
  return <View style={styles.thumbnail}>
    {photo && !failed ? (
      <Image source={{ uri: /^data:/i.test(photo) ? photo : publicUrl(photo) }}
        style={styles.thumbnailImage} resizeMode="contain" onError={() => setFailed(true)} />
    ) : <Ionicons name="cube-outline" size={23} color={colors.primaryDark} />}
  </View>;
}

const styles = StyleSheet.create({
  stack: { gap: 13 },
  card: { ...portalPanel, padding: 13, gap: 8 },
  row: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: 8 },
  productRow: { flexDirection: "row", alignItems: "flex-start", gap: 10 },
  productCopy: { flex: 1, minWidth: 0, gap: 4 },
  thumbnail: { width: 58, height: 58, borderRadius: 8, backgroundColor: colors.primarySoft, alignItems: "center", justifyContent: "center", overflow: "hidden" },
  thumbnailImage: { width: "100%", height: "100%" },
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
