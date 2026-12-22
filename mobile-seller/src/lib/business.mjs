export const earning = order => Number(order.resellerAttribution?.finalEarning ?? order.resellerAttribution?.earning ?? 0);
export const isReturn = order => /return|rto/i.test(order.status || "") || (order.items || []).some(item => item.returnRequest?.status || /return|rto/i.test(item.sellerStatus || ""));
export const isPendingItem = item => !["Delivered", "Completed", "Cancelled", "Returned"].includes(item.sellerStatus);

export function groupPendingItems(orders) {
  const groups = new Map();
  for (const order of orders) {
    for (const item of (order.items || []).filter(isPendingItem)) {
      const key = item.sku || item.product?._id || item.product || item.name;
      const group = groups.get(key) || { key, name: item.name, sku: item.sku, quantity: 0, orders: new Set() };
      group.thumbnail ||= orderItemThumbnail(item);
      group.quantity += Number(item.quantity || 0);
      group.orders.add(order.orderNumber);
      groups.set(key, group);
    }
  }
  return [...groups.values()];
}

export function filterOrders(orders, { query = "", status = "All", returnsOnly = false, from = "", to = "" } = {}) {
  const search = query.trim().toLowerCase();
  return orders.filter(order => {
    const items = order.items || [];
    const created = new Date(order.createdAt);
    const text = [order.orderNumber, order.customer?.name, order.customer?.email, order.address?.name, order.address?.email, ...items.flatMap(item => [item.name, item.sku])].filter(Boolean).join(" ").toLowerCase();
    return (!returnsOnly || isReturn(order)) &&
      (status === "All" || order.status === status || items.some(item => item.sellerStatus === status || item.returnRequest?.status === status)) &&
      (!from || created >= new Date(`${from}T00:00:00`)) &&
      (!to || created <= new Date(`${to}T23:59:59.999`)) &&
      text.includes(search);
  });
}
export function validateMargin(value, maximum) {
  const margin = Number(value);
  if (!Number.isFinite(margin) || margin < 0 || margin > Number(maximum || 0)) throw new Error(`Enter a margin between 0 and ${Number(maximum || 0)}.`);
  return margin;
}
export function csv(rows) {
  return '\uFEFF' + rows.map(row => row.map(value => {
    let text = String(value ?? "");
    if (/^[=+\-@\t\r]/.test(text)) text = `'${text}`;
    return `"${text.replaceAll('"', '""')}"`;
  }).join(',')).join('\r\n');
}
export function productPayload(form) {
  const result = { ...form };
  for (const key of ["price", "offerPrice", "stock", "lowStockThreshold", "actualWeight", "length", "breadth", "height", "shippingCharge", "shippingCost", "codCharge"]) {
    result[key] = Number((key === "offerPrice" && form.offerPrice === "" ? form.price : form[key]) || 0);
    if (!Number.isFinite(result[key]) || result[key] < 0) throw new Error(`Enter a valid ${key}.`);
  }
  result.isReturnable = form.isReturnable !== false;
  result.returnDays = result.isReturnable ? (Number(form.returnDays) === 10 ? 10 : 7) : 0;
  if (!form.name?.trim() || !form.category) throw new Error("Basic Details requires a product name and category.");
  if (!(result.price > 0) || !(result.offerPrice > 0) || result.offerPrice > result.price) throw new Error("Prices must be positive and offer price cannot exceed regular price.");
  if (!form.prepaidAvailable && !form.codAvailable) throw new Error("Enable prepaid or cash on delivery.");
  if (form.shippingMode === "fixed_customer" && !(result.shippingCharge > 0)) throw new Error("Enter the customer shipping charge.");
  if (!Number.isInteger(result.stock) || !Number.isInteger(result.lowStockThreshold)) throw new Error("Stock quantities must be whole numbers.");
  if (form.displayType === "Reel" && !form.videoUrl?.trim()) throw new Error("Upload a video for a Reel listing.");
  result.sellerCosts = Object.fromEntries(Object.entries(form.sellerCosts || {}).map(([key, value]) => {
    if (typeof value === "boolean") return [key, value];
    const amount = Number(value || 0);
    if (!Number.isFinite(amount) || amount < 0) throw new Error("Costs must be valid non-negative amounts.");
    return [key, amount];
  }));
  result.category = form.category?._id || form.category;
  result.taxCategory = form.taxCategory?._id || form.taxCategory || undefined;
  return result;
}

export const orderItemThumbnail = item => {
  for (const product of [item.productDetails, item.product, item]) {
    const photo = product?.imageVariants?.storefront || product?.mainImage ||
      product?.media?.find(media => media.type === "image" && media.url)?.url;
    if (photo) return photo;
  }
  return item.image;
};

export const orderPaymentMode = order => {
  const payment = order?.payment || {};
  const isCod = [payment.provider, payment.methodCode, payment.method, payment.methodName, order?.paymentMethod]
    .some(value => /^(cod|cash[ _-]+on[ _-]+delivery)$/i.test(String(value ?? "").trim()));
  return isCod ? "COD" : "Online";
};
