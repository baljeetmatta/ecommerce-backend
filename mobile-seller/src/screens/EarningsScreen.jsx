import { StyleSheet, View } from "react-native";
import { Text } from "@/components/Typography";
import { DataRow, EmptyState, MetricCard } from "@/components/Ui";
import { formatMoney } from "@/lib/api";
import { earning } from "@/lib/business.mjs";
import { usePartnerTheme } from "@/theme";

const balanceTone = {
  card: { backgroundColor: "#eaf8ee", borderColor: "#bce7ca" },
  surface: "#d1efdb",
  ink: "#14633b",
  value: { color: "#14633b" },
};
const creditedTone = {
  card: { backgroundColor: "#fff0f0", borderColor: "#f4ced2" },
  surface: "#fbdde1",
  ink: "#a5263b",
  value: { color: "#a5263b" },
};

export default function EarningsScreen({ orders = [], wallet = {} }) {
  const theme = usePartnerTheme();

  return (
    <View style={styles.screen}>
      <Text accessibilityRole="header" style={[styles.title, { color: theme.ink }]}>My earnings</Text>
      <MetricCard label="Available balance" value={formatMoney(wallet.balance)}
        icon="wallet-outline" tone={balanceTone} style={styles.card} />
      <MetricCard label="Total credited" value={formatMoney(wallet.totalCredited)}
        icon="arrow-down-circle-outline" tone={creditedTone} style={styles.card} />
      {orders.map(order => (
        <DataRow
          key={order._id}
          title={order.orderNumber}
          status={order.resellerAttribution?.status || "pending"}
          subtitle={order.resellerAttribution?.releaseAt ? `Release ${new Date(order.resellerAttribution.releaseAt).toLocaleDateString()}` : undefined}
          right={formatMoney(earning(order))}
        />
      ))}
      {!orders.length && (
        <EmptyState title="No earnings yet" detail="Earnings become available after delivery and the return window." />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { gap: 13 },
  title: { fontSize: 22, fontWeight: "800" },
  card: { width: "100%" },
});
