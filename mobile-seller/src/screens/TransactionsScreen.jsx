import { Ionicons } from "@expo/vector-icons";
import { useEffect, useState } from "react";
import { Modal, Pressable, ScrollView, StyleSheet, View } from "react-native";
import { Text } from "@/components/Typography";
import SellerTransactionCard, { Badge, danger, sellerDate, signedAmount, statusTone, success, typeTone } from "@/components/SellerTransactionCard";
import { Button, DataRow, EmptyState, Field, Notice, SelectMenu } from "@/components/Ui";
import { api, formatMoney, productThumbnail, rowsFrom } from "@/lib/api";
import { colors, portalPanel, taskTones } from "@/theme";
import { exportCsv, exportSellerStatement } from "@/lib/files";

const initialFilters = { q: "", period: "all", type: "All", status: "All", from: "", to: "" };
const periods = [["all", "All dates"], ["today", "Today"], ["yesterday", "Yesterday"], ["week", "This week"], ["month", "This month"], ["last_month", "Last month"], ["custom", "Custom"]];
const statuses = ["All", "Pending", "Processing", "Completed", "Success", "Failed", "Rejected", "Cancelled"];
const types = ["All", "Credit", "Debit"];
const choices = values => values.map(value => [value, value]);
const pageSizes = [10, 25, 50, 100].map(size => [size, String(size)]);
const filters = [
  { label: "Date range", key: "period", options: periods, icon: "calendar-outline",
    optionIcons: { all: "calendar-outline", today: "today-outline", yesterday: "arrow-back-circle-outline", week: "calendar-number-outline", month: "grid-outline", last_month: "time-outline", custom: "options-outline" },
    optionColors: { all: taskTones.violet, today: taskTones.emerald, yesterday: taskTones.amber, week: taskTones.blue, month: taskTones.teal, last_month: taskTones.rose, custom: taskTones.violet } },
  { label: "Type", key: "type", options: choices(types), icon: "swap-vertical-outline",
    optionIcons: { All: "layers-outline", Credit: "arrow-up-circle-outline", Debit: "arrow-down-circle-outline" },
    optionColors: { All: taskTones.violet, Credit: typeTone("Credit"), Debit: typeTone("Debit") } },
  { label: "Status", key: "status", options: choices(statuses), icon: "filter-outline",
    optionIcons: { All: "layers-outline", Pending: "time-outline", Processing: "sync-outline", Completed: "checkmark-done-outline", Success: "checkmark-circle-outline", Failed: "alert-circle-outline", Rejected: "ban-outline", Cancelled: "close-circle-outline" },
    optionColors: { All: taskTones.violet, Pending: statusTone("Pending"), Processing: taskTones.blue, Completed: success, Success: success, Failed: danger, Rejected: taskTones.rose, Cancelled: statusTone("All") } },
];
const pageSizeIcons = { 10: "list-outline", 25: "reader-outline", 50: "documents-outline", 100: "albums-outline" };
const pageSizeColors = { 10: taskTones.blue, 25: taskTones.teal, 50: taskTones.violet, 100: taskTones.amber };
const makeQuery = (filters, page, limit) => ({
  ...filters,
  from: filters.period === "custom" ? filters.from : "",
  to: filters.period === "custom" ? filters.to : "",
  page,
  limit,
});
const dateLabel = value => value ? new Date(value).toLocaleDateString("en-IN") : "";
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

  const metrics = summary ? [
    ["Available balance", summary.availableBalance, taskTones.violet, "wallet-outline"],
    ["Pending settlement", summary.pendingSettlement, taskTones.amber, "time-outline"],
    ["Total credit", summary.totalCredit, success, "arrow-up-circle-outline"],
    ["Total debit", summary.totalDebit, danger, "arrow-down-circle-outline"],
    ["Today's credit", summary.todayCredit, success, "today-outline"],
    ["Today's debit", summary.todayDebit, danger, "today-outline"],
  ] : [];


  return <View style={styles.stack}>
    <Pressable accessibilityRole="link" onPress={() => onNavigate("wallet")} style={styles.back}>
      <Ionicons name="arrow-back" size={17} color={colors.primaryDark} />
      <Text style={styles.link}>Back to wallet</Text>
    </Pressable>
    <Text style={styles.heading} accessibilityRole="header">Wallet Request Transactions</Text>
    {!!metrics.length && <View style={styles.summary}>
      {metrics.map(([label, value, tone, icon]) => <View key={label} style={[styles.metric, { backgroundColor: tone.backgroundColor }]}>
        <View style={styles.metricLabel}><Ionicons name={icon} size={17} color={tone.color} />
          <Text style={[styles.muted, { color: tone.color, flexShrink: 1 }]}>{label}</Text></View>
        <Text style={[styles.amount, { color: tone.color }]}>{formatMoney(value)}</Text>
      </View>)}
    </View>}
    <View style={styles.section}>
      <Text accessibilityRole="header" style={styles.subheading}>Filters</Text>
      <Field label="Search transactions" icon="search-outline" placeholder="Order ID, transaction ID, customer or amount" value={draft.q} onChangeText={value => update("q", value)} />
      <View style={styles.filterGrid}>
        {filters.map(({ key, ...appearance }) => <View key={key} style={styles.filterCell}>
          <SelectMenu {...appearance} value={draft[key]} onChange={value => update(key, value)} />
        </View>)}
      </View>
      {draft.period === "custom" && <>
        <Field label="From (YYYY-MM-DD)" value={draft.from} onChangeText={value => update("from", value)} />
        <Field label="To (YYYY-MM-DD)" value={draft.to} onChangeText={value => update("to", value)} />
      </>}
    </View>
    <View style={styles.historyHeading}>
      <Text accessibilityRole="header" style={styles.subheading}>Transaction history</Text>
      <Button title="Export CSV" icon="download-outline" tone={taskTones.teal} outline onPress={exportStatement} loading={exporting} disabled={loading} />
    </View>
    <Notice message={error} error />
    <Notice message={exportMessage} />
    {loading && <Text style={styles.muted} accessibilityLiveRegion="polite">Loading transactions…</Text>}
    {!loading && !!rows.length && <View style={styles.results}>
      {rows.map(entry => <SellerTransactionCard key={entry._id} entry={entry} onPress={() => setSelected(entry)} />)}
    </View>}
    {!loading && !error && !rows.length && <EmptyState title="No matching transactions" />}
    {!!pagination && <View style={styles.section}>
      <Text style={styles.muted}>Page {pagination.page} of {Math.max(1, pagination.pages)} · {pagination.total} transactions</Text>
      <SelectMenu label="Rows per page" value={limit} options={pageSizes} icon="list-outline" optionIcons={pageSizeIcons} optionColors={pageSizeColors} onChange={value => { setPage(1); setLimit(value); }} />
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
    {rows.map((entry, index) => <DataRow key={entry._id || index} title={entry.description || entry.type || entry.order?.orderNumber || "Transaction"} image={productThumbnail(entry.product)} status={entry.status} subtitle={dateLabel(entry.createdAt || entry.date)} right={formatMoney(entry.amount ?? entry.netAmount)} />)}
    {!rows.length && <EmptyState title="No matching transactions" />}
    <Button title="Export transactions CSV" outline onPress={() => exportCsv("transactions.csv", [["Date", "Description", "Status", "Amount"], ...rows.map(entry => [entry.createdAt || entry.date, entry.description || entry.type, entry.status, entry.amount ?? entry.netAmount])]).catch(failure => setError(failure.message))} />
  </View>;
}


const styles = StyleSheet.create({
  metricLabel: { flexDirection: "row", alignItems: "center", gap: 6 },
  filterGrid: { flexDirection: "row", flexWrap: "wrap", gap: 10 },
  filterCell: { flexGrow: 1, flexBasis: 128 },
  historyHeading: { flexDirection: "row", flexWrap: "wrap", justifyContent: "space-between", alignItems: "center", gap: 8 },
  subheading: { color: colors.ink, fontSize: 17, fontWeight: "800" },
  stack: { gap: 13 },
  heading: { color: colors.ink, fontSize: 21, fontWeight: "900" },
  subhead: { color: colors.ink, fontSize: 16, fontWeight: "800" },
  strong: { color: colors.ink, fontSize: 14, fontWeight: "750" },
  muted: { color: colors.muted, fontSize: 12, lineHeight: 17 },
  grow: { flex: 1, minWidth: 0, gap: 4 },
  amount: { fontSize: 16, fontWeight: "800" },
  badges: { flexDirection: "row", flexWrap: "wrap", gap: 6 },
  back: { flexDirection: "row", alignItems: "center", alignSelf: "flex-start", gap: 6, minHeight: 44 },
  link: { color: colors.primaryDark, fontWeight: "800" },
  summary: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  metric: { width: "48%", flexGrow: 1, gap: 5, padding: 12, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.line, borderRadius: 10 },
  section: { ...portalPanel, gap: 10, padding: 13 },
  results: { gap: 8 },
  overlay: { flex: 1, justifyContent: "center", padding: 14, backgroundColor: "#0008" },
  dialog: { width: "100%", maxWidth: 540, maxHeight: "90%", alignSelf: "center", borderRadius: 14, backgroundColor: colors.surface },
  dialogBody: { padding: 14, gap: 12 },
  line: { flexDirection: "row", alignItems: "flex-start", gap: 8 },
  close: { padding: 10, borderRadius: 8, backgroundColor: colors.canvas },
  hero: { padding: 12, gap: 7, borderRadius: 10 },
  detailRow: { flexDirection: "row", alignItems: "baseline", gap: 10, paddingVertical: 4 },
  detailValue: { maxWidth: "66%", flexShrink: 1, textAlign: "right" },
});
