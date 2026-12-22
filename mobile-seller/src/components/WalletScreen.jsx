import { Ionicons } from "@expo/vector-icons";
import { useState } from "react";
import { Modal, Platform, Pressable, ScrollView, StyleSheet, useWindowDimensions, View } from "react-native";
import { Text } from "@/components/Typography";
import SellerTransactionCard from "@/components/SellerTransactionCard";
import { Button, DataRow, EmptyState, Field, Notice } from "@/components/Ui";
import { formatMoney, productThumbnail, rowsFrom } from "@/lib/api";
import { exportSellerStatement } from "@/lib/files";
import { colors, portalPanel, resellerPalette, sellerGradient, taskTones, usePartnerTheme } from "@/theme";

function WalletAction({ title, icon, tone, onPress }) {
  return <Pressable accessibilityRole="button" onPress={onPress}
    style={({ pressed }) => [styles.quickAction, { backgroundColor: tone.backgroundColor, opacity: pressed ? 0.75 : 1 }]}>
    <View style={[styles.actionIcon, { backgroundColor: tone.color }]}>
      <Ionicons name={icon} size={20} color="#fff" />
    </View>
    <Text style={{ flex: 1, fontWeight: "800", color: tone.color }}>{title}</Text>
    <Ionicons name="chevron-forward" size={18} color={tone.color} />
  </Pressable>;
}

const walletViolet = resellerPalette.violet.color;
const walletBlue = resellerPalette.blue.color;


const walletTones = {
  green: { ink: colors.success, accent: colors.success, tint: "#e4f8ee", border: "#c3ecda" },
  red: { ink: colors.danger, accent: colors.danger, tint: "#fdecea", border: "#f4cdc8" },
  mint: { ink: "#0c684a", accent: "#16805e", tint: "#e0f6ef", border: "#bfe8da" },
  neutral: { ink: "#414b5c", accent: "#556174", tint: "#edf1f6", border: "#dbe2ec" },
};

function WalletMetric({ label, value, detail, icon, tone, compact }) {
  const { ink, accent, tint, border } = walletTones[tone];
  const gradient = `linear-gradient(145deg, #ffffff, ${tint} 88%)`;
  return <View style={[styles.panel, styles.metricCard, !compact && styles.metric,
    { backgroundColor: tint, borderColor: border },
    Platform.select({ web: { backgroundImage: gradient }, default: { experimental_backgroundImage: gradient } })]}>
    <View pointerEvents="none" style={[styles.metricGlow, { backgroundColor: tint, borderColor: border }]} />
    <View style={[styles.metricIcon, { backgroundColor: accent }]}>
      <Ionicons name={icon} size={20} color={colors.surface} />
    </View>
    <Text style={styles.metricLabel}>{label}</Text>
    <Text style={[styles.metricValue, { color: ink }]}>{formatMoney(value)}</Text>
    <Text style={styles.muted}>{detail}</Text>
  </View>;
}

export default function WalletScreen({ role, user, wallet = {}, withdrawals = [], transactions = [], onSellerOtp, onSellerWithdraw, onResellerWithdraw, onRefresh, busy, onNavigate }) {
  const theme = usePartnerTheme();
  const { width, fontScale } = useWindowDimensions();
  const [withdrawOpen, setWithdrawOpen] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [statementError, setStatementError] = useState("");
  const [statementNotice, setStatementNotice] = useState("");
  const [amount, setAmount] = useState("");
  const [otp, setOtp] = useState("");
  const [challengeId, setChallengeId] = useState("");
  const [verified, setVerified] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const balance = Number(role === "seller" ? wallet.walletBalance : wallet.balance) || 0;
  const seller = role === "seller";
  const canWithdraw = !seller || (user?.approvalStatus === "approved" && Boolean(wallet.bankDetails?.verifiedAt));
  const payouts = wallet.payouts || [];
  const pending = withdrawals.filter(entry => ["pending", "approved"].includes(entry.status))
    .reduce((sum, entry) => sum + Number(entry.amount || 0), 0);
  const commission = payouts.reduce((sum, entry) => sum + Number(entry.commissionAmount || 0), 0);
  const monthStart = new Date();
  monthStart.setDate(1);
  monthStart.setHours(0, 0, 0, 0);
  const nextMonth = new Date(monthStart);
  nextMonth.setMonth(nextMonth.getMonth() + 1);
  const earningsByWeek = [0, 0, 0, 0, 0];
  for (const entry of payouts) {
    const date = new Date(entry.createdAt || entry.paidAt || 0);
    if (date >= monthStart && date < nextMonth) {
      earningsByWeek[Math.floor((date.getDate() - 1) / 7)] += Number(entry.netAmount) || 0;
    }
  }
  const monthEarnings = earningsByWeek.reduce((sum, value) => sum + value, 0);
  const peakEarnings = Math.max(1, ...earningsByWeek.map(Math.abs));
  const bank = wallet.bankDetails || {};
  const sellerHistory = role === "seller" ? rowsFrom(transactions) : [];
  const history = role === "seller"
    ? sellerHistory.length ? sellerHistory : [
      ...payouts.map(entry => ({
        ...entry, type: entry.netAmount < 0 ? "Debit" : "Credit", status: "Completed",
        description: entry.description || entry.product?.name || "Order settlement", date: entry.settledAt || entry.createdAt,
      })),
      ...(wallet.adjustments || []).map(entry => ({ ...entry, type: "Debit", status: "Completed", date: entry.createdAt })),
      ...(wallet.repayments || []).map(entry => ({ ...entry, description: "Wallet repayment", type: "Credit", status: "Completed", date: entry.paidAt || entry.createdAt })),
      ...withdrawals.map(entry => ({
        ...entry, description: "Withdrawal to Bank A/c", type: "Debit",
        status: ({ paid: "Success", approved: "Processing", pending: "Pending", rejected: "Rejected" })[entry.status] || entry.status,
        date: entry.paidAt || entry.createdAt,
      })),
    ].sort((a, b) => new Date(b.date || 0) - new Date(a.date || 0))
    : [...(wallet.transactions || transactions || []), ...withdrawals]
      .sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0));
  const request = async () => {
    setError("");
    setNotice("");
    try {
      if (!Number.isFinite(Number(amount)) || Number(amount) <= 0 || Number(amount) > balance) throw new Error("Enter a positive amount within your available balance.");
      if (role === "seller" && !challengeId) {
        const result = await onSellerOtp({ amount: Number(amount) });
        setChallengeId(result.challengeId);
        setNotice(result.message || "Enter the code sent to your seller email.");
        return;
      }
      if (role === "seller" && challengeId) {
        if (!verified) {
          await onSellerOtp({ amount: Number(amount), challengeId, otp: otp.trim() });
          setVerified(true);
        }
        await onSellerWithdraw(Number(amount), challengeId);
      } else {
        await onResellerWithdraw(Number(amount));
      }
      setAmount("");
      setOtp("");
      setChallengeId("");
      setVerified(false);
      setNotice("Withdrawal request submitted.");
      setWithdrawOpen(false);
    } catch (requestError) {
      setError(requestError.message);
    }
  };
  const downloadStatement = async () => {
    setExporting(true);
    setStatementError("");
    setStatementNotice("");
    try {
      setStatementNotice(await exportSellerStatement() || "");
    } catch (failure) {
      setStatementError(failure.message);
    } finally {
      setExporting(false);
    }
  };
  const withdrawalForm = <>
      {seller && !canWithdraw
        ? <Notice warning message="Complete KYC approval and verify bank details before requesting a withdrawal." />
        : null}
      <Notice message={notice} />
      <Notice message={error} error />
      <Field label="Amount (₹)" value={amount} onChangeText={value => { setAmount(value); setChallengeId(""); setOtp(""); setVerified(false); }} keyboardType="decimal-pad" placeholder="Enter an amount" />
      {seller && challengeId && !verified ? <Field label="Email verification code" value={otp} onChangeText={value => setOtp(value.replace(/\D/g, "").slice(0, 6))} keyboardType="number-pad" maxLength={6} /> : null}
      <Button title={role === "seller" ? challengeId ? verified ? "Retry withdrawal" : "Verify code & request withdrawal" : "Send withdrawal code" : "Request withdrawal"} color={seller ? undefined : walletViolet} loading={busy} onPress={request} disabled={!amount || balance <= 0 || !canWithdraw || (seller && !!challengeId && !verified && otp.length !== 6)} />
      {seller && challengeId && <Button title="Send a new code" outline disabled={busy} onPress={() => { setChallengeId(""); setOtp(""); setVerified(false); setNotice(""); setError(""); }} />}
  </>;
  const compact = width / Math.max(fontScale, 1) < 360;

  return (
    <View style={styles.stack}>
      {seller ? <>
        <View style={styles.stack}>
          <Text style={styles.heading} accessibilityRole="header">Seller Wallet</Text>
          <Text style={styles.muted}>Manage your earnings, withdrawals and transactions.</Text>
          <View style={compact ? styles.stack : styles.row}>
            <View style={!compact && styles.action}><Button title="Add Funds" icon="add-outline" color={colors.success} onPress={() => onNavigate("fund-wallet")} /></View>
            <View style={!compact && styles.action}><Button title="Withdraw Now" icon="cash-outline" color={colors.danger} onPress={() => setWithdrawOpen(true)} /></View>
          </View>
        </View>
        <View style={compact ? styles.stack : styles.row}>
          <WalletMetric compact={compact} label="Total Balance" value={balance} detail="Available in your wallet" icon="wallet-outline" tone="green" />
          <WalletMetric compact={compact} label="Withdrawable Balance" value={Math.max(0, balance)} detail="Available for withdrawal" icon="cash-outline" tone="red" />
        </View>
        <View style={compact ? styles.stack : styles.row}>
          <WalletMetric compact={compact} label="Total Commission" value={commission} detail="All-time admin commission" icon="stats-chart-outline" tone="mint" />
          <WalletMetric compact={compact} label="Pending Balance" value={pending} detail="Processing withdrawal amount" icon="notifications-outline" tone="neutral" />
        </View>
        {balance < 0 && <Notice warning message={`Wallet amount due: ${formatMoney(-balance)}.`} />}
        {!withdrawOpen && <Notice message={notice} />}
        <View style={styles.panel}>
          <Text style={styles.title} accessibilityRole="header">Wallet Overview</Text>
          <View style={styles.earnings}>
            <Text style={styles.metricLabel}>This Month Earnings</Text>
            <Text style={[styles.metricValue, { color: colors.success }]}>{formatMoney(monthEarnings)}</Text>
            <Text style={styles.muted}>Completed product deliveries</Text>
            {earningsByWeek.some(Boolean) && <View style={styles.chart} accessibilityRole="image" accessibilityLabel={earningsByWeek.map((value, week) => `From day ${week * 7 + 1}, ${formatMoney(value)}`).join(". ")}>
              {earningsByWeek.map((value, week) => <View key={week} style={styles.chartColumn}>
                <View style={styles.chartBarArea}>
                  <View style={[styles.chartBar, { height: Math.max(2, Math.abs(value) / peakEarnings * 55), backgroundColor: value < 0 ? colors.danger : colors.success }]} />
                </View>
                <Text style={styles.muted}>{week * 7 + 1}</Text>
              </View>)}
            </View>}
          </View>
          <Button title="View Statement" outline onPress={() => onNavigate("transactions")} />
        </View>
        <View style={[styles.panel, styles.withdrawPromo]}>
          <Text style={styles.promoTitle} accessibilityRole="header">Withdraw Money</Text>
          <Text style={styles.promoText}>Transfer your earnings to your bank account securely.</Text>
          <Button title="Withdraw Now" outline color={colors.danger} onPress={() => setWithdrawOpen(true)} />
        </View>
        <View style={styles.panel}>
          <Text style={styles.title} accessibilityRole="header">Account Details</Text>
          <DataRow icon="business-outline" title={bank.bankName || "Bank details not added"}
            subtitle={bank.accountNumber ? `${bank.accountType || "Account"} · •••• ${String(bank.accountNumber).slice(-4)}${bank.ifsc ? ` · IFSC ${bank.ifsc}` : ""}` : "Add an account to withdraw funds"}
            status={bank.verifiedAt ? "Verified" : undefined} statusStyle={styles.verified} />
          <Button title={bank.accountNumber ? "Change Account" : "Add Bank Account"} outline onPress={() => onNavigate("bank")} />
        </View>
      </> : <>
        <View style={styles.resellerBalance}>
          <View style={styles.resellerHeading}>
            <View style={[styles.resellerIcon, styles.balanceIcon]}>
              <Ionicons name="wallet-outline" size={22} color="#fff" />
            </View>
            <Text style={[styles.balanceLabel, styles.resellerLabel, styles.balanceCaption]}>Available wallet balance</Text>
          </View>
          <Text style={styles.balanceValue}>{formatMoney(balance)}</Text>
          <View style={styles.creditedRow}>
            <Ionicons name="arrow-down-circle-outline" size={18} color="#ffdfa0" />
            <Text style={[styles.balanceNote, styles.resellerLabel, styles.balanceCaption]}>Total credited</Text>
            <Text style={styles.creditedValue}>{formatMoney(wallet.totalCredited)}</Text>
          </View>
          <Button title="Add money" icon="add-circle-outline" tone={resellerPalette.gold} outline onPress={() => onNavigate("fund-wallet")} />
        </View>
        <View style={[styles.panel, styles.resellerWithdrawal]}>
          <View style={styles.resellerHeading}>
            <View style={[styles.resellerIcon, styles.withdrawIcon]}>
              <Ionicons name="arrow-up-circle-outline" size={23} color={walletViolet} />
            </View>
            <Text style={[styles.title, styles.resellerLabel, { color: walletViolet }]} accessibilityRole="header">Withdraw earnings</Text>
          </View>
          {withdrawalForm}
        </View>
      </>}
      <View style={[styles.panel, !seller && styles.resellerActivity]}>
        <View style={styles.activityHeader}>
          {seller ? (
            <Text style={styles.title} accessibilityRole="header">Recent Transactions</Text>
          ) : (
            <View style={styles.resellerHeading}>
              <View style={[styles.resellerIcon, styles.activityIcon]}>
                <Ionicons name="time-outline" size={23} color={walletBlue} />
              </View>
              <Text style={[styles.title, styles.resellerActivityTitle]} accessibilityRole="header">Wallet activity</Text>
            </View>
          )}
          {seller && <Pressable accessibilityRole="link" accessibilityLabel="View all transactions"
            style={styles.activityLink} onPress={() => onNavigate("transactions")}>
            <Text style={{ color: theme.primary, fontWeight: "800" }}>View All</Text>
          </Pressable>}
        </View>
        {!history.length ? seller ? (
          <EmptyState title="No wallet activity" detail="Payouts, credits, withdrawals and wallet transactions will appear here." icon="wallet-outline" />
        ) : (
          <View style={styles.resellerEmpty}>
            <View style={[styles.resellerIcon, styles.activityIcon]}>
              <Ionicons name="receipt-outline" size={23} color={walletBlue} />
            </View>
            <Text style={styles.resellerEmptyTitle}>No wallet activity</Text>
            <Text style={[styles.muted, styles.resellerEmptyText]}>Payouts, credits, withdrawals and wallet transactions will appear here.</Text>
          </View>
        ) : seller ? history.slice(0, 5).map((entry, index) => (
          <SellerTransactionCard key={entry._id || index} entry={entry} />
        )) : history.map((entry, index) => {
          const order = entry.order?.orderNumber || entry.orderNumber;
          const heading = entry.product?.name || entry.description || entry.type || order || "Wallet entry";
          const amount = entry.netAmount ?? entry.amount ?? entry.payoutAmount ?? 0;
          return <DataRow key={entry._id || `${heading}-${index}`} title={heading}
            image={productThumbnail(entry.product)} status={entry.status || entry.type || "Processed"}
            subtitle={new Date(entry.createdAt || entry.paidAt || Date.now()).toLocaleDateString()}
            right={formatMoney(amount)} icon="swap-horizontal-outline" />;
        })}
        {!seller && <Button title="Refresh wallet" outline icon="refresh-outline" color={walletBlue} onPress={onRefresh} />}
      </View>
      {seller && <View style={styles.panel}>
        <Text style={styles.title} accessibilityRole="header">Quick Actions</Text>
        <WalletAction tone={taskTones.rose} title="Withdraw Money" icon="cash-outline" onPress={() => setWithdrawOpen(true)} />
        <WalletAction tone={taskTones.emerald} title="View Settlements" icon="receipt-outline" onPress={() => onNavigate("payouts")} />
        <WalletAction tone={taskTones.blue} title="Transaction History" icon="swap-horizontal-outline" onPress={() => onNavigate("transactions")} />
        <Button tone={taskTones.violet} title="Download Statement" icon="download-outline" outline loading={exporting} onPress={downloadStatement} />
        <Notice message={statementNotice} />
        <Notice message={statementError} error />
      </View>}
      {seller && <View style={styles.panel}>
        <Text style={styles.title} accessibilityRole="header">Important Information</Text>
        <Text style={styles.muted}>Complete your bank details before requesting a withdrawal.</Text>
        <Text style={styles.muted}>Withdrawals are processed after admin approval. Rejected requests return to your wallet.</Text>
        <WalletAction tone={taskTones.amber} title="Wallet support" icon="help-circle-outline" onPress={() => onNavigate("support")} />
      </View>}
      {seller && <Button tone={taskTones.teal} title="Refresh wallet" outline icon="refresh-outline" onPress={onRefresh} />}
      {seller && <Modal visible={withdrawOpen} transparent animationType="fade" onRequestClose={() => setWithdrawOpen(false)}>
        <View style={styles.overlay}>
          <ScrollView style={styles.dialog} contentContainerStyle={styles.dialogContent} keyboardShouldPersistTaps="handled">
            <Text style={styles.heading} accessibilityRole="header">Withdraw Money</Text>
            <Text style={styles.muted}>Available balance {formatMoney(balance)}</Text>
            {withdrawalForm}
            <Button title="Close" outline onPress={() => setWithdrawOpen(false)} />
          </ScrollView>
        </View>
      </Modal>}
    </View>
  );
}

const styles = StyleSheet.create({
  quickAction: { flexDirection: "row", alignItems: "center", gap: 12, padding: 12, borderRadius: 14 },
  actionIcon: { width: 38, height: 38, borderRadius: 12, alignItems: "center", justifyContent: "center" },
  resellerBalance: {
    backgroundColor: resellerPalette.hero.deep,
    ...sellerGradient(resellerPalette.hero.gradient),
    borderRadius: 20,
    padding: 17,
    gap: 12,
  },
  resellerHeading: { flexDirection: "row", alignItems: "center", gap: 9 },
  resellerLabel: { flex: 1 },
  resellerIcon: { width: 40, height: 40, borderRadius: 12, alignItems: "center", justifyContent: "center" },
  balanceIcon: { backgroundColor: "#ffffff26" },
  balanceCaption: { color: "#f3eaff" },
  withdrawIcon: { backgroundColor: "#ead9ff" },
  activityIcon: { backgroundColor: "#dbe9ff" },
  creditedRow: { flexDirection: "row", alignItems: "center", gap: 10, backgroundColor: "#ffffff20", padding: 11, borderRadius: 10 },
  creditedValue: { color: "#fff", fontWeight: "800", textAlign: "right", flexShrink: 1 },
  resellerWithdrawal: { backgroundColor: resellerPalette.violet.backgroundColor, borderColor: "#e7d4fa" },
  resellerActivity: { backgroundColor: resellerPalette.blue.backgroundColor, borderColor: "#d4e5fa" },
  resellerActivityTitle: { color: walletBlue, flexShrink: 1 },
  resellerEmpty: { padding: 16, gap: 6, alignItems: "center", backgroundColor: "#f8fbff", borderRadius: 12 },
  resellerEmptyTitle: { color: walletBlue, fontWeight: "800", textAlign: "center" },
  resellerEmptyText: { textAlign: "center" },
  activityHeader: { flexDirection: "row", flexWrap: "wrap", justifyContent: "space-between", alignItems: "center", columnGap: 8 },
  activityLink: { minHeight: 44, justifyContent: "center" },
  stack: { gap: 13 },
  row: { flexDirection: "row", gap: 12 },
  action: { flex: 1 },
  panel: { ...portalPanel, gap: 12, padding: 14 },
  metric: { flexGrow: 1, flexBasis: 0, minWidth: 0, gap: 7 },
  metricCard: { overflow: "hidden" },
  metricGlow: { position: "absolute", width: 90, height: 90, borderRadius: 45, top: -33, right: -26, borderWidth: 1 },
  metricIcon: { width: 36, height: 36, borderRadius: 9, justifyContent: "center", alignItems: "center" },
  metricLabel: { color: colors.ink, fontSize: 13, fontWeight: "800" },
  metricValue: { fontSize: 21, fontWeight: "900" },
  heading: { color: colors.ink, fontSize: 24, fontWeight: "900" },
  muted: { color: colors.muted, fontSize: 12, lineHeight: 17 },
  earnings: { gap: 5, padding: 14, borderRadius: 9, backgroundColor: colors.successSoft },
  chart: { flexDirection: "row", marginTop: 6, gap: 8 },
  chartColumn: { flex: 1, alignItems: "center", gap: 4 },
  chartBarArea: { width: "100%", height: 55, justifyContent: "flex-end", alignItems: "center", borderBottomWidth: 1, borderColor: "#e5dcfa" },
  chartBar: { width: "60%", maxWidth: 25, borderTopLeftRadius: 4, borderTopRightRadius: 4 },
  withdrawPromo: { backgroundColor: colors.danger, borderColor: colors.danger },
  promoTitle: { color: colors.surface, fontSize: 18, fontWeight: "900" },
  promoText: { color: colors.surface, fontSize: 13 },
  verified: { color: colors.success, fontWeight: "800", fontSize: 12 },
  overlay: { flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: "#0008", padding: 18 },
  dialog: { flexGrow: 0, width: "100%", maxWidth: 460, maxHeight: "90%", backgroundColor: colors.surface, borderRadius: 16 },
  dialogContent: { padding: 18, gap: 12 },
  balanceLabel: { fontSize: 13, fontWeight: "700" },
  balanceValue: { color: "white", fontSize: 31, fontWeight: "900" },
  balanceNote: { fontSize: 12, marginTop: 4 },
  title: { color: colors.ink, fontSize: 18, fontWeight: "900", marginTop: 5 },
});
