import { TrendingUp, WalletCards } from "lucide-react";
import Empty from "./Empty.jsx";
import { money } from "./portalUtils.js";
import { date, earning } from "./utils.js";

export default function ResellerEarningsPage({ wallet, orders }) {
  return (
    <section className="resellerFinancePage">
      <h2>My Earnings</h2>
      <section className="resellerFinanceBalance">
        <div className="resellerFinanceHeading">
          <h3>Available balance</h3>
          <WalletCards className="resellerEarningsIcon" aria-hidden="true" />
        </div>
        <strong className="resellerFinanceAmount">{money(wallet.balance)}</strong>
        <div className="resellerFinanceCredited">
          <TrendingUp size={20} aria-hidden="true" />
          <span>Total credited</span>
          <strong>{money(wallet.totalCredited)}</strong>
        </div>
      </section>
      {orders.length > 0 ? (
        <ul className="resellerEarningsList" aria-label="Order earnings">
          {orders.map((order) => {
            const { status, releaseAt } = order.resellerAttribution || {};
            return (
              <li key={order._id} className="resellerPanel">
                <div>
                  <strong>{order.orderNumber}</strong>
                  <small>{(status || "pending").replaceAll("_", " ")}{releaseAt ? ` · Release ${date(releaseAt)}` : ""}</small>
                </div>
                <strong>{money(earning(order))}</strong>
              </li>
            );
          })}
        </ul>
      ) : <Empty><strong>No earnings yet</strong><br />Earnings become available after delivery and the return window.</Empty>}
    </section>
  );
}
