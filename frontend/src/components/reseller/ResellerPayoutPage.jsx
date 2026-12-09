import { ArrowUpCircle, WalletCards } from "lucide-react";
import { useState } from "react";
import { api } from "../../services/api.js";
import SellerWalletRepayment from "../SellerWalletRepayment.jsx";
import BankSummary from "./BankSummary.jsx";
import ResellerWalletActivity from "./ResellerWalletActivity.jsx";
import { money } from "./portalUtils.js";
import { date } from "./utils.js";

export default function ResellerPayoutPage({ wallet, withdrawals, onChanged, setStatus, onProfile }) {
  const [amount, setAmount] = useState("");
  const [busy, setBusy] = useState(false);
  const hasBank = Boolean(wallet.bankDetails?.accountNumber);
  const canWithdraw = hasBank && Number(amount) >= 1 && Number(amount) <= Number(wallet.balance);

  const submit = async (event) => {
    event.preventDefault();
    if (busy || !canWithdraw) return;
    setBusy(true);
    try {
      await api.requestResellerWithdrawal(Number(amount));
      setAmount("");
      setStatus("Withdrawal request sent to the administrator.");
      await onChanged();
    } catch (error) {
      setStatus(error.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="resellerFinancePage">
      <h2>Wallet / Withdraw</h2>
      <section className="resellerFinanceBalance resellerWalletHero">
        <div className="resellerFinanceHeading">
          <WalletCards size={22} aria-hidden="true" />
          <h3>Available wallet balance</h3>
        </div>
        <strong className="resellerFinanceAmount">{money(wallet.balance)}</strong>
        <div className="resellerFinanceCredited">
          <span>Total credited</span>
          <strong>{money(wallet.totalCredited)}</strong>
        </div>
        <SellerWalletRepayment role="reseller" wallet={wallet} onPaid={onChanged} showAddFunds triggerLabel="Add money" />
      </section>
      <form className="resellerPanel resellerWithdrawalForm" onSubmit={submit}>
        <h3 className="resellerFinanceHeading"><ArrowUpCircle size={23} aria-hidden="true" /> Withdraw earnings</h3>
        <label>
          Amount (₹)
          <input required type="number" min="1" max={wallet.balance} step="0.01" value={amount} placeholder="Enter an amount" onChange={(event) => setAmount(event.target.value)} />
        </label>
        <h4>Transfer will be sent to</h4>
        <BankSummary bank={wallet.bankDetails} />
        {!hasBank && <button className="rsTextButton" type="button" onClick={onProfile}>Add bank details</button>}
        <button className="resellerPrimary" disabled={busy || !canWithdraw}>{busy ? "Submitting…" : "Request withdrawal"}</button>
      </form>
      <ResellerWalletActivity transactions={wallet.transactions} onRefresh={onChanged} />
      <section className="resellerPanel resellerOrderTable">
        <h3>Withdrawal history</h3>
        <table>
          <thead><tr><th>Date</th><th>Amount</th><th>Bank</th><th>Status</th><th>Transaction details</th></tr></thead>
          <tbody>
            {withdrawals.map((item) => (
              <tr key={item._id}>
                <td>{date(item.createdAt)}</td>
                <td>{money(item.amount)}</td>
                <td>{item.bankSnapshot?.bankName}{item.bankSnapshot?.accountNumber && <><br /><small>•••• {item.bankSnapshot.accountNumber.slice(-4)}</small></>}</td>
                <td>{item.status}</td>
                <td>{item.paymentReference || item.note || "—"}</td>
              </tr>
            ))}
            {!withdrawals.length && <tr><td colSpan="5">No withdrawal requests yet.</td></tr>}
          </tbody>
        </table>
      </section>
    </section>
  );
}
