import { View } from "react-native";
import { Text } from "@/components/Typography";
import { DataRow, EmptyState, MetricCard } from "@/components/Ui";
import { earning } from "@/lib/business.mjs";
import { formatMoney } from "@/lib/api";
export default function EarningsScreen({ orders = [], wallet = {} }) {
  return <View style={{ gap: 13 }}><Text style={{ fontSize: 22, fontWeight: "800" }}>My earnings</Text><MetricCard label="Available balance" value={formatMoney(wallet.balance)} /><MetricCard label="Total credited" value={formatMoney(wallet.totalCredited)} />{orders.map(o => <DataRow key={o._id} title={o.orderNumber} subtitle={`${o.resellerAttribution?.status || "pending"}${o.resellerAttribution?.releaseAt ? ` · Release ${new Date(o.resellerAttribution.releaseAt).toLocaleDateString()}` : ""}`} right={formatMoney(earning(o))} />)}{!orders.length && <EmptyState title="No earnings yet" detail="Earnings become available after delivery and the return window." />}</View>;
}
