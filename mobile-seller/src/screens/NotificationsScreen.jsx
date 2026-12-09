import { useEffect, useState } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { View } from "react-native";
import { Text } from "@/components/Typography";
import { Button, DataRow, EmptyState, Notice } from "@/components/Ui";
import { taskTones } from "@/theme";

const issueStatuses = new Set([
  "cancelled", "canceled", "cancellation requested", "rto", "failed", "rejected", "declined",
  "return requested", "return rejected", "returned", "refunded", "partially refunded", "on hold",
]);

export default function NotificationsScreen({ user, role, orders = [], withdrawals = [], onNavigate }) {
  const key = `${role}:${user._id || user.id}:read`;
  const [read, setRead] = useState([]);
  const [error, setError] = useState("");
  useEffect(() => { AsyncStorage.getItem(key).then(v => { const parsed = JSON.parse(v || "[]"); if (Array.isArray(parsed)) setRead(parsed); }).catch(e => setError(e.message)); }, [key]);
  const rows = [...orders.map(o => ({ id: `${o._id}:${o.updatedAt}`, title: `Order ${o.orderNumber}`, status: o.status, date: o.updatedAt || o.createdAt, target: "orders" })), ...withdrawals.map(w => ({ id: `${w._id}:${w.status}`, title: "Withdrawal update", status: w.status, payoutStatus: w.payout?.status, date: w.updatedAt || w.createdAt, target: "payouts" }))].sort((a, b) => new Date(b.date) - new Date(a.date));
  const mark = async ids => { try { await AsyncStorage.setItem(key, JSON.stringify(ids)); setRead(ids); } catch (e) { setError(e.message); } };
  return <View style={{ gap: 13 }}><Text style={{ fontSize: 22, fontWeight: "800" }}>Notifications</Text><Notice message={error} error /><Button title="Mark all read" icon="checkmark-done-outline" tone={taskTones.violet} outline disabled={!rows.some(row => !read.includes(row.id))} onPress={() => mark(rows.map(r => r.id))} />{rows.map(r => <DataRow key={r.id} icon={r.target === "orders" ? "receipt-outline" : "wallet-outline"} notificationIssue={[r.status, r.payoutStatus].some(status => issueStatuses.has(String(status).trim().toLowerCase().replace(/[_-]+/g, " ")))} title={`${read.includes(r.id) ? "" : "● "}${r.title}`} subtitle={`${r.status} · ${new Date(r.date).toLocaleString()}`} onPress={() => { mark([...read, r.id]); onNavigate(r.target); }} />)}{!rows.length && <EmptyState title="You’re all caught up" icon="notifications-off-outline" tone={taskTones.blue} />}</View>;
}
