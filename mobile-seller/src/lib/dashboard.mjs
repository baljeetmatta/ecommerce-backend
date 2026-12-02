export const sum = (rows, value) => rows.reduce((total, row) => total + (Number(value(row)) || 0), 0);
export const countsAsSale = order => !/cancel|return|rto/i.test(order.status || "");

export const sellerSetup = account => [
  ["Registration", Boolean(account.companyName && (account.registeredAt || account.createdAt)), "profile"],
  ["Shipping preference", Boolean(account.shippingMode), "profile"],
  ["Bank details", Boolean(account.bankDetails?.accountNumber), "bank"],
  ["KYC verification", account.kyc?.pan?.status === "approved", "kyc"],
];

export const resellerKycDocuments = account => [
  "pan", "addressProof", "aadharFront", "aadharBack", "cancelledCheque",
  ...(account.gstStatus === "gst" ? ["gstCertificate"] : []),
];

export const resellerSetup = account => [
  ["Registration", Boolean(account.resellerId && account.fullName), "profile"],
  ["Business address", Boolean(account.address && account.city), "address"],
  ["Bank details", Boolean(account.paymentDetails?.accountNumber), "bank"],
  ["KYC verification", resellerKycDocuments(account).every(type => account.kyc?.[type]?.status === "approved"), "kyc"],
];

export function resellerTopProducts(orders) {
  const products = new Map();
  orders.filter(countsAsSale).forEach(order => (order.items || []).forEach(item => {
    const name = item.name || "Product";
    products.set(name, (products.get(name) || 0) + (Number(item.quantity) || 0));
  }));
  return [...products].map(([name, units]) => ({name, units})).sort((a, b) => b.units - a.units).slice(0, 3);
}

export function resellerSalesSeries(orders, days, now = new Date()) {
  const dateKey = date => {
    const month = String(date.getMonth() + 1).padStart(2, "0");
    const day = String(date.getDate()).padStart(2, "0");
    return `${date.getFullYear()}-${month}-${day}`;
  };
  const totals = new Map();
  for (const order of orders.filter(countsAsSale)) {
    const key = dateKey(new Date(order.createdAt));
    const previous = totals.get(key) || {sales:0, orders:0};
    totals.set(key, {sales:previous.sales + (Number(order.grandTotal) || 0), orders:previous.orders + 1});
  }
  return Array.from({length:days}, (_, index) => {
    const date = new Date(now);
    date.setDate(date.getDate() - days + 1 + index);
    const key = dateKey(date);
    return {date:key, sales:0, orders:0, ...totals.get(key)};
  });
}
