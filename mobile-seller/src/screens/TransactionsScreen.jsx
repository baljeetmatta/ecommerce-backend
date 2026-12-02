import { Ionicons } from "@expo/vector-icons";
import { useEffect, useState } from "react";
import { Modal, Pressable, ScrollView, StyleSheet, View } from "react-native";
import { Text } from "@/components/Typography";
import { Button, DataRow, EmptyState, Field, Notice, SelectMenu } from "@/components/Ui";
import { api, formatMoney, rowsFrom } from "@/lib/api";
import { colors, portalPanel } from "@/theme";
import { exportCsv, exportSellerStatement } from "@/lib/files";

const initialFilters = { q: "", period: "all", type: "All", status: "All", from: "", to: "" };
const periods = [["all", "All dates"], ["today", "Today"], ["yesterday", "Yesterday"], ["week", "This week"], ["month", "This month"], ["last_month", "Last month"], ["custom", "Custom"]];
const statuses = ["All", "Pending", "Processing", "Completed", "Success", "Failed", "Rejected", "Cancelled"];
const types = ["All", "Credit", "Debit"];
const choices = values => values.map(value => [value, value]);
const success = { color: "#147745", backgroundColor: "#e8f8ed" };
const danger = { color: "#a12c38", backgroundColor: "#fff0f1" };
const pending = { color: colors.pending, backgroundColor: colors.pendingSoft };
const neutral = { color: "#4b5563", backgroundColor: "#eef0f3" };
const typeTone = type => type === "Credit" ? success : type === "Debit" ? danger : neutral;
const statusTone = status => {
  const key = String(status).toLowerCase();
  if (["completed", "success", "paid"].includes(key)) return success;
  if (["pending", "processing", "approved"].includes(key)) return pending;
  if (["failed", "rejected", "cancelled", "canceled"].includes(key)) return danger;
  return neutral;
};
const signedAmount = (type, amount) =>
  `${type === "Debit" ? "−" : type === "Credit" ? "+" : ""}${formatMoney(Math.abs(Number(amount) || 0))}`;
const makeQuery = (filters, page, limit) => ({
  ...filters,
  from: filters.period === "custom" ? filters.from : "",
  to: filters.period === "custom" ? filters.to : "",
  page,
  limit,
});
const dateLabel = value => value ? new Date(value).toLocaleDateString("en-IN") : "";
const sellerDate = value => value ? new Date(value).toLocaleString("en-IN", {
  timeZone: "Asia/Kolkata", dateStyle: "medium", timeStyle: "short",
}) : "—";

function Badge({ value, tone }) {
  return value ? <Text style={[styles.badge, tone]}>{value}</Text> : null;
}

function DetailRows({ rows }) {
  return rows.map(([label, value]) => <View key={label} style={styles.detailRow}>
    <Text style={[styles.muted, styles.grow]}>{label}</Text>
    <Text selectable style={[styles.strong, styles.detailValue]}>{value || "—"}</Text>
  </View>);
}

function TransactionDetails({ entry, onClose }) {
  const [error, setError] = useState("");
  const reference = [["Transaction ID", entry.transactionId], ["Customer", entry.customerName], ["Order ID", entry.orderId], ["Payment method", entry.paymentMethod], ["Seller ID", entry.sellerId], ["Transaction type", entry.type]];
  const net = signedAmount(entry.type, entry.netAmount ?? entry.amount);
  const breakdown = [
    ["Settlement amount", formatMoney(entry.settlementAmount)],
    ["Fee / Charges", formatMoney(Math.max(0, Number(entry.settlementAmount || 0) - Number(entry.netAmount || 0)))],
    ["Net amount", net],
  ];
  const receipt = () => exportCsv("transaction-receipt.csv", [
    ["Field", "Value"], ...reference, ["Date (IST)", sellerDate(entry.date)], ...breakdown, ["Status", entry.status],
  ]).catch(failure => setError(failure.message));
  return <Modal visible transparent animationType="fade" onRequestClose={onClose}>
    <View style={styles.overlay}>
      <View style={styles.dialog} accessibilityViewIsModal>
        <ScrollView contentContainerStyle={styles.dialogBody}>
          <View style={styles.line}>
            <View style={styles.grow}>
              <Text style={styles.heading} accessibilityRole="header">Transaction details</Text>
              <Text style={styles.strong}>{entry.transactionId || entry.description}</Text>
              <Text style={styles.muted}>{sellerDate(entry.date)} IST</Text>
            </View>
            <Pressable accessibilityRole="button" accessibilityLabel="Close transaction details" onPress={onClose} style={styles.close}>
              <Ionicons name="close" size={22} color={colors.ink} />
            </Pressable>
          </View>
          <View style={[styles.hero, { backgroundColor: typeTone(entry.type).backgroundColor }]}>
            <Text style={styles.muted}>Net amount</Text>
            <Text style={[styles.heading, { color: typeTone(entry.type).color }]}>{net}</Text>
            <View style={styles.badges}><Badge value={entry.type} tone={typeTone(entry.type)} /><Badge value={entry.status} tone={statusTone(entry.status)} /></View>
            <DetailRows rows={[["Payment method", entry.paymentMethod]]} />
          </View>
          <View style={styles.section}><Text style={styles.subhead}>Reference</Text><DetailRows rows={reference} /></View>
          <View style={styles.section}><Text style={styles.subhead}>Amount breakdown</Text><DetailRows rows={breakdown} /></View>
          <View style={styles.section}>
            <Text style={styles.subhead}>Timeline</Text>
            <Text style={styles.strong}>{entry.description || "Transaction recorded"}</Text>
            <Text style={styles.muted}>{sellerDate(entry.date)}{entry.remarks ? ` · ${entry.remarks}` : ""}</Text>
            {!!entry.orderId && entry.orderId !== "—" && <DetailRows rows={[[`Settlement for ${entry.orderId}`, formatMoney(entry.settlementAmount)]]} />}
          </View>
          <Notice message={entry.adminNotes} warning={["failed", "rejected", "cancelled"].includes(String(entry.status).toLowerCase())} />
          <Notice message={error} error />
          <Button title="Download receipt CSV" outline icon="download-outline" onPress={receipt} />
          <Button title="Close" onPress={onClose} />
        </ScrollView>
      </View>
    </View>
  </Modal>;
}

export default function TransactionsScreen({ role, transactions = [], onNavigate }) {
  return role === "seller" ? <SellerTransactions transactions={transactions} onNavigate={onNavigate} /> : <ResellerTransactions transactions={transactions} />;
}

function SellerTransactions({ transactions, onNavigate }) {
  const [draft, setDraft] = useState(initialFilters);
  const [applied, setApplied] = useState(null);
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(10);
  const [result, setResult] = useState(null);
  const [selected, setSelected] = useState(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [exportMessage, setExportMessage] = useState("");
  const update = (key, value) => setDraft(current => ({ ...current, [key]: value }));

  useEffect(() => {
    if (!applied && page === 1 && limit === 10) return;
    let active = true;
    setLoading(true);
    setError("");
    api.transactions("seller", makeQuery(applied || initialFilters, page, limit))
      .then(data => { if (active) setResult(data); })
      .catch(failure => { if (active) { setResult(null); setError(failure.message); } })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [applied, page, limit, transactions]);

  const listing = applied || page > 1 || limit !== 10 ? result : transactions;
  const summary = listing?.summary || transactions?.summary;
  const rows = rowsFrom(listing);
  const pagination = listing?.pagination;
  useEffect(() => {
    if (draft === initialFilters) return;
    const timer = setTimeout(() => {
      const valid = date => !date || /^\d{4}-\d{2}-\d{2}$/.test(date) && !Number.isNaN(new Date(date).getTime()) && new Date(date).toISOString().slice(0, 10) === date;
      if (draft.period === "custom" && (!valid(draft.from) || !valid(draft.to) || (draft.from && draft.to && draft.from > draft.to))) {
        setError("Enter a valid date range in YYYY-MM-DD format.");
        return;
      }
      setSelected(null);
      setResult(null);
      setError("");
      setPage(1);
      setApplied(draft);
    }, 250);
    return () => clearTimeout(timer);
  }, [draft]);

  const exportStatement = async () => {
    setExporting(true);
    setExportMessage("");
    setError("");
    try {
      setExportMessage(await exportSellerStatement(makeQuery(applied || initialFilters, 1, 100)) || "");
    } catch (failure) {
      setError(failure.message);
    } finally {
      setExporting(false);
    }
  };

  const filters = [
    { label: "Date range", key: "period", options: periods },
    { label: "Type", key: "type", options: choices(types) },
    { label: "Status", key: "status", options: choices(statuses) },
  ];
  const pageSizes = [10, 25, 50, 100].map(size => [size, String(size)]);
  const metrics = summary ? [
    ["Available Balance", summary.availableBalance, colors.primaryDark],
    ["Pending Settlement", summary.pendingSettlement, colors.primaryDark],
    ["Total Credit", summary.totalCredit, success.color],
    ["Total Debit", summary.totalDebit, danger.color],
    ["Today's Credit", summary.todayCredit, success.color],
    ["Today's Debit", summary.todayDebit, danger.color],
  ] : [];

  return <View style={styles.stack}>
    <Pressable accessibilityRole="link" onPress={() => onNavigate("wallet")} style={styles.back}>
      <Ionicons name="arrow-back" size={17} color={colors.primaryDark} />
      <Text style={styles.link}>Back to wallet</Text>
    </Pressable>
    <Text style={styles.heading} accessibilityRole="header">Wallet Request Transactions</Text>
    {!!metrics.length && <View style={styles.summary}>
      {metrics.map(([label, value, color]) => <View key={label} style={styles.metric}>
        <Text style={styles.muted}>{label}</Text>
        <Text style={[styles.amount, { color }]}>{formatMoney(value)}</Text>
      </View>)}
    </View>}
    <View style={styles.section}>
      <Field label="Search transactions" placeholder="Order ID, transaction ID, customer or amount" value={draft.q} onChangeText={value => update("q", value)} />
      {filters.map(filter => <SelectMenu key={filter.key} label={filter.label} options={filter.options} value={draft[filter.key]} onChange={value => update(filter.key, value)} />)}
      {draft.period === "custom" && <>
        <Field label="From (YYYY-MM-DD)" value={draft.from} onChangeText={value => update("from", value)} />
        <Field label="To (YYYY-MM-DD)" value={draft.to} onChangeText={value => update("to", value)} />
      </>}
      <Button title="Export statement CSV" icon="download-outline" outline onPress={exportStatement} loading={exporting} disabled={loading} />
    </View>
    <Notice message={error} error />
    <Notice message={exportMessage} />
    {loading && <Text style={styles.muted} accessibilityLiveRegion="polite">Loading transactions…</Text>}
    {!loading && !!rows.length && <View style={styles.results}>
      {rows.map(entry => <Pressable key={entry._id} accessibilityRole="button" onPress={() => setSelected(entry)} style={styles.transaction}>
        <View style={styles.grow}>
          <View style={styles.date}>
            <Ionicons name={entry.type === "Credit" ? "arrow-up" : "arrow-down"} size={15} color={typeTone(entry.type).color} />
            <Text style={styles.muted}>{sellerDate(entry.date)}</Text>
          </View>
          <Text style={styles.strong}>{entry.description || entry.transactionId}</Text>
        </View>
        <View style={styles.transactionAmount}>
          <Text style={[styles.amount, { color: typeTone(entry.type).color }]}>{signedAmount(entry.type, entry.amount)}</Text>
          <Badge value={entry.status} tone={statusTone(entry.status)} />
        </View>
      </Pressable>)}
    </View>}
    {!loading && !error && !rows.length && <EmptyState title="No matching transactions" />}
    {!!pagination && <View style={styles.section}>
      <Text style={styles.muted}>Page {pagination.page} of {Math.max(1, pagination.pages)} · {pagination.total} transactions</Text>
      <SelectMenu label="Rows per page" value={limit} options={pageSizes} onChange={value => { setPage(1); setLimit(value); }} />
      {pagination.pages > 1 && <>
        <Button title="Previous page" outline disabled={loading || page <= 1} onPress={() => setPage(page - 1)} />
        <Button title="Next page" outline disabled={loading || page >= pagination.pages} onPress={() => setPage(page + 1)} />
      </>}
    </View>}
    {selected && <TransactionDetails entry={selected} onClose={() => setSelected(null)} />}
  </View>;
}

function ResellerTransactions({ transactions }) {
  const [query, setQuery] = useState("");
  const [error, setError] = useState("");
  const rows = rowsFrom(transactions.transactions || transactions).filter(entry => JSON.stringify(entry).toLowerCase().includes(query.toLowerCase()));
  return <View style={{ gap: 13 }}>
    <Field label="Search transactions" value={query} onChangeText={setQuery} />
    <Notice message={error} error />
    {rows.map((entry, index) => <DataRow key={entry._id || index} title={entry.description || entry.type || entry.order?.orderNumber || "Transaction"} subtitle={[entry.status, dateLabel(entry.createdAt || entry.date)].filter(Boolean).join(" · ")} right={formatMoney(entry.amount ?? entry.netAmount)} />)}
    {!rows.length && <EmptyState title="No matching transactions" />}
    <Button title="Export transactions CSV" outline onPress={() => exportCsv("transactions.csv", [["Date", "Description", "Status", "Amount"], ...rows.map(entry => [entry.createdAt || entry.date, entry.description || entry.type, entry.status, entry.amount ?? entry.netAmount])]).catch(failure => setError(failure.message))} />
  </View>;
}


const styles = StyleSheet.create({
  stack: { gap: 13 },
  heading: { color: colors.ink, fontSize: 21, fontWeight: "900" },
  subhead: { color: colors.ink, fontSize: 16, fontWeight: "800" },
  strong: { color: colors.ink, fontSize: 14, fontWeight: "750" },
  muted: { color: colors.muted, fontSize: 12, lineHeight: 17 },
  grow: { flex: 1, minWidth: 0, gap: 4 },
  amount: { fontSize: 16, fontWeight: "800" },
  badge: { paddingHorizontal: 8, paddingVertical: 4, overflow: "hidden", borderRadius: 7, fontSize: 11, fontWeight: "800", alignSelf: "flex-start" },
  badges: { flexDirection: "row", flexWrap: "wrap", gap: 6 },
  back: { flexDirection: "row", alignItems: "center", alignSelf: "flex-start", gap: 6, minHeight: 44 },
  link: { color: colors.primaryDark, fontWeight: "800" },
  summary: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  metric: { width: "48%", flexGrow: 1, gap: 5, padding: 12, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.line, borderRadius: 10 },
  section: { ...portalPanel, gap: 10, padding: 13 },
  results: { gap: 8 },
  transaction: { ...portalPanel, flexDirection: "row", alignItems: "center", gap: 12, padding: 12 },
  date: { flexDirection: "row", alignItems: "center", gap: 5 },
  transactionAmount: { alignItems: "flex-end", gap: 5 },
  overlay: { flex: 1, justifyContent: "center", padding: 14, backgroundColor: "#0008" },
  dialog: { width: "100%", maxWidth: 540, maxHeight: "90%", alignSelf: "center", borderRadius: 14, backgroundColor: colors.surface },
  dialogBody: { padding: 14, gap: 12 },
  line: { flexDirection: "row", alignItems: "flex-start", gap: 8 },
  close: { padding: 10, borderRadius: 8, backgroundColor: colors.canvas },
  hero: { padding: 12, gap: 7, borderRadius: 10 },
  detailRow: { flexDirection: "row", alignItems: "baseline", gap: 10, paddingVertical: 4 },
  detailValue: { maxWidth: "66%", flexShrink: 1, textAlign: "right" },
});
