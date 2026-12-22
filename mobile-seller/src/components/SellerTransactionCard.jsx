import { Ionicons } from "@expo/vector-icons";
import { Image, Pressable, StyleSheet, View } from "react-native";
import { Text } from "@/components/Typography";
import { formatMoney, productThumbnail } from "@/lib/api";
import { colors, portalPanel } from "@/theme";

export const success = { color: "#147745", backgroundColor: "#e8f8ed" };
export const danger = { color: "#a12c38", backgroundColor: "#fff0f1" };
const pending = { color: colors.pending, backgroundColor: colors.pendingSoft };
const neutral = { color: "#4b5563", backgroundColor: "#eef0f3" };
export const typeTone = type => type === "Credit" ? success : type === "Debit" ? danger : neutral;
export const statusTone = status => {
  const key = String(status).toLowerCase();
  if (["completed", "success", "paid"].includes(key)) return success;
  if (["pending", "processing", "approved"].includes(key)) return pending;
  if (["failed", "rejected", "cancelled", "canceled"].includes(key)) return danger;
  return neutral;
};
export const signedAmount = (type, amount) =>
  `${type === "Debit" ? "−" : type === "Credit" ? "+" : ""}${formatMoney(Math.abs(Number(amount) || 0))}`;
export const sellerDate = value => value ? new Date(value).toLocaleString("en-IN", {
  timeZone: "Asia/Kolkata", dateStyle: "medium", timeStyle: "short",
}) : "—";

export function Badge({ value, tone }) {
  return value ? <Text style={[styles.badge, tone]}>{value}</Text> : null;
}

export default function SellerTransactionCard({ entry, onPress }) {
  const { color, backgroundColor } = typeTone(entry.type);
  const icon = entry.type === "Credit" ? "arrow-up" : entry.type === "Debit" ? "arrow-down" : "swap-horizontal";
  const Container = onPress ? Pressable : View;

  return (
    <Container accessibilityRole={onPress ? "button" : undefined} onPress={onPress}
      style={[styles.card, { borderLeftColor: color }]}>
      <View style={styles.row}>
        <View style={styles.date}>
          <View style={[styles.icon, { backgroundColor }]}>
            <Ionicons name={icon} size={15} color={color} />
          </View>
          <Text style={styles.dateText}>{sellerDate(entry.date)}</Text>
        </View>
        <Text style={[styles.amount, { color }]}>{signedAmount(entry.type, entry.amount ?? entry.netAmount)}</Text>
      </View>
      <View style={styles.row}>
        {!!productThumbnail(entry.product) && <Image source={{ uri: productThumbnail(entry.product) }} style={{ width: 36, height: 36, borderRadius: 6, resizeMode: "contain" }} />}
        <Text style={styles.description}>{entry.description || entry.transactionId || "Wallet entry"}</Text>
        <Badge value={entry.status} tone={statusTone(entry.status)} />
      </View>
    </Container>
  );
}

const styles = StyleSheet.create({
  card: { ...portalPanel, borderLeftWidth: 3, padding: 12, gap: 8 },
  row: { flexDirection: "row", flexWrap: "wrap", justifyContent: "space-between", alignItems: "center", columnGap: 8, rowGap: 4 },
  date: { flexDirection: "row", alignItems: "center", gap: 6, flexShrink: 1 },
  dateText: { color: colors.muted, fontSize: 12, flexShrink: 1 },
  icon: { width: 25, height: 25, borderRadius: 8, alignItems: "center", justifyContent: "center" },
  amount: { fontSize: 15, fontWeight: "900" },
  description: { flex: 1, minWidth: 100, color: colors.ink, fontSize: 14, fontWeight: "800" },
  badge: { paddingHorizontal: 8, paddingVertical: 4, overflow: "hidden", borderRadius: 7, fontSize: 11, fontWeight: "800", alignSelf: "flex-start" },
});
