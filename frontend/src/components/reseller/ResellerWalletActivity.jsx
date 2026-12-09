import { Clock, RefreshCw } from "lucide-react";
import { money } from "./portalUtils.js";
import { date } from "./utils.js";

export default function ResellerWalletActivity({ transactions = [], onRefresh }) {
  return (
    <section className="resellerPanel resellerWalletActivity">
      <h3 className="resellerFinanceHeading"><Clock size={23} aria-hidden="true" /> Wallet activity</h3>
      <div className="resellerOrderTable">
        <table>
          <thead><tr><th>Date</th><th>Description</th><th>Type</th><th>Amount</th><th>Balance</th></tr></thead>
          <tbody>
            {transactions.map((item) => (
              <tr key={item._id}>
                <td>{date(item.createdAt)}</td>
                <td>{item.description}{item.order?.orderNumber ? ` · ${item.order.orderNumber}` : ""}</td>
                <td>{item.type?.replaceAll("_", " ") || "—"}</td>
                <td>{item.type === "withdrawal_debit" ? "−" : "+"}{money(item.amount)}</td>
                <td>{item.balanceAfter == null ? "—" : money(item.balanceAfter)}</td>
              </tr>
            ))}
            {!transactions.length && <tr><td colSpan="5">No wallet transactions yet.</td></tr>}
          </tbody>
        </table>
      </div>
      <button className="resellerWalletRefresh" type="button" onClick={onRefresh}><RefreshCw size={17} aria-hidden="true" /> Refresh wallet</button>
    </section>
  );
}
