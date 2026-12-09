import { useEffect, useId, useRef, useState } from "react";
import { BarChart3, Eye, MousePointer2, RefreshCw, ShoppingBag } from "lucide-react";
import { api } from "../services/api.js";
import "../styles/product-engagement.css";

const metrics = [
  { key: "impressions", label: "Impressions", icon: Eye },
  { key: "clicks", label: "Clicks", icon: MousePointer2 },
  { key: "cartUsers", label: "Cart customers", icon: ShoppingBag }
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
  const Icon = metric.icon;
  return (
    <section className="productEngagementChart" data-metric={metric.key}>
      <h3><span className="engagementIcon"><Icon size={18} aria-hidden="true" /></span>Top 5 by {metric.label.toLowerCase()}</h3>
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
                <thead><tr><th scope="col">Name</th><th scope="col">Email</th><th scope="col">Phone</th></tr></thead>
                <tbody>{data.items.map(contact => <tr key={contact._id}><td>{contact.name || "—"}</td><td>{contact.email || "—"}</td><td>{contact.phone || "—"}</td></tr>)}</tbody>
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
  const [search, setSearch] = useState("");
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(1);
  const [revision, setRevision] = useState(0);
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [contactProduct, setContactProduct] = useState(null);

  useEffect(() => {
    let active = true;
    setError("");
    api.productEngagement(seller, { page, sort, q: query })
      .then(response => { if (active) setData({ ...response, sort, revision, query }); })
      .catch(error => { if (active) setError(error.message); });
    return () => { active = false; };
  }, [seller, page, sort, revision, query]);

  const pageReady = data?.page === page && data.sort === sort && data.query === query;
  const loading = !error && (!pageReady || data.revision !== revision);
  return (
    <section className="panel dashboardCard productEngagement">
      <div className="productEngagementHeader">
        <h2><BarChart3 size={22} aria-hidden="true" /> Product engagement</h2>
        <button type="button" disabled={loading} onClick={() => setRevision(current => current + 1)}>
          <RefreshCw size={16} aria-hidden="true" /> {loading ? "Loading…" : "Refresh"}
        </button>
      </div>
      <p>Impressions and clicks are cumulative. Cart customers and units reflect active signed-in carts.</p>
      <form className="engagementDateFilters" onSubmit={event => { event.preventDefault(); setPage(1); setQuery(search.trim()); }}>
        <label>Product name or SKU<input type="search" value={search} onChange={event => setSearch(event.target.value)} /></label>
        <button type="submit">Search</button>
      </form>
      {error && <p className="errorText" role="alert">{error}</p>}
      {loading && <p role="status">{data ? "Updating product engagement…" : "Loading product engagement…"}</p>}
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
          {pageReady && (
            <>
              {data.items.length ? (
                <div className="tableWrap productEngagementResults">
                  <table aria-label="Product engagement counts">
                    <thead><tr><th scope="col">Product</th><th scope="col">Impressions</th><th scope="col">Clicks</th><th scope="col">Cart customers</th><th scope="col">Units in carts</th>{canSeeContacts && <th scope="col">Cart details</th>}</tr></thead>
                    <tbody>
                      {data.items.map(product => (
                        <tr key={product._id}>
                          <th scope="row">{product.name}{product.sku && <small>{product.sku}</small>}</th>
                          {metrics.map(metric => <td key={metric.key} data-metric={metric.key}>
                            <span className="engagementMobileLabel" aria-hidden="true">{metric.label}</span>
                            <strong>{number.format(product[metric.key])}</strong>
                          </td>)}
                          <td><span className="engagementMobileLabel" aria-hidden="true">Units in carts</span><strong>{number.format(product.cartUnits ?? 0)}</strong></td>
                          {canSeeContacts && <td className="engagementContact"><button type="button" onClick={() => setContactProduct(product)} aria-label={`View cart contacts for ${product.name}`}>View contacts</button></td>}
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
  const [revision, setRevision] = useState(0);

  useEffect(() => {
    let active = true;
    setError("");
    api.selectedProductEngagement(seller, product._id)
      .then(response => { if (active) setData(response); })
      .catch(error => { if (active) setError(error.message); });
    return () => { active = false; };
  }, [seller, product._id, revision]);

  return (
    <section className="panel productEngagement">
      <div className="productEngagementHeader">
        <h3>Lifetime engagement and current carts</h3>
        <button type="button" onClick={() => setRevision(current => current + 1)}>Refresh</button>
      </div>
      {error && <p role="alert" className="errorText">{error}</p>}
      {!data && !error && <p role="status">Loading product engagement…</p>}
      {data && (
        <>
          <dl className="selectedProductMetrics">
            {metrics.map(metric => (
              <div key={metric.key} className="productEngagementChart" data-metric={metric.key}>
                <dt>{metric.label}</dt>
                <dd>{number.format(data[metric.key])}</dd>
              </div>
            ))}
            <div className="productEngagementChart">
              <dt>Units in active carts</dt>
              <dd>{number.format(data.cartUnits ?? 0)}</dd>
            </div>
          </dl>
          {canSeeContacts && <button type="button" onClick={() => setShowContacts(true)}>View cart contacts</button>}
        </>
      )}
      {showContacts && <CartContacts seller={seller} product={product} onClose={() => setShowContacts(false)} />}
    </section>
  );
}
