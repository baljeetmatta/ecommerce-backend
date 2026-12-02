import { useEffect, useId, useRef, useState } from "react";
import { api } from "../services/api.js";
import "../styles/product-engagement.css";

const metrics = [
  { key: "impressions", label: "Impressions" },
  { key: "clicks", label: "Clicks" },
  { key: "cartUsers", label: "Customers with product in cart" }
];
const number = new Intl.NumberFormat("en-IN");

function Pagination({ data, onChange }) {
  const pages = Math.ceil(data.total / data.pageSize);
  if (pages <= 1 && data.page === 1) return null;
  return (
    <div className="productEngagementPagination">
      <button type="button" disabled={data.page <= 1} onClick={() => onChange(data.page - 1)}>Previous</button>
      <span>Page {data.page} of {Math.max(1, pages)}</span>
      <button type="button" disabled={data.page >= pages} onClick={() => onChange(data.page + 1)}>Next</button>
    </div>
  );
}

function TopProductsChart({ metric, products }) {
  const maximum = products[0]?.[metric.key] || 1;
  return (
    <section className="productEngagementChart">
      <h3>Top 5 by {metric.key === "cartUsers" ? "cart customers" : metric.label.toLowerCase()}</h3>
      {products.length > 0 ? (
        <ol>
          {products.map(product => (
            <li key={product._id}>
              <span title={product.sku ? `${product.name} · ${product.sku}` : product.name}>{product.name}</span>
              <strong>{number.format(product[metric.key])}</strong>
              <div className="productEngagementTrack" aria-hidden="true">
                <div style={{ width: `${100 * product[metric.key] / maximum}%` }} />
              </div>
            </li>
          ))}
        </ol>
      ) : <p>No activity recorded yet.</p>}
    </section>
  );
}

function CartContacts({ seller, product, onClose }) {
  const dialogRef = useRef(null);
  const titleId = useId();
  const [page, setPage] = useState(1);
  const [data, setData] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => { dialogRef.current.showModal(); }, []);

  useEffect(() => {
    let active = true;
    api.productCartContacts(seller, product._id, page)
      .then(response => { if (active) setData(response); })
      .catch(error => { if (active) setError(error.message); });
    return () => { active = false; };
  }, [seller, product._id, page]);

  return (
    <dialog className="productEngagementDialog" ref={dialogRef} onClose={onClose} aria-labelledby={titleId}>
      <header>
        <h3 id={titleId}>Cart contacts for {product.name}</h3>
        <form method="dialog"><button type="submit" autoFocus>Close</button></form>
      </header>
      {error && <p className="errorText" role="alert">{error}</p>}
      {!error && data?.page !== page && <p role="status">Loading cart contacts…</p>}
      {!error && data?.page === page && (
        <>
          <p>{number.format(data.total)} {data.total === 1 ? "customer currently has" : "customers currently have"} this product in their cart.</p>
          {data.items.length > 0 && (
            <div className="tableWrap">
              <table>
                <thead><tr><th scope="col">Email</th><th scope="col">Phone</th></tr></thead>
                <tbody>{data.items.map(contact => <tr key={contact._id}><td>{contact.email || "—"}</td><td>{contact.phone || "—"}</td></tr>)}</tbody>
              </table>
            </div>
          )}
          <Pagination data={data} onChange={setPage} />
        </>
      )}
    </dialog>
  );
}

export default function ProductEngagement({ seller = false, canSeeContacts = false }) {
  const [sort, setSort] = useState("impressions");
  const [page, setPage] = useState(1);
  const [revision, setRevision] = useState(0);
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [contactProduct, setContactProduct] = useState(null);

  useEffect(() => {
    let active = true;
    setError("");
    api.productEngagement(seller, { page, sort })
      .then(response => { if (active) setData({ ...response, sort }); })
      .catch(error => { if (active) setError(error.message); });
    return () => { active = false; };
  }, [seller, page, sort, revision]);

  const pageReady = data?.page === page && data.sort === sort;
  return (
    <section className="panel dashboardCard productEngagement">
      <div className="productEngagementHeader">
        <h2>Product engagement</h2>
        <button type="button" onClick={() => setRevision(current => current + 1)}>Refresh</button>
      </div>
      <p>Impressions and clicks are cumulative. Cart counts reflect current signed-in customer carts.</p>
      {error && <p className="errorText" role="alert">{error}</p>}
      {!error && !data && <p role="status">Loading product engagement…</p>}
      {data && (
        <>
          <div className="productEngagementCharts">
            {metrics.map(metric => <TopProductsChart key={metric.key} metric={metric} products={data.top[metric.key]} />)}
          </div>
          <label className="productEngagementSort">
            Rank products by
            <select value={sort} onChange={event => { setSort(event.target.value); setPage(1); }}>
              {metrics.map(metric => <option key={metric.key} value={metric.key}>{metric.label}</option>)}
            </select>
          </label>
          {!error && !pageReady && <p role="status">Loading products…</p>}
          {pageReady && (
            <>
              {data.items.length ? (
                <div className="tableWrap">
                  <table aria-label="Product engagement counts">
                    <thead><tr><th scope="col">Product</th><th scope="col">Impressions</th><th scope="col">Clicks</th><th scope="col">Cart customers</th>{canSeeContacts && <th scope="col">Cart details</th>}</tr></thead>
                    <tbody>
                      {data.items.map(product => (
                        <tr key={product._id}>
                          <th scope="row">{product.name}{product.sku && <small>{product.sku}</small>}</th>
                          {metrics.map(metric => <td key={metric.key}>{number.format(product[metric.key])}</td>)}
                          {canSeeContacts && <td><button type="button" onClick={() => setContactProduct(product)} aria-label={`View cart contacts for ${product.name}`}>View contacts</button></td>}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : <p>No products on this page.</p>}
              <Pagination data={data} onChange={setPage} />
            </>
          )}
        </>
      )}
      {contactProduct && <CartContacts seller={seller} product={contactProduct} onClose={() => setContactProduct(null)} />}
    </section>
  );
}

export function SelectedProductEngagement({ product, seller, canSeeContacts }) {
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [showContacts, setShowContacts] = useState(false);

  useEffect(() => {
    let active = true;
    api.selectedProductEngagement(seller, product._id)
      .then(response => { if (active) setData(response); })
      .catch(error => { if (active) setError(error.message); });
    return () => { active = false; };
  }, [seller, product._id]);

  return (
    <section className="panel productEngagement">
      <h3>Lifetime engagement and current carts</h3>
      {error && <p role="alert" className="errorText">{error}</p>}
      {!data && !error && <p role="status">Loading product engagement…</p>}
      {data && (
        <>
          <dl className="selectedProductMetrics">
            {metrics.map(metric => (
              <div key={metric.key} className="productEngagementChart">
                <dt>{metric.label}</dt>
                <dd>{number.format(data[metric.key])}</dd>
              </div>
            ))}
          </dl>
          {canSeeContacts && <button type="button" onClick={() => setShowContacts(true)}>View cart contacts</button>}
        </>
      )}
      {showContacts && <CartContacts seller={seller} product={product} onClose={() => setShowContacts(false)} />}
    </section>
  );
}
