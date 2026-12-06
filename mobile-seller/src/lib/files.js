import { Platform } from "react-native";
import { requireOptionalNativeModule } from "expo";
import { File, Paths } from "expo-file-system";
import { EncodingType, StorageAccessFramework } from "expo-file-system/legacy";
import * as Sharing from "expo-sharing";
import { api, rowsFrom } from "./api.js";
import { csv } from "./business.mjs";

const sellerDownloads = Platform.OS === "android" ? requireOptionalNativeModule("SellerDownloads") : null;

export async function saveFile(name, data, { base64 = false, mimeType = "text/csv" } = {}) {
  const filename = name.replace(/[^a-zA-Z0-9_.-]/g, "_");
  if (Platform.OS === "web") {
    const content = base64 ? Uint8Array.from(atob(data), c => c.charCodeAt(0)) : data;
    const url = URL.createObjectURL(new Blob([content], { type: mimeType }));
    const anchor = document.createElement("a");
    anchor.href = url; anchor.download = filename; anchor.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    return;
  }
  const file = new File(Paths.cache, filename);
  await file.write(data, base64 ? { encoding: "base64" } : undefined);
  if (!(await Sharing.isAvailableAsync())) throw new Error("File sharing is unavailable on this device.");
  await Sharing.shareAsync(file.uri, { mimeType, dialogTitle: filename });
}
export const exportCsv = (name, rows) => saveFile(name, csv(rows));
export async function exportSellerStatement(filters = {}) {
  const requestPage = page => api.transactions("seller", { ...filters, page, limit: 100 });
  const first = await requestPage(1);
  const entries = [...rowsFrom(first)];
  for (let page = 2; page <= (first.pagination?.pages || 1); page++) {
    entries.push(...rowsFrom(await requestPage(page)));
  }
  return downloadFile("seller-wallet-statement.csv", csv([
    ["Date", "Transaction", "Order", "Description", "Type", "Amount", "Platform fee", "Gateway fee", "Shipping", "COD", "GST", "Net amount", "Status"],
    ...entries.map(entry => [entry.date, entry.transactionId, entry.orderId, entry.description, entry.type, entry.amount, entry.platformFee, entry.paymentGatewayCharge, entry.shippingCharge, entry.codCharge, entry.tax, entry.netAmount, entry.status]),
  ]), { mimeType: "text/csv", label: "Statement" });
}

export async function downloadPdf(result) {
  if (!result?.data || !result.filename) throw new Error("The PDF is unavailable. Please try again.");
  return downloadFile(result.filename, result.data, { base64: true, mimeType: "application/pdf", label: "PDF" });
}

async function downloadFile(name, data, { base64 = false, mimeType, label }) {
  const filename = name.replace(/[^a-zA-Z0-9_.-]/g, "_");
  if (Platform.OS === "android") {
    if (sellerDownloads && Number(Platform.Version) >= 29) {
      await sellerDownloads.save(filename, data, mimeType, base64);
      return `${label} saved to Downloads.`;
    }
    const destination = await StorageAccessFramework.requestDirectoryPermissionsAsync();
    if (!destination.granted) return null;
    const uri = await StorageAccessFramework.createFileAsync(destination.directoryUri, filename.replace(/\.[^.]+$/, ""), mimeType);
    try {
      await StorageAccessFramework.writeAsStringAsync(uri, data, { encoding: base64 ? EncodingType.Base64 : EncodingType.UTF8 });
    } catch (error) {
      await StorageAccessFramework.deleteAsync(uri, { idempotent: true }).catch(() => {});
      throw error;
    }
    return `${label} saved to the selected folder.`;
  }
  if (Platform.OS === "ios") {
    const file = new File(Paths.document, filename);
    await file.write(data, base64 ? { encoding: "base64" } : undefined);
    return `${label} saved in Files under On My iPhone or iPad → HRS Basket Seller.`;
  }
  await saveFile(filename, data, { base64, mimeType });
  return `${label} download started.`;
}

const escapeHtml = value => String(value ?? "").replace(/[&<>"']/g, character =>
  ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[character]);

export function downloadPackingSlip(order, seller) {
  return saveOrderDocument(order, seller, "packing-slip", downloadFile);
}

export function shareOrderDocument(order, seller, kind) {
  return saveOrderDocument(order, seller, kind, saveFile);
}

function saveOrderDocument(order, seller, kind, save) {
  const invoice = kind === "invoice";
  const title = invoice ? "Invoice" : "Packing slip";
  const address = order.address || {};
  const items = order.items || [];
  const money = amount => new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR" }).format(Number(amount) || 0);
  const lineTotal = item => Number(item.price || 0) * Number(item.quantity || 0);
  const sellerAddress = [seller.address, seller.city, seller.state, seller.pinCode].filter(Boolean).join(", ");
  const buyer = [address.name || order.customer?.name, address.shippingAddress || address.billingAddress, address.city, address.state, address.postalCode, address.phone].filter(Boolean).join(", ");
  const rows = items.map(item => `<tr><td>${escapeHtml(item.name)}</td><td>${escapeHtml(item.sku)}</td><td>${escapeHtml(item.quantity)}</td>${invoice ? `<td>${money(item.price)}</td><td>${money(Number(item.gstAmount || 0) * Number(item.quantity || 0))}</td><td>${money(lineTotal(item))}</td>` : ""}</tr>`).join("");
  const html = `<!doctype html><html lang="en"><meta charset="utf-8"><title>${title}</title>
<style>body{font:15px system-ui;margin:2rem}table{border-collapse:collapse;width:100%}td,th{padding:.6rem;border:1px solid #aaa;text-align:left}</style>
<body><h1>${title}</h1><p>Order ${escapeHtml(order.orderNumber)} · ${escapeHtml(new Date(order.createdAt).toLocaleDateString("en-IN"))}</p>
${invoice ? `<p>Invoice ${escapeHtml(order.invoiceNumber)}</p>` : ""}
<p><strong>Seller</strong><br>${escapeHtml(seller.companyName || seller.name)}<br>${escapeHtml(sellerAddress)}
${invoice && order.invoiceStore?.sellerGstNumber ? `<br>GSTIN ${escapeHtml(order.invoiceStore.sellerGstNumber)}` : ""}</p>
<p><strong>Ship to</strong><br>${escapeHtml(buyer)}</p>
<table><thead><tr><th>Product</th><th>SKU</th><th>Qty</th>${invoice ? "<th>Unit price</th><th>GST</th><th>Amount</th>" : ""}</tr></thead><tbody>${rows}</tbody></table>
${invoice ? `<p><strong>Seller items total ${money(items.reduce((sum, item) => sum + lineTotal(item), 0))}</strong></p>` : ""}</body></html>`;
  return save(`${kind}-${order.orderNumber}.html`, html, { mimeType: "text/html", label: title });
}
