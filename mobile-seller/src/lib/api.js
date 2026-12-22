import AsyncStorage from "@react-native-async-storage/async-storage";
import Constants from "expo-constants";
import { File, UploadType } from "expo-file-system";
import * as DocumentPicker from "expo-document-picker";
import * as SecureStore from "expo-secure-store";
import { Platform } from "react-native";

const productionApiUrl = "https://ebackend.hrsbasket.com/api";
export const API_URL = (
  process.env.EXPO_PUBLIC_API_URL?.trim() ||
  Constants.expoConfig?.extra?.apiUrl?.trim() ||
  productionApiUrl
).replace(/\/+$/, "");

let token = null;
export const setApiToken = (value) => {
  token = value || null;
};

async function request(path, options = {}) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 30000);
  try {
    const response = await fetch(`${API_URL}${path}`, {
      ...options,
      signal: controller.signal,
      headers: {
        ...(options.body instanceof FormData ? {} : { "Content-Type": "application/json" }),
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...options.headers,
      },
    });
    const data = await response.json().catch(() => null);
    if (!response.ok) {
      throw Object.assign(new Error(data?.message || `Request failed (${response.status})`), {
        status: response.status,
      });
    }
    return data;
  } catch (error) {
    if (error?.name === "AbortError") throw new Error("The server took too long to respond. Please retry.");
    if (error instanceof TypeError) {
      const origin = new URL(API_URL).origin;
      const detail = Platform.OS === "web"
        ? " Check your connection and that this web preview address is allowed by the API."
        : " Check your connection and try again.";
      throw new Error(`Couldn’t reach the seller API at ${origin}.${detail}`, { cause: error });
    }
    throw error;
  } finally {
    clearTimeout(timeout);
  }
}

const json = (method, value) => ({ method, body: JSON.stringify(value) });

async function pickDocument(type = ["image/*", "application/pdf"]) {
  const picked = await DocumentPicker.getDocumentAsync({
    type,
    copyToCacheDirectory: true,
  });
  return picked.canceled ? null : picked.assets?.[0] || null;
}

async function uploadDocument(path, purpose, accessToken, field = "document", type, selectedFile) {
  const file = selectedFile ?? await pickDocument(type);
  if (!file) return null;
  const headers = accessToken ? { Authorization: `Bearer ${accessToken}` } : {};
  let data;
  let status;
  if (Platform.OS === "web") {
    const body = new FormData();
    const blob = await fetch(file.uri).then(response => response.blob());
    body.append(field, blob, file.name || "document");
    if (purpose) body.append("purpose", purpose);
    const response = await fetch(`${API_URL}${path}`, {method:"POST", body, headers});
    status = response.status;
    data = await response.json().catch(() => null);
  } else {
    const source = new File(file.uri);
    const result = await source.upload(`${API_URL}${path}`, {
      uploadType: UploadType.MULTIPART,
      fieldName: field,
      mimeType: file.mimeType || source.type || undefined,
      parameters: purpose ? {purpose} : undefined,
      headers,
      sessionType: "foreground",
    });
    status = result.status;
    try { data = JSON.parse(result.body); } catch { data = null; }
  }
  if (status < 200 || status >= 300) throw new Error(data?.message || `Document upload failed (${status})`);
  if (!data?.url) throw new Error("The store did not confirm the upload.");
  return data;
}

export const api = {
  storefront: () => request("/storefront?bootstrap=1&v=2"),
  sellerReviews: (id) => request(`/storefront/sellers/${encodeURIComponent(id)}/reviews`),
  sellerLogin: (payload) => request("/sellers/login", json("POST", payload)),
  sellerRegisterOtp: (payload) => request("/sellers/registration/otp", json("POST", payload)),
  sellerVerifyRegistrationOtp: (payload) =>
    request("/sellers/registration/verify-otp", json("POST", payload)),
  sellerVerifyTax: (value) =>
    request("/sellers/registration/verify-tax", json("POST", { kind: "gstin", value })),
  sellerForgot: (identifier) =>
    request("/sellers/forgot-password", json("POST", { identifier })),
  sellerReset: (payload) => request("/sellers/reset-password", json("POST", payload)),
  resellerLogin: (payload) => request("/resellers/login", json("POST", payload)),
  resellerRegister: (payload) => request("/resellers/register/quick", json("POST", payload)),
  resellerForgot: (identifier) =>
    request("/resellers/forgot-password", json("POST", { identifier })),
  resellerReset: (payload) => request("/resellers/reset-password", json("POST", payload)),
  me: (role) => request(role === "seller" ? "/sellers/me" : "/resellers/me"),
  orderActivity: role => request(role === "seller" ? "/sellers/order-activity" : "/resellers/order-activity"),
  dashboard: (role) => request(role === "seller" ? "/sellers/dashboard" : "/resellers/dashboard"),
  products: (role) => request(role === "seller" ? "/sellers/products" : "/resellers/products"),
  productEngagement: (page, sort, q) => request(`/sellers/product-engagement?${new URLSearchParams({ page, sort, q })}`),
  selectedProductEngagement: id => request(`/sellers/product-engagement/${encodeURIComponent(id)}`),
  dailyProductEngagement: (role, id, range) => request(
    `/${role === "seller" ? "sellers" : "resellers"}/product-engagement/${encodeURIComponent(id)}/daily?${new URLSearchParams(range)}`
  ),
  productEngagementDetails: (id, section, page) => request(
    `/sellers/product-engagement/${encodeURIComponent(id)}/${section}?page=${page}`
  ),
  orders: (role) => request(role === "seller" ? "/sellers/orders" : "/resellers/orders"),
  wallet: (role) => request(role === "seller" ? "/sellers/wallet" : "/resellers/wallet"),
  transactions: (role, filters = {}) => {
    if (role !== "seller") return request("/resellers/wallet");
    const search = new URLSearchParams(filters).toString();
    return request(search ? `/sellers/transactions?${search}` : "/sellers/transactions");
  },
  withdrawals: (role) =>
    request(role === "seller" ? "/sellers/withdrawals" : "/resellers/withdrawals"),
  referrals: () => request("/sellers/my-referrals"),
  resellerLinks: () => request("/resellers/my-links"),
  createResellerLink: (payload) => request("/resellers/my-links", json("POST", payload)),
  catalogOptions: () => request("/sellers/catalog-options"),
  uploadResellerPhoto: () => uploadDocument("/uploads/reseller-profile", "", token, "image", "image/*"),
  uploadImage: () => uploadDocument("/uploads/image", "", token, "image", "image/*"),
  uploadVideo: () => uploadDocument("/uploads/video", "", token, "video", "video/*"),
  uploadProof: (role) => uploadDocument(`/address-changes/${role}/document`, "", token),
  tickets: (role) => request(`/support/${role}`),
  createTicket: (role, payload) => request(`/support/${role}`, json("POST", payload)),
  replyTicket: (role, id, payload) => request(`/support/${role}/${encodeURIComponent(id)}/replies`, json("POST", payload)),
  addressChanges: (role, page = 1) => request(`/address-changes/${role}?page=${page}`),
  requestAddressChange: (role, payload) => request(`/address-changes/${role}`, json("POST", payload)),
  pincode: (role, pin) => request(`/address-changes/${role}/pincode/${encodeURIComponent(pin)}`),
  orderActivity: (role) => request(`/${role}s/order-activity`),
  pickupVerification: (register = true) => request("/sellers/pickup-verification", register ? json("POST", {}) : undefined),
  walletMethods: (role) => request(`/${role}s/wallet/payment-methods`),
  createWalletPayment: (role, payload) => request(`/${role}s/wallet/payment`, json("POST", payload)),
  verifyWalletPayment: (role, payload) => request(`/${role}s/wallet/payment/verify`, json("POST", payload)),
  updateProduct: (id, payload) => request(`/sellers/products/${encodeURIComponent(id)}`, json("PUT", payload)),
  invoice: (id) => request(`/sellers/orders/${encodeURIComponent(id)}/invoice`, json("POST", {})),
  dispatch: (id) => request(`/sellers/orders/${encodeURIComponent(id)}/shiprocket`, json("POST", {})),
  shipmentStatus: (id) => request(`/sellers/orders/${encodeURIComponent(id)}/shiprocket/status`, json("POST", {})),
  shipmentDocument: (id, kind) => request(`/sellers/orders/${encodeURIComponent(id)}/shiprocket/documents/${kind}`, json("POST", {})),
  manualCourier: (id, payload) => request(`/sellers/orders/${encodeURIComponent(id)}/manual-courier`, json("POST", payload)),
  settle: (id, product) => request(`/sellers/orders/${encodeURIComponent(id)}/items/${encodeURIComponent(product)}/settle`, json("POST", {})),
  createProduct: (payload) => request("/sellers/products", json("POST", payload)),
  toggleProduct: (id, enabled) =>
    request(`/sellers/products/${encodeURIComponent(id)}/enabled`, json("PATCH", { enabled })),
  sellerWithdrawalOtp: (payload) => request("/sellers/withdrawals/otp", json("POST", payload)),
  sellerWithdrawal: (amount, otpChallengeId) =>
    request("/sellers/withdrawals", json("POST", { amount, otpChallengeId })),
  resellerWithdrawal: (amount) => request("/resellers/withdrawals", json("POST", { amount })),
  updateResellerBank: (payload) =>
    request("/resellers/bank-details", json("PUT", payload)),
  updateSellerBank: (payload) => request("/sellers/bank-details", json("PUT", payload)),
  sellerBankOtp: (payload) => request("/sellers/bank-details/otp", json("POST", payload)),
  resellerBankIfsc: (ifsc) => request(`/resellers/bank-details/ifsc/${encodeURIComponent(ifsc)}`),
  sellerBankIfsc: (ifsc) => request(`/sellers/bank-details/ifsc/${encodeURIComponent(ifsc)}`),
  changePassword: (role, payload) =>
    request(role === "seller" ? "/sellers/password" : "/resellers/change-password", json("PUT", payload)),
  uploadSellerCertificate: () => uploadDocument("/uploads/seller-registration-document", ""),
  pickKycDocument: () => pickDocument(),
  uploadKyc: (role, type, file) =>
    uploadDocument("/uploads/document", role === "seller" ? "seller-kyc" : "reseller-kyc", token, "document", undefined, file)
      .then((result) => result ? request(
        role === "seller" ? `/sellers/kyc/${encodeURIComponent(type)}` : `/resellers/kyc/${encodeURIComponent(type)}`,
        json("PUT", { file: result.url }),
      ) : null),
  updateSellerProfile: (payload) => request("/sellers/profile", json("PATCH", payload)),
  updateResellerAddress: (payload) => request("/resellers/address", json("PUT", payload)),
  updateSellerReturn: (orderId, productId, payload) =>
    request(`/sellers/orders/${encodeURIComponent(orderId)}/items/${encodeURIComponent(productId)}/return`, json("PATCH", payload)),
  updateSellerOrderItem: (orderId, productId, payload) =>
    request(`/sellers/orders/${encodeURIComponent(orderId)}/items/${encodeURIComponent(productId)}`, json("PATCH", payload)),
  updateSellerBankWithOtp: (payload) => request("/sellers/bank-details", json("PUT", payload)),
};

export const authStorage = {
  getRole: () => AsyncStorage.getItem("mobile_partner_role"),
  getUser: async () => {
    const value = await AsyncStorage.getItem("mobile_partner_user");
    return value ? JSON.parse(value) : null;
  },
  save: async (role, accessToken, user) => {
    await Promise.all([
      AsyncStorage.setItem("mobile_partner_role", role),
      AsyncStorage.setItem("mobile_partner_user", JSON.stringify(user)),
      (Platform.OS === "web" ? Promise.resolve().then(() => window.sessionStorage.setItem("mobile_partner_token", accessToken)) : SecureStore.setItemAsync("mobile_partner_token", accessToken)),
    ]);
  },
  loadToken: () => Platform.OS === "web" ? Promise.resolve().then(() => window.sessionStorage.getItem("mobile_partner_token")) : SecureStore.getItemAsync("mobile_partner_token"),
  clear: async () => {
    await Promise.all([
      AsyncStorage.removeItem("mobile_partner_role"),
      AsyncStorage.removeItem("mobile_partner_user"),
      (Platform.OS === "web" ? Promise.resolve().then(() => window.sessionStorage.removeItem("mobile_partner_token")) : SecureStore.deleteItemAsync("mobile_partner_token")),
    ]);
  },
};

export const formatMoney = (value) =>
  new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 2,
  }).format(Number(value) || 0);

export const rowsFrom = (value) =>
  Array.isArray(value) ? value : Array.isArray(value?.items) ? value.items : [];

export const STOREFRONT_URL = String(process.env.EXPO_PUBLIC_STOREFRONT_URL || "https://hrsbasket.com").replace(/\/+$/, "");
export const publicUrl = (path) => /^(?:data:|https?:\/\/)/i.test(path || "") ? path : `${STOREFRONT_URL}/${String(path || "").replace(/^\//, "")}`;
export const shareProductImage = product => product?.imageVariants?.storefront || product?.mainImage ||
  product?.media?.find(item => item.type === "image" && item.url)?.url;
export const linkUrl = (link) => publicUrl(link.url || `/#/resell/${encodeURIComponent(link.code)}`);

export function productThumbnail(product) {
  const photo = shareProductImage(product);
  return photo && publicUrl(photo);
}
