import { useEffect, useId, useState } from "react";
import { api } from "../services/api.js";
import { money } from "../utils/currency.js";
import { SelectedProductEngagement } from "./ProductEngagement.jsx";
import DailyProductEngagement from "./DailyProductEngagement.jsx";
import TablePagination from "./TablePagination.jsx";

const formatDate = new Intl.DateTimeFormat("en-IN", { dateStyle: "medium", timeZone: "Asia/Kolkata" });

function ProductOrders({ product, seller }) {
  const [page, setPage] = useState(1);
  const [data, setData] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    setError("");
    api.productOrders(seller, product._id, page)
      .then(response => { if (active) setData(response); })
      .catch(error => { if (active) setError(error.message); });
    return () => { active = false; };
  }, [page, product._id, seller]);

  return (
    <section className="panel productEngagement">
      <h3>Orders for this product</h3>
      {error && <p className="errorText" role="alert">{error}</p>}
      {!error && data?.page !== page && <p role="status">Loading orders…</p>}
      {!error && data?.page === page && (
        data.total ? (
          <>
            <div className="tableWrap">
              <table aria-label={`Orders for ${product.name}`}>
                <thead>
                  <tr>
                    <th scope="col">Order</th><th scope="col">Date</th><th scope="col">Customer</th>
                    <th scope="col">Product items</th><th scope="col">Product subtotal</th><th scope="col">Payment status</th>
                  </tr>
                </thead>
                <tbody>
                  {data.items.map(order => (
                    <tr key={order._id}>
                      <th scope="row">{order.orderNumber}<small>{order.status}</small></th>
                      <td>{order.createdAt ? formatDate.format(new Date(order.createdAt)) : "—"}</td>
                      <td>{order.customerName || "—"}</td>
                      <td>
                        <ul className="productOrderLines">
                          {order.lines.map((line, index) => <li key={line._id || index}>{line.sku || product.sku || "Product"} · Qty {line.quantity} · {line.status}</li>)}
                        </ul>
                      </td>
                      <td>{money(order.lines.reduce((total, line) => total + line.price * line.quantity, 0))}</td>
                      <td>{order.paymentStatus || "—"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <TablePagination total={data.total} page={data.page} pageSize={data.pageSize} pageSizes={[data.pageSize]} onPageChange={setPage} />
          </>
        ) : <p>No orders contain this product yet.</p>
      )}
    </section>
  );
}

export default function ProductDetailTabs({ product, seller = false, role, children }) {
  const [active, setActive] = useState("details");
  const id = useId();
  const canSeeContacts = seller || role === "Super Admin";
  const tabs = [
    ["details", "Details"],
    ...(canSeeContacts || ["Analyst", "reseller"].includes(role) ? [["engagement", "Engagement"]] : []),
    ...(canSeeContacts ? [["orders", "Orders"]] : [])
  ];
  if (tabs.length === 1) return children;

  const handleTabKey = (event, index) => {
    const offsets = { ArrowLeft: -1, ArrowRight: 1 };
    let next = (index + offsets[event.key] + tabs.length) % tabs.length;
    if (event.key === "Home") next = 0;
    if (event.key === "End") next = tabs.length - 1;
    if (Number.isNaN(next)) return;
    event.preventDefault();
    setActive(tabs[next][0]);
    event.currentTarget.parentElement.children[next].focus();
  };

  return (
    <>
      <div className="sectionTabs productDetailTabs" role="tablist" aria-label="Product details">
        {tabs.map(([key, label], index) => (
          <button key={key} id={`${id}-${key}-tab`} aria-controls={`${id}-${key}-panel`}
            type="button" role="tab" aria-selected={active === key} tabIndex={active === key ? 0 : -1}
            className={active === key ? "active" : undefined}
            onClick={() => setActive(key)} onKeyDown={event => handleTabKey(event, index)}>
            {label}
          </button>
        ))}
      </div>
      {tabs.map(([key]) => (
        <div key={key} role="tabpanel" id={`${id}-${key}-panel`} aria-labelledby={`${id}-${key}-tab`} tabIndex={0} hidden={active !== key}>
          {key === "details" && children}
          {active === key && key === "engagement" && (
            <>
              {role !== "reseller" && <SelectedProductEngagement product={product} seller={seller} canSeeContacts={canSeeContacts} />}
              <DailyProductEngagement productId={product._id} role={seller ? "seller" : role === "reseller" ? "reseller" : "admin"} />
            </>
          )}
          {active === key && key === "orders" && <ProductOrders product={product} seller={seller} />}
        </div>
      ))}
    </>
  );
}
