import { useEffect, useState } from "react";
import { api } from "../services/api.js";
import "../styles/product-engagement.css";

const dayKey = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata", year: "numeric", month: "2-digit", day: "2-digit" });
const dayLabel = new Intl.DateTimeFormat("en-IN", { dateStyle: "medium", timeZone: "UTC" });
const number = new Intl.NumberFormat("en-IN");
const formatDay = day => dayLabel.format(new Date(`${day}T00:00:00Z`));

function recentRange() {
  const parts = Object.fromEntries(dayKey.formatToParts(new Date()).map(({ type, value }) => [type, value]));
  const to = `${parts.year}-${parts.month}-${parts.day}`;
  const start = new Date(`${to}T00:00:00Z`);
  start.setUTCDate(start.getUTCDate() - 29);
  return { from: start.toISOString().slice(0, 10), to };
}

export default function DailyProductEngagement({ productId, role }) {
  const [range, setRange] = useState(recentRange);
  const [applied, setApplied] = useState(range);
  const [data, setData] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    api.dailyProductEngagement(role, productId, applied)
      .then(response => { if (active) setData(response); })
      .catch(error => { if (active) setError(error.message); });
    return () => { active = false; };
  }, [role, productId, applied]);

  const apply = event => {
    event.preventDefault();
    const [from, to] = [range.from, range.to].sort();
    const ordered = { from, to };
    setRange(ordered);
    setData(null);
    setError("");
    setApplied(ordered);
  };

  return (
    <section className="panel productEngagement">
      <h3>Engagement by date</h3>
      <p>Dates use India Standard Time. Impressions and clicks reflect activity collected since date tracking began.</p>
      <form className="engagementDateFilters" onSubmit={apply}>
        <label>From<input aria-label="From date" type="date" required value={range.from} onChange={event => setRange({ ...range, from: event.target.value })} /></label>
        <label>To<input aria-label="To date" type="date" required value={range.to} onChange={event => setRange({ ...range, to: event.target.value })} /></label>
        <button type="submit">Apply dates</button>
      </form>
      {error && <p className="errorText" role="alert">{error}</p>}
      {!data && !error && <p role="status">Loading engagement…</p>}
      {data && (
        <>
          {data.cart && (
            <div className="productEngagementHeader">
              <p>Current signed-in carts for this product: <strong>{number.format(data.cart.cartUsers)} customers · {number.format(data.cart.cartUnits)} units</strong></p>
              <button type="button" onClick={() => { setError(""); setApplied(current => ({ ...current })); }}>Refresh</button>
            </div>
          )}
          <p>Showing {formatDay(applied.from)} to {formatDay(applied.to)} (inclusive).</p>
          <div className="tableWrap">
            <table className="dailyEngagementTable" aria-label="Daily product engagement">
              <thead>
                <tr>
                  <th scope="col">Date</th>
                  <th scope="col">Impressions</th>
                  <th scope="col">Clicks</th>
                  <th scope="col">Orders</th>
                </tr>
              </thead>
              <tbody>
                {data.days.length === 0 && <tr><td colSpan={4}>No recorded activity for this range.</td></tr>}
                {data.days.map(day => (
                  <tr key={day.date}>
                    <th scope="row"><time dateTime={day.date}>{formatDay(day.date)}</time></th>
                    <td>{number.format(day.impressions)}</td>
                    <td>{number.format(day.clicks)}</td>
                    <td>{number.format(day.orders ?? 0)}</td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr>
                  <th scope="row">Range total</th>
                  <td>{number.format(data.totals.impressions)}</td>
                  <td>{number.format(data.totals.clicks)}</td>
                  <td>{number.format(data.totals.orders ?? 0)}</td>
                </tr>
              </tfoot>
            </table>
          </div>
        </>
      )}
    </section>
  );
}
