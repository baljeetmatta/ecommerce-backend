import { recordProductClick, useProductImpression } from "../utils/productEngagement.js";
import ShopBenefits from "../components/ShopBenefits.jsx";
import StorefrontCategories from "../components/StorefrontCategories.jsx";
import OrderTrackingPage from "../components/OrderTrackingPage.jsx";
import ReelsNavIcon from "../components/ReelsNavIcon.jsx";
import SearchAutocomplete from "../components/SearchAutocomplete.jsx";
import { isActiveDeal } from "../utils/productDeals.js";
import { resolveFooterDesign, resolveFooterColumns } from "../utils/footerDefaults.js";
import "../styles/marketplace-footer.css";
import "../styles/marketplace-header.css";
import { withAnnouncementSection } from "../utils/homeSections.js";
import DashboardAnnouncements from "../components/DashboardAnnouncements.jsx";
import HomeHeroCarousel from "../components/HomeHeroCarousel.jsx";
import MobileBottomNav from "../components/MobileBottomNav.jsx";
import WhatsAppSupport from "../components/WhatsAppSupport.jsx";
import ReturnEvidence from "../components/ReturnEvidence.jsx";
import OtpInput from "../components/OtpInput.jsx";
import { showToast } from "../utils/toast.js";
import {
  Download,
  CheckCircle2,
  CircleX,
  ChevronDown,
  ChevronLeft,
  ShoppingCart,
  ChevronRight,
  CreditCard,
  Grid2X2,
  Home,
  Eye,
  EyeOff,
  Heart,
  Mail,
  MapPin,
  Maximize2,
  MessageCircle,
  Menu,
  Minus,
  PackageCheck,
  Plus,
  Phone,
  Send,
  Search,
  Share2,
  ShieldCheck,
  ShoppingBag,
  SlidersHorizontal,
  Star,
  Store,
  Truck,
  Trash2,
  UserRound,
  Video,
  Volume2,
  VolumeX,
  WalletCards,
  X
} from "lucide-react";
import { createContext, useContext, useEffect, useMemo, useRef, useState } from "react";
import { api, customerAuthStore } from "../services/api.js";
import CustomerPasswordResetForm from "../components/CustomerPasswordResetForm.jsx";
import BrandLogo from "../components/BrandLogo.jsx";
import OrderSummaryPanel from "../components/OrderSummaryPanel.jsx";
import CustomerOrderDetails from "../components/CustomerOrderDetails.jsx";
import SupportTickets from "../components/SupportTickets.jsx";
import { clearPayuReturn, openPayuModal, readPayuReturn } from "../utils/payuCheckout.js";
import { openInvoice } from "../utils/invoiceDocument.js";

const money = (value) =>
  new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 2 }).format(value || 0);
const isCancelledOrder = (order) => String(order?.status || "").toLowerCase() === "cancelled" || (order?.items?.length > 0 && order.items.every((item) => String(item.sellerStatus || "").toLowerCase() === "cancelled"));
const viewCustomerInvoice = (order) => {
  openInvoice(order);
};
const cartUnitPrice = (item) => Number(item.variant?.price ?? item.product.offerPrice ?? item.product.price);
const shiprocketPackageDataMissing = (product) => Boolean(product) &&
  (product?.seller?.shippingMode || product?.sellerShippingMode) !== "self" &&
  !["length", "breadth", "height", "actualWeight"].every((field) => Number(product?.[field]) > 0);
const loadStoredCart = () => {
  try {
    const items = JSON.parse(localStorage.getItem("storefront_cart") || "[]");
    return Array.isArray(items) ? items.filter((item) => item?.product && item?.key && Number(item.quantity) > 0) : [];
  } catch (_error) { return []; }
};

const StorefrontCategoryContext = createContext(() => undefined);

const currentStorefrontRoute = () => {
  if (window.location.hash) return window.location.hash;
  const pathname = window.location.pathname.replace(/\/+$/, "") || "/";
  return pathname === "/" ? "#/" : `#${pathname}${window.location.search}`;
};

const cleanStorefrontUrl = (route) => {
  const value = String(route || "#/" );
  return value.startsWith("#/") ? value.slice(1) : value;
};
const storefrontBannerSize = (item = {}) => {
  const match = String(item.linkLabel || "").match(/^__banner_size__:(\d*)x(\d*)$/);
  return {
    width: Number(item.imageWidth || match?.[1]) || 0,
    height: Number(item.imageHeight || match?.[2]) || 0
  };
};

const productImage = (product, size = "storefront") =>
  product.imageVariants?.[size] ||
  product.mainImage ||
  product.media?.find((item) => item.type === "image")?.url ||
  templateProductImages[Math.abs(String(product._id || product.sku || product.name || "1").length) % templateProductImages.length];

const resolveBackendMediaUrl = (value) => {
  const source = String(value || "").trim();
  if (!source || /^(?:https?:|blob:|data:)/i.test(source)) return source;
  const apiUrl = import.meta.env.VITE_API_URL || "https://ebackend.hrsbasket.com/api";
  const backendOrigin = new URL(apiUrl, window.location.origin).origin;
  const uploadPath = source.startsWith("/api/uploads/") ? source.slice(4) : source.startsWith("api/uploads/") ? `/${source.slice(4)}` : source;
  return `${backendOrigin}/${uploadPath.replace(/^\/+/, "")}`;
};

const productReelUrl = (product) => resolveBackendMediaUrl(
  product.videoUrl ||
  product.reelVideoUrl ||
  product.media?.find((item) => item.type === "video")?.url ||
  ""
);
const reelProductImage = (product) => resolveBackendMediaUrl(
  product.mainImage ||
  product.imageVariants?.storefront ||
  product.imageVariants?.detail ||
  product.media?.find((item) => item.type === "image" && item.isMain)?.url ||
  ""
);
const fallbackProductImage = (product) =>
  templateProductImages[Math.abs(String(product?._id || product?.sku || product?.name || "1").length) % templateProductImages.length];
const useProductImageFallback = (event, product) => {
  if (event.currentTarget.dataset.fallbackApplied) return;
  event.currentTarget.dataset.fallbackApplied = "true";
  event.currentTarget.src = fallbackProductImage(product);
};

const templateProductImages = [
  "/images/e-commerce/home/product1.png",
  "/images/e-commerce/home/product2.png",
  "/images/e-commerce/home/product3.png",
  "/images/e-commerce/home/product4.png",
  "/images/e-commerce/home/product5.png",
  "/images/e-commerce/home/product6.png"
];

const reelVisitorId = () => {
  const storageKey = "storefront_reel_visitor";
  const existing = localStorage.getItem(storageKey);
  if (existing) return existing;
  const value = globalThis.crypto?.randomUUID?.() || `${Date.now()}-${Math.random().toString(36).slice(2)}`;
  localStorage.setItem(storageKey, value);
  return value;
};

const reelMutedPreference = () => {
  try {
    const saved = localStorage.getItem("storefront_reels_muted");
    return saved == null ? true : saved === "true";
  } catch (_error) {
    return true;
  }
};

const typoScore = (source, query) => {
  if (!query) return true;
  const text = source.toLowerCase();
  const search = query.toLowerCase();
  if (text.includes(search)) return true;
  let index = 0;
  for (const char of text) {
    if (char === search[index]) index += 1;
    if (index >= Math.max(2, search.length - 1)) return true;
  }
  return false;
};

const getProductBrand = (product) => {
  return product.manufacturerBrand || product.seller?.companyName || "Unbranded";
};

const getShippingCost = (total, checkout) => {
  if (total >= 75) return 0;
  const pincode = checkout.sameAsBilling ? checkout.billingPostalCode : checkout.postalCode;
  if (String(pincode || "").trim().length >= 5) return 6.5;
  return 8;
};

const getConfiguredShipping = (rules, total, cart) => {
  if (!cart.length || total <= 0) return { amount: 0, ruleId: "", label: "" };
  const amount = cart.reduce((sum, item) => item.product.shippingIncludedInPrice || item.product.shippingPaidBy !== "customer" ? sum : sum + Number(item.product.shippingCharge || 0) * item.quantity, 0);
  return { amount, ruleId: "", label: amount ? "Product shipping charges" : "Free shipping included" };
};

const getDeliveryEstimate = (checkout) => {
  const pincode = checkout.sameAsBilling ? checkout.billingPostalCode : checkout.postalCode;
  if (String(pincode || "").trim().length >= 5) return "Estimated delivery in 2-4 business days";
  return "Enter ZIP/postal code for delivery estimate";
};

const getFirstOrderDiscount = (promotion, subtotal) => {
  if (!promotion || subtotal < Number(promotion.minimumOrderValue || 0)) return 0;
  const rawDiscount =
    promotion.type === "percentage"
      ? subtotal * (Number(promotion.value || 0) / 100)
      : promotion.type === "fixed"
        ? Number(promotion.value || 0)
        : 0;
  const capped = Number(promotion.maxDiscountAmount || 0) > 0 ? Math.min(rawDiscount, Number(promotion.maxDiscountAmount)) : rawDiscount;
  return Math.min(subtotal, Math.max(0, capped));
};

const loadRazorpayCheckout = () => new Promise((resolve, reject) => {
  if (window.Razorpay) return resolve();
  const script = document.createElement("script");
  script.src = "https://checkout.razorpay.com/v1/checkout.js";
  script.onload = resolve;
  script.onerror = () => reject(new Error("Unable to load Razorpay checkout"));
  document.head.appendChild(script);
});

const SHOP_SELLER_ID = "shop";

function matchesSeller(product, sellerId) {
  if (sellerId === SHOP_SELLER_ID) return !product.seller;
  return String(product.seller?._id || product.seller || "") === sellerId
    || String(product.seller?.sellerNumber || "") === sellerId;
}

export default function StorefrontPage({ products, featuredProducts, categories, banner, heroItems = [], contentSections = [], productBanners = [], productBannerColumns = 2, firstOrderDiscount = null, blogPosts = [], settings = {}, paymentMethods = [], shippingRules = [], storefrontLoading = false, storefrontError = "", onReloadStorefront, onAdminLogin }) {
  const [route, setRoute] = useState(currentStorefrontRoute);
  const resellerCode = route.startsWith("#/resell/") ? decodeURIComponent(route.replace("#/resell/", "")) : "";
  const [componentLoading, setComponentLoading] = useState(true);
  const [selectedCategory, setSelectedCategory] = useState("all");
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [productGridSize, setProductGridSize] = useState(() => {
    const defaultSize = Math.min(6, Math.max(2, Number(settings.productGridSize) || 3));
    try {
      const savedSize = Number(localStorage.getItem("storefront_product_grid_size"));
      if (Number.isInteger(savedSize) && savedSize >= 2 && savedSize <= 6) return savedSize;
    } catch { /* Use the configured default when browser storage is unavailable. */ }
    return defaultSize;
  });
  useEffect(() => {
    try {
      const savedSize = Number(localStorage.getItem("storefront_product_grid_size"));
      if (Number.isInteger(savedSize) && savedSize >= 2 && savedSize <= 6) {
        setProductGridSize(savedSize);
        return;
      }
    } catch { /* Fall back to the current admin setting when browser storage is unavailable. */ }
    setProductGridSize(Math.min(6, Math.max(2, Number(settings.productGridSize) || 3)));
  }, [settings.productGridSize]);
  const [query, setQuery] = useState("");
  const [mobileSearchOpen, setMobileSearchOpen] = useState(false);
  const [searchCategoryOpen, setSearchCategoryOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [megaOpen, setMegaOpen] = useState(false);
  const [authPopupOpen, setAuthPopupOpen] = useState(false);
  const [authMode, setAuthMode] = useState("login");
  const openCustomerAuth = (mode = "login") => {
    setAuthMode(mode);
    setAuthPopupOpen(true);
  };
  const [activeTab, setActiveTab] = useState("description");
  const [cartOpen, setCartOpen] = useState(false);
  const [cart, setCart] = useState(loadStoredCart);
  const [cartSyncReady, setCartSyncReady] = useState(false);
  const cartSaveQueue = useRef(Promise.resolve());
  const cartSaveRevision = useRef(0);
  const [cartSyncStatus, setCartSyncStatus] = useState("idle");
  const [savedItems, setSavedItems] = useState(() => {
    try {
      const items = JSON.parse(localStorage.getItem("storefront_wishlist") || "[]");
      return Array.isArray(items) ? items.filter(item => item && typeof item._id === "string") : [];
    } catch { return []; }
  });
  useEffect(() => {
    try { localStorage.setItem("storefront_wishlist", JSON.stringify(savedItems)); }
    catch { showToast("Wishlist changes could not be saved in this browser."); }
  }, [savedItems]);
  const [cartMessage, setCartMessage] = useState("");
  const [customer, setCustomer] = useState(customerAuthStore.customer);
  useEffect(() => {
    try { localStorage.setItem("storefront_cart", JSON.stringify(cart)); }
    catch (_error) { setCartMessage("Your cart could not be saved in this browser."); }
  }, [cart]);
  useEffect(() => {
    const params = new URLSearchParams(route.split("?")[1] || "");
    if (!customer && route.split("?")[0] === "#/account" && (params.get("login") === "1" || params.get("register") === "1")) {
      openCustomerAuth(params.get("register") === "1" ? "signup" : "login");
    }
  }, [route, customer]);
  const [checkoutStep, setCheckoutStep] = useState(() => new URL(window.location.href).searchParams.has("payu_txnid") ? "payment" : "account");
  const [paymentStatus, setPaymentStatus] = useState("");
  const [orderId, setOrderId] = useState("");
  const [productDetails, setProductDetails] = useState({});
  const [productDetailErrors, setProductDetailErrors] = useState({});
  const [productDetailLoading, setProductDetailLoading] = useState(false);
  const [blogDetails, setBlogDetails] = useState({});
  const [blogDetailLoading, setBlogDetailLoading] = useState(false);
  const [sellerStores, setSellerStores] = useState({});
  const [sellerCategory, setSellerCategory] = useState("all");
  const [filters, setFilters] = useState({
    brands: [],
    availability: [],
    ratings: [],
    priceMin: "",
    priceMax: "",
    sort: "featured"
  });
  useEffect(() => {
    if (!filtersOpen) return undefined;
    const closeOnEscape = (event) => {
      if (event.key === "Escape") setFiltersOpen(false);
    };
    window.addEventListener("keydown", closeOnEscape);
    return () => window.removeEventListener("keydown", closeOnEscape);
  }, [filtersOpen]);
  const [checkout, setCheckout] = useState({
    email: "",
    card: "",
    name: "",
    address: "",
    city: "",
    state: "",
    postalCode: "",
    billingAddress: "",
    billingCity: "",
    billingState: "",
    billingPostalCode: "",
    shippingAddress: "",
    sameAsBilling: true,
    accountMode: "login",
    password: "",
    confirmPassword: "",
    gender: "",
    phone: "",
    paymentMethod: "card",
    paymentType: ""
  });
  const [shiprocketQuote, setShiprocketQuote] = useState(null);
  const [shiprocketQuoteStatus, setShiprocketQuoteStatus] = useState("");
  const dealType = new URLSearchParams(route.split("?")[1] || "").get("deal");
  const [dealClock, setDealClock] = useState(Date.now());
  useEffect(() => { const timer = setInterval(() => setDealClock(Date.now()), 30000); return () => clearInterval(timer); }, []);
  const featuredOnly = new URLSearchParams(route.split("?")[1] || "").get("featured") === "true";

  useEffect(() => {
    const syncRoute = () => {
      const nextRoute = currentStorefrontRoute();
      setRoute(nextRoute);
    };
    window.addEventListener("hashchange", syncRoute);
    window.addEventListener("popstate", syncRoute);
    return () => { window.removeEventListener("hashchange", syncRoute); window.removeEventListener("popstate", syncRoute); };
  }, []);

  useEffect(() => {
    // Keep the account shell mounted when navigating its tabs and order details.
    const routePath = route.split("?")[0];
    const shouldShowLoader = routePath !== "#/checkout" && routePath !== "#/account" && !route.startsWith("#/account/") && !route.startsWith("#/support/customer/");
    setComponentLoading(shouldShowLoader);
    if (!shouldShowLoader) return undefined;
    const timer = window.setTimeout(() => setComponentLoading(false), 80);
    return () => window.clearTimeout(timer);
  }, [route]);

  useEffect(() => {
    const productRouteId = route.startsWith("#/product/") ? decodeURIComponent(route.replace("#/product/", "")) : "";
    if (!productRouteId) return undefined;
    let current = true;
    setProductDetails((details) => { const next = { ...details }; delete next[productRouteId]; return next; });
    setProductDetailErrors((errors) => { const next = { ...errors }; delete next[productRouteId]; return next; });
    setProductDetailLoading(true);
    api.storefrontProduct(productRouteId)
      .then((product) => {
        if (current) {
          if (shiprocketPackageDataMissing(product)) {
            setProductDetailErrors((errors) => ({ ...errors, [productRouteId]: `${product.name} is temporarily unavailable because its Shiprocket package weight and dimensions are incomplete.` }));
            return;
          }
          setProductDetails((details) => ({ ...details, [productRouteId]: product }));
          setProductDetailErrors((errors) => { const next = { ...errors }; delete next[productRouteId]; return next; });
        }
      })
      .catch((error) => { if (current) setProductDetailErrors((errors) => ({ ...errors, [productRouteId]: error.message || "This product is unavailable." })); })
      .finally(() => { if (current) setProductDetailLoading(false); });
    return () => { current = false; };
  }, [route]);

  useEffect(() => {
    const slug = route.startsWith("#/blog/") ? decodeURIComponent(route.replace("#/blog/", "")) : "";
    if (!slug || blogDetails[slug]) return undefined;
    let current = true;
    setBlogDetailLoading(true);
    api.storefrontBlogPost(slug)
      .then((post) => { if (current) setBlogDetails((details) => ({ ...details, [slug]: post })); })
      .catch(() => {})
      .finally(() => { if (current) setBlogDetailLoading(false); });
    return () => { current = false; };
  }, [route, blogDetails]);

  useEffect(() => {
    const id = route.startsWith("#/sellers/") ? decodeURIComponent(route.replace("#/sellers/", "")) : "";
    if (!id || id === SHOP_SELLER_ID || sellerStores[id]) return undefined;
    let current = true;
    api.sellerStore(id)
      .then((seller) => { if (current) setSellerStores((stores) => ({ ...stores, [id]: seller })); })
      .catch(() => {})
    return () => { current = false; };
  }, [route, sellerStores]);

  useEffect(() => {
    if (storefrontLoading || !products.length) return;
    const availableProducts = new Map(products.map((product) => [String(product._id), product]));
    setCart((current) => current.map((item) => {
      const latestProduct = availableProducts.get(String(item.product?._id));
      return latestProduct ? { ...item, product: { ...item.product, ...latestProduct } } : item;
    }));
  }, [products, storefrontLoading]);

  useEffect(() => {
    const verifyCustomer = async () => {
      if (!customerAuthStore.token) return;

      try {
        const data = await api.customerMe();
        customerAuthStore.customer = data.customer;
        setCustomer(data.customer);
      } catch (_error) {
        customerAuthStore.clear();
        setCustomer(null);
      }
    };

    verifyCustomer();
  }, []);

  useEffect(() => {
    let current = true;
    if (customerAuthStore.token && !customer) { setCartSyncReady(false); setCartSyncStatus("loading"); return undefined; }
    if (!customerAuthStore.token || !customer) { setCartSyncReady(false); setCartSyncStatus("idle"); return undefined; }
    setCartSyncReady(false);
    setCartSyncStatus("loading");
    api.customerCart().then((data) => {
      if (!current) return;
      setCart((localItems) => {
        const merged = new Map();
        (data.items || []).forEach((item) => { const key = `${item.product._id}:${item.variant?.sku || "base"}`; merged.set(key, { key, product: item.product, variant: item.variant || {}, quantity: item.quantity }); });
        localItems.forEach((item) => {
          if (shiprocketPackageDataMissing(item.product)) return;
          const remote = merged.get(item.key);
          merged.set(item.key, remote ? { ...remote, product: item.product, quantity: Math.max(remote.quantity, item.quantity) } : item);
        });
        return [...merged.values()];
      });
      setCartSyncReady(true);
      setCartSyncStatus("ready");
    }).catch((error) => {
      if (current) {
        setCartMessage(`Your saved cart could not be loaded: ${error.message}`);
        setCartSyncStatus("error");
        // Do not enable writes after a failed read: an empty local cart must
        // never overwrite a customer's existing database cart.
        setCartSyncReady(false);
      }
    });
    return () => { current = false; };
  }, [customer?.id]);

  useEffect(() => {
    if (!customer || !cartSyncReady) return undefined;
    const token = customerAuthStore.token;
    const revision = ++cartSaveRevision.current;
    let current = true;
    const items = cart.map((item) => ({ productId: item.product._id, variantSku: item.variant?.sku, quantity: item.quantity }));
    cartSaveQueue.current = cartSaveQueue.current.then(async () => {
      if (revision !== cartSaveRevision.current || token !== customerAuthStore.token) return;
      try {
        await api.saveCustomerCart(items);
      } catch (error) {
        if (!current || token !== customerAuthStore.token) return;
        const message = error.message || "Your cart could not be saved.";
        setCartMessage(message);
        showToast(message, "error");
      }
    });
    return () => { current = false; };
  }, [cart, customer?.id, cartSyncReady]);

  useEffect(() => {
    if (!cartMessage) return undefined;
    const timer = window.setTimeout(() => setCartMessage(""), 2600);
    return () => window.clearTimeout(timer);
  }, [cartMessage]);

  useEffect(() => {
    if (!cart.length || checkoutStep !== "confirmation") return;
    setCheckoutStep(customer ? "address" : "account");
    setOrderId("");
    setPaymentStatus("");
  }, [cart.length, checkoutStep, customer, orderId]);

  const heroSlides = useMemo(() => {
    const slides = heroItems?.length ? heroItems : [banner];
    return slides.filter(Boolean).filter((item) => item.isActive !== false);
  }, [heroItems, banner]);




  const storefrontProducts = useMemo(() => products.filter((product) => product.displayType !== "Reel" && !shiprocketPackageDataMissing(product)), [products]);
  const selectedCategoryIds = useMemo(() => {
    if (selectedCategory === "all") return null;
    const ids = new Set([String(selectedCategory)]);
    let changed = true;
    while (changed) {
      changed = false;
      categories.forEach((category) => {
        const parentId = String(category.parent?._id || category.parent || "");
        if (parentId && ids.has(parentId) && !ids.has(String(category._id))) {
          ids.add(String(category._id));
          changed = true;
        }
      });
    }
    return ids;
  }, [categories, selectedCategory]);
  const storefrontFeaturedProducts = useMemo(
    () => [...new Map(
      [...featuredProducts, ...storefrontProducts.filter((product) => product.isFeatured)]
        .map((product) => [String(product._id), product])
    ).values()]
      .filter((product) => product.displayType !== "Reel" && !shiprocketPackageDataMissing(product))
      .sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0)),
    [featuredProducts, storefrontProducts]
  );
  const categoryScopeProducts = useMemo(() => storefrontProducts.filter((product) => {
    const categoryId = String(product.category?._id || product.category || "");
    const parentId = String(product.category?.parent?._id || product.category?.parent || "");
    return (!selectedCategoryIds || selectedCategoryIds.has(categoryId) || selectedCategoryIds.has(parentId)) && (!featuredOnly || featuredProducts.some((featured) => String(featured._id) === String(product._id)));
  }), [storefrontProducts, featuredProducts, featuredOnly, selectedCategoryIds]);
  const catalogPrices = categoryScopeProducts.map((product) => Number(product.offerPrice || product.price)).filter(Number.isFinite);
  const catalogPriceMin = catalogPrices.length ? Math.floor(Math.min(...catalogPrices)) : 0;
  const catalogPriceMax = catalogPrices.length ? Math.ceil(Math.max(...catalogPrices)) : 0;
  const selectedPriceMin = filters.priceMin === "" ? catalogPriceMin : Number(filters.priceMin);
  const selectedPriceMax = filters.priceMax === "" ? catalogPriceMax : Number(filters.priceMax);
  const availableBrands = [...new Set(categoryScopeProducts.map(getProductBrand).filter(Boolean))].sort();
  const categoryById = useMemo(() => new Map(categories.map((category) => [String(category._id), category])), [categories]);
  const rootCategories = categories.filter((category) => !category.parent && category.isActive !== false);
  const rootCategoryFor = (category) => {
    let record = categoryById.get(String(category?._id || category || "")) || category;
    const visited = new Set();
    while (record?.parent && !visited.has(String(record._id))) {
      visited.add(String(record._id));
      const parent = record.parent;
      record = categoryById.get(String(parent?._id || parent)) || parent;
    }
    return record?._id && !record.parent && record.isActive !== false ? record : undefined;
  };
  const categoryCounts = new Map();
  storefrontProducts.forEach((product) => {
    const id = String(rootCategoryFor(product.category)?._id || "");
    if (id) categoryCounts.set(id, (categoryCounts.get(id) || 0) + 1);
  });
  const availableCategories = rootCategories.filter((category) => categoryCounts.has(String(category._id)));
  const availabilityItems = [["in-stock", `In stock (${categoryScopeProducts.filter((product) => !product.isStockManageable || product.stock > 0 || product.variants?.some((variant) => variant.stock > 0)).length})`], ["low-stock", `Low stock (${categoryScopeProducts.filter((product) => product.isStockManageable && product.stock > 0 && product.stock <= 10).length})`]].filter((item) => !item[1].endsWith("(0)"));
  const ratingItems = [4, 3, 2, 1].map((rating) => [String(rating), `${rating}★ & up (${categoryScopeProducts.filter((product) => product.reviewCount > 0 && product.averageRating >= rating).length})`]).filter((item) => !item[1].endsWith("(0)"));
  useEffect(() => { setFilters((current) => ({ ...current, brands: [], availability: [], ratings: [], priceMin: "", priceMax: "" })); }, [selectedCategory, featuredOnly]);

  const filteredProducts = useMemo(() => {
    const search = query.toLowerCase();
    const filtered = storefrontProducts.filter((product) => {
      if (dealType && !isActiveDeal(product, dealType, dealClock)) return false;
      if (featuredOnly && !featuredProducts.some((featured) => String(featured._id) === String(product._id))) return false;
      const categoryId = typeof product.category === "string" ? product.category : product.category?._id;
      const parentCategoryId = typeof product.category === "string" ? "" : product.category?.parent?._id || product.category?.parent;
      const brand = getProductBrand(product);
      const categoryMatch = !selectedCategoryIds || selectedCategoryIds.has(String(categoryId)) || selectedCategoryIds.has(String(parentCategoryId || ""));
      const textMatch = typoScore([
        product.name,
        product.shortDescription,
        product.category?.name,
        product.category?.parent?.name,
        getProductBrand(product),
        product.tags?.join(" ")
      ].join(" "), search);
      const price = Number(product.offerPrice || product.price);
      const priceMatch = price >= selectedPriceMin && price <= selectedPriceMax;
      const hasStock = !product.isStockManageable || product.stock > 0 || product.variants?.some((variant) => variant.stock > 0);
      const isLowStock = product.isStockManageable && ((product.stock > 0 && product.stock <= 10) || product.variants?.some((variant) => variant.stock > 0 && variant.stock <= 10));
      const stockMatch =
        filters.availability.length === 0 ||
        (filters.availability.includes("in-stock") && hasStock) ||
        (filters.availability.includes("low-stock") && isLowStock);
      const ratingMatch = filters.ratings.length === 0 || filters.ratings.some((rating) => product.reviewCount > 0 && product.averageRating >= Number(rating));
      const brandMatch = filters.brands.length === 0 || filters.brands.includes(brand);

      return categoryMatch && textMatch && priceMatch && stockMatch && ratingMatch && brandMatch;
    });

    return [...filtered].sort((a, b) => {
      if (filters.sort === "price-low") return Number(a.offerPrice || a.price) - Number(b.offerPrice || b.price);
      if (filters.sort === "price-high") return Number(b.offerPrice || b.price) - Number(a.offerPrice || a.price);
      if (filters.sort === "newest") return String(b.createdAt || b._id).localeCompare(String(a.createdAt || a._id));
      return 0;
    });
  }, [storefrontProducts, featuredProducts, featuredOnly, dealType, dealClock, query, selectedCategoryIds, filters, selectedPriceMin, selectedPriceMax]);


  const sectionsFor = (location) => contentSections.filter((section) => section.locations?.includes(location));
  const defaultHomeSections = [
    { type: "browse_collections", sortOrder: 2, isActive: true },
    { type: "seasonal_banner", sortOrder: 3, isActive: true },
    { type: "new_arrivals", sortOrder: 4, isActive: true },
    { type: "promo_banner", sortOrder: 5, isActive: true },
    { type: "blog", sortOrder: 6, isActive: true }
  ];
  const homeSections = withAnnouncementSection(settings.homeSections?.length ? settings.homeSections : defaultHomeSections)
    .filter((section) => section.isActive !== false && section.type !== "shipping_info")
    .sort((a, b) => (a.sortOrder || 0) - (b.sortOrder || 0));
  const productId = route.startsWith("#/product/") ? decodeURIComponent(route.replace("#/product/", "")) : "";
  // Use the detail endpoint as the authority for direct product routes. A
  // cached catalog summary can be stale and must not keep purchase buttons
  // available after the server rejects a product as unavailable.
  const routedProductData = productDetails[productId] || null;
  let routedAttribution = null;
  try { routedAttribution = productId ? JSON.parse(sessionStorage.getItem(`reseller_link_${productId}`) || "null") : null; } catch (_error) { routedAttribution = null; }
  const routedProduct = routedProductData && routedAttribution ? { ...routedProductData, offerPrice: routedAttribution.customerPrice, price: Math.max(Number(routedProductData.price || 0), Number(routedAttribution.customerPrice)), variants: (routedProductData.variants || []).map((variant) => ({ ...variant, price: routedAttribution.customerPrice })) } : routedProductData;
  const isProductsRoute = route.startsWith("#/products");
  const isProductRoute = Boolean(productId);
  const viewedProductId = routedProductData?._id;
  useEffect(() => {
    if (viewedProductId) recordProductClick(viewedProductId);
  }, [viewedProductId]);
  const isResellRoute = Boolean(resellerCode);
  const isCheckoutRoute = route.split("?")[0] === "#/checkout";
  const isWishlistRoute = route.split("?")[0] === "#/wishlist";
  const isCartRoute = route === "#/cart";
  const isAccountRoute = route.split("?")[0] === "#/account" || route.startsWith("#/account/orders/") || route.startsWith("#/support/customer/");
  const isReelsRoute = route.startsWith("#/reels");
  const isContactRoute = route === "#/contact";
  const blogSlug = route.startsWith("#/blog/") ? decodeURIComponent(route.replace("#/blog/", "")) : "";
  const isBlogRoute = Boolean(blogSlug);
  const routedBlogPost = blogDetails[blogSlug] || blogPosts.find((post) => post.slug === blogSlug);
  const pageSlug = route.startsWith("#/page/") ? decodeURIComponent(route.replace("#/page/", "")) : "";
  const customPage = settings.pages?.find((page) => page.isActive && page.slug === pageSlug);
  const isCustomPageRoute = Boolean(pageSlug);
  const reelSeedId = new URLSearchParams(route.split("?")[1] || "").get("product") || "";
  const reelSellerId = new URLSearchParams(route.split("?")[1] || "").get("seller") || "";
  const reelCategoryId = new URLSearchParams(route.split("?")[1] || "").get("category") || "";
  const reelAnchorId = new URLSearchParams(route.split("?")[1] || "").get("anchor") || "";
  const reelResumePosition = Number(new URLSearchParams(route.split("?")[1] || "").get("position"));
  const isReelResume = new URLSearchParams(route.split("?")[1] || "").get("resume") === "1";
  const reelCandidates = products.filter((product) => product.displayType === "Reel");
  const reelSeed = reelCandidates.find((product) => String(product._id) === reelSeedId);
  const savedReelAnchor = reelCandidates.find((product) => String(product._id) === reelAnchorId);
  const categoryId = (product) => String(product?.category?._id || product?.category || "");
  const categoryRoot = (product) => String(rootCategoryFor(product?.category)?._id || product?.category?.parent?._id || product?.category?.parent || categoryId(product));
  const sellerReels = reelSellerId
    ? reelCandidates.filter((product) => matchesSeller(product, reelSellerId))
    : reelCategoryId ? reelCandidates.filter((product) => categoryId(product) === reelCategoryId || categoryRoot(product) === reelCategoryId) : reelCandidates;
  const newestReels = [...sellerReels].sort((a, b) => new Date(b.createdAt || b.updatedAt || 0) - new Date(a.createdAt || a.updatedAt || 0));
  const reelAnchor = savedReelAnchor || reelSeed || newestReels[0];
  const reelProducts = (() => {
    if (!reelAnchor) return [];
    const sameSubcategory = newestReels.filter((item) => categoryId(item) === categoryId(reelAnchor));
    const siblingSubcategories = newestReels.filter((item) => categoryRoot(item) === categoryRoot(reelAnchor) && categoryId(item) !== categoryId(reelAnchor));
    const siblingOrder = [...new Set(siblingSubcategories.map(categoryId))];
    const sameCategory = siblingOrder.flatMap((subcategory) => siblingSubcategories.filter((item) => categoryId(item) === subcategory));
    const otherCategories = newestReels.filter((item) => categoryRoot(item) !== categoryRoot(reelAnchor));
    return reelSeed && !isReelResume ? [reelSeed, ...sameSubcategory.filter((item) => String(item._id) !== String(reelSeed._id)), ...sameCategory, ...otherCategories] : [...sameSubcategory, ...sameCategory, ...otherCategories];
  })();
  const sellerId = route.startsWith("#/sellers/") ? decodeURIComponent(route.replace("#/sellers/", "")) : "";
  const isSellerRoute = Boolean(sellerId);
  const isShopSeller = sellerId === SHOP_SELLER_ID;
  const shopSeller = {
    _id: SHOP_SELLER_ID,
    companyName: settings.shopName || "HRSBasket",
    profileImage: settings.logoUrl,
    address: settings.contactDetails?.address || settings.address,
    city: settings.contactDetails?.city,
    state: settings.contactDetails?.state,
    email: settings.contactDetails?.email || settings.email,
    mobile: settings.contactDetails?.mobile || settings.contactDetails?.phone || settings.phone
  };
  const sellerProducts = storefrontProducts.filter((product) => matchesSeller(product, sellerId));
  const sellerPageReels = reelCandidates.filter((product) => matchesSeller(product, sellerId));
  const routedSeller = isShopSeller ? shopSeller : sellerStores[sellerId] || sellerProducts[0]?.seller;
  const sellerCategoryCounts = new Map();
  sellerProducts.forEach((product) => {
    const id = String(rootCategoryFor(product.category)?._id || "");
    if (id) sellerCategoryCounts.set(id, (sellerCategoryCounts.get(id) || 0) + 1);
  });
  const sellerCategories = rootCategories.filter((category) => sellerCategoryCounts.has(String(category._id)));
  const visibleSellerProducts = sellerCategory === "all" ? sellerProducts : sellerProducts.filter((product) => String(rootCategoryFor(product.category)?._id) === sellerCategory);
  const cartTotal = cart.reduce((sum, item) => sum + cartUnitPrice(item) * item.quantity, 0);
  const cartCount = cart.reduce((sum, item) => sum + item.quantity, 0);
  const shippingCost = getShippingCost(cartTotal, checkout);
  const configuredShipping = getConfiguredShipping(shippingRules, cartTotal, cart);
  const displayShippingCost = cart.length ? configuredShipping.amount + Number(shiprocketQuote?.shippingAmount ?? shiprocketQuote?.amount ?? 0) : 0;
  const displayCodCharge = checkout.paymentType === "cod" ? Number(shiprocketQuote?.codChargedToCustomer || 0) + cart.reduce((sum, item) => sum + (item.product.seller?.shippingMode === "self" && item.product.codChargePaidBy === "customer" ? Number(item.product.codCharge || 0) * item.quantity : 0), 0) : 0;
  const needsCodQuote = (item) => item.product.seller?.shippingMode !== "self" && checkout.paymentType === "cod" && (!item.product.seller || item.product.codChargePaidBy === "customer" || item.product.seller?.shippingMode === "shiprocket");
  const hasRealtimeCustomerShipping = cart.some((item) => (item.product.seller?.shippingMode !== "self" && item.product.shippingMode === "realtime_customer") || needsCodQuote(item));
  const realtimeShippingPending = hasRealtimeCustomerShipping && !shiprocketQuote;
  const deliveryEstimate = shiprocketQuoteStatus || getDeliveryEstimate(checkout);
  const emailInvalid = checkout.email.length > 0 && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(checkout.email);

  useEffect(() => {
    const liveItems = cart.filter((item) => (item.product.seller?.shippingMode !== "self" && item.product.shippingMode === "realtime_customer") || needsCodQuote(item));
    const pincode = String(checkout.sameAsBilling ? checkout.billingPostalCode : checkout.postalCode).trim();
    if (!liveItems.length) { setShiprocketQuote(null); setShiprocketQuoteStatus(""); return; }
    if (!/^\d{6}$/.test(pincode)) { setShiprocketQuote(null); setShiprocketQuoteStatus("Shipping unavailable: enter a valid 6-digit pincode for real-time shipping"); return; }
    let active = true;
    setShiprocketQuote(null);
    setShiprocketQuoteStatus("Calculating real-time Shiprocket shipping…");
    api.shippingQuote(pincode, liveItems.map((item) => ({ productId: item.product._id, quantity: item.quantity, variantSku: item.variant?.sku })), checkout.paymentType === "cod")
      .then((quote) => { if (active) { setShiprocketQuote({ ...quote, amount: Number(Number(quote.amount || 0).toFixed(2)) }); setShiprocketQuoteStatus(checkout.paymentType === "cod" ? "COD Available ✓" : "Real-time Shiprocket shipping calculated"); } })
      .catch((error) => { if (active) { setShiprocketQuote(null); setShiprocketQuoteStatus(`Shipping unavailable: ${error.message}`); } });
    return () => { active = false; };
  }, [cart, checkout.sameAsBilling, checkout.billingPostalCode, checkout.postalCode, checkout.paymentType]);

  const openCategory = (category) => {
    setSelectedCategory(String(category._id));
    setQuery("");
    navigate("#/products");
  };

  const navigate = (nextRoute) => {
    const reelReturnRoute = window.history.state?.reelReturnRoute;
    window.history.pushState(reelReturnRoute ? { reelReturnRoute } : null, "", cleanStorefrontUrl(nextRoute));
    setRoute(nextRoute);
    window.dispatchEvent(new PopStateEvent("popstate"));
    setMobileMenuOpen(false);
    setMegaOpen(false);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  useEffect(() => {
    if (!resellerCode) return;
    let active = true;
    api.resolveResellerLink(resellerCode).then((result) => {
      if (!active) return;
      sessionStorage.setItem(`reseller_link_${result.product._id}`, JSON.stringify({ code: result.code, customerPrice: result.customerPrice }));
      navigate(`#/product/${encodeURIComponent(result.product._id)}`);
    }).catch((error) => { if (active) setCartMessage(error.message); });
    return () => { active = false; };
  }, [resellerCode]);
  const reelRouteForProduct = (product, position = 0) => {
    const params = new URLSearchParams();
    if (reelSellerId) params.set("seller", reelSellerId);
    if (reelCategoryId) params.set("category", reelCategoryId);
    params.set("product", product._id);
    if (reelProducts[0]?._id) params.set("anchor", reelProducts[0]._id);
    params.set("position", String(position));
    params.set("resume", "1");
    return `#/reels?${params.toString()}`;
  };
  const saveReelPosition = (product, position) => {
    const returnRoute = reelRouteForProduct(product, position);
    window.history.replaceState({ ...window.history.state, reelReturnRoute: returnRoute }, "", cleanStorefrontUrl(returnRoute));
    return returnRoute;
  };
  const openProduct = (product) => {
    navigate(`#/product/${encodeURIComponent(product._id)}`);
  };
  const openProductFromReel = (product, position) => {
    const returnRoute = saveReelPosition(product, position);
    openProduct(product);
    window.history.replaceState({ ...window.history.state, productReturnRoute: returnRoute, reelReturnRoute: returnRoute }, "", window.location.href);
  };
  const openSellerFromReel = (seller) => {
    const id = seller?._id || seller?.sellerNumber || (typeof seller === "string" ? seller : SHOP_SELLER_ID);
    setSellerCategory("all");
    navigate(`#/sellers/${encodeURIComponent(id)}`);
  };
  const returnFromReelPage = (fallbackRoute) => navigate(window.history.state?.reelReturnRoute || fallbackRoute);

  const openAllProducts = () => {
    setSelectedCategory("all");
    setQuery("");
    setFilters({ brands: [], availability: [], ratings: [], priceMin: "", priceMax: "", sort: "featured" });
    navigate("#/products");
  };

  const submitStoreSearch = (event) => {
    event.preventDefault();
    setSelectedCategory("all");
    setFilters({ brands: [], availability: [], ratings: [], priceMin: "", priceMax: "", sort: "featured" });
    navigate("#/products");
  };

  const goToLink = (linkUrl = "#/products") => {
    if (linkUrl.startsWith("#/") || linkUrl.startsWith("/")) navigate(linkUrl.startsWith("#") ? linkUrl : `#${linkUrl}`);
    else window.location.href = linkUrl;
  };

  const renderHomeSection = (section, index) => {
    if (section.type === "announcements") return <div className="shopSection" key={section._id || section.type}><DashboardAnnouncements announcements={settings.announcements} audience="customer" show="media" /></div>;
    if (section.type === "browse_collections") return <CategoryImageShowcase key={section._id || section.type} section={section} categories={availableCategories} onViewAll={() => navigate("#/categories")} onCategory={openCategory} />;
    if (section.type === "seasonal_banner") {
      const seasonalSections = sectionsFor("home_before_new_arrivals").filter((item) => (item.items || []).some((bannerItem) => bannerItem.imageUrl));
      return seasonalSections.length ? <ContentSections key={section._id || section.type} sections={seasonalSections} /> : null;
    }
    if (section.type === "new_arrivals") {
      const newArrivalColumns = Math.max(1, Number(section.columns || settings.productGridSize || 3));
      return (
        <div className="homeProductSections" key={section._id || section.type}><section className="shopSection" id="new-arrivals">
          <div className="shopSectionHeader templateSectionHeader">
            <div>
              <span className="eyebrow">Fresh collection</span>
              <h2>{section.title || "New Arrivals"}</h2>
              <p>{section.subtitle || "Template-inspired product cards with clean imagery, visible price, and direct cart actions."}</p>
            </div>
            <button className="shopLinkButton" type="button" onClick={() => navigate("#/products")}>View all</button>
          </div>
          <div className="productGrid" style={{ "--product-grid-size": newArrivalColumns }}>
            {storefrontProducts.slice(0, Math.max(6, newArrivalColumns * 2)).map((product) => (
              <ProductCard product={product} key={product._id} featured onView={openProduct} onAdd={addToCart} onBuy={buyNow} onSave={toggleSavedItem} saved={savedItems.some(item => item._id === product._id)} />
            ))}
          </div>
        </section><FeaturedProductsCarousel products={storefrontFeaturedProducts} onView={openProduct} onAdd={addToCart} onBuy={buyNow} onSave={toggleSavedItem} savedItems={savedItems} onViewAll={() => navigate("#/products?featured=true")} /></div>
      );
    }
    if (section.type === "promo_banner") return <PromoBanner key={section._id || section.type} banner={settings.promoBanner} onOpen={goToLink} />;
    if (section.type === "blog") return <TemplateEditorialSection key={section._id || section.type} posts={blogPosts} title={section.title} subtitle={section.subtitle} onOpen={(post) => navigate(`#/blog/${encodeURIComponent(post.slug)}`)} />;
    if (section.type === "instagram") return <TemplateInstagram key={section._id || section.type} />;
    if (section.type === "category_products") {
      const configuredCategories = [...new Set((section.categories?.length ? section.categories : [section.category])
        .map((category) => rootCategoryFor(category)).filter(Boolean))];
      const columns = Math.min(5, Math.max(3, Number(section.columns || settings.productGridSize || 3)));
      const mobileColumns = Math.min(3, Math.max(1, Number(section.mobileColumns || settings.mobileProductGridSize || 2)));
      const productLimit = Math.max(1, Number(section.productLimit || 6));
      const categoryRows = configuredCategories.map((category) => {
        const categoryId = String(category._id);
        const categoryProducts = storefrontProducts
          .filter((product) => String(rootCategoryFor(product.category)?._id) === categoryId)
          .sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0))
          .slice(0, productLimit);
        return { categoryId, category, categoryProducts };
      }).filter((row) => row.categoryProducts.length);
      if (!categoryRows.length) return null;
      return (
        <section className="homeCategoryProducts" key={section._id || `${section.type}-${index}`}>
          {categoryRows.map(({ categoryId, category, categoryProducts }, rowIndex) => <section className="shopSection categoryProductRow" key={categoryId}>
            <div className="shopSectionHeader templateSectionHeader">
              <div>
                <span className="eyebrow">{section.title || "Category picks"}</span>
                <h2>{category.name}</h2>
                {rowIndex === 0 && section.subtitle && <p>{section.subtitle}</p>}
              </div>
              <button className="shopLinkButton" type="button" onClick={() => { setSelectedCategory(categoryId); navigate("#/products"); }}>View all</button>
            </div>
            <div className="categoryProductRail" style={{ "--product-grid-size": columns, "--mobile-product-grid-size": mobileColumns }}>
              {categoryProducts.map((product) => (
                <ProductCard product={product} key={product._id} featured onView={openProduct} onAdd={addToCart} onBuy={buyNow} onSave={toggleSavedItem} saved={savedItems.some(item => item._id === product._id)} />
              ))}
            </div>
          </section>)}
        </section>
      );
    }
    if (section.type === "custom_content") {
      return <ContentSections key={section._id || `${section.type}-${index}`} sections={[{ ...section, columns: section.columns || 2 }]} />;
    }
    if (section.type === "custom_banner") {
      const bannerItems = (section.items || []).filter((item) => item.imageUrl);
      if (!bannerItems.length && section.banner?.imageUrl) bannerItems.push(section.banner);
      if (!bannerItems.length) return null;
      const columns = Math.max(1, Math.min(3, Number(section.columns) || bannerItems.length || 1));
      return <section className="customImageBannerGrid" style={{ "--custom-banner-columns": columns }} key={section._id || `${section.type}-${index}`}>{bannerItems.slice(0, columns).map((item, imageIndex) => { const { width, height } = storefrontBannerSize(item); const containerStyle = { ...(width > 0 ? { width: `${width}px`, maxWidth: "100%" } : {}), ...(height > 0 ? { height: `${height}px` } : {}), justifySelf: "center" }; const imageStyle = { ...(width > 0 ? { width: `${width}px`, maxWidth: "100%" } : {}), ...(height > 0 ? { height: `${height}px` } : {}) }; const image = <img src={item.imageUrl} style={imageStyle} alt={item.alt || item.title || `Promotional banner ${imageIndex + 1}`} />; return item.linkUrl ? <button type="button" style={containerStyle} onClick={() => goToLink(item.linkUrl)} key={`${item.imageUrl}-${imageIndex}`}>{image}</button> : <div style={containerStyle} key={`${item.imageUrl}-${imageIndex}`}>{image}</div>; })}</section>;
    }
    return null;
  };

  const toggleFilter = (group, value) => {
    setFilters((current) => ({
      ...current,
      [group]: current[group].includes(value) ? current[group].filter((item) => item !== value) : [...current[group], value]
    }));
  };

  const addToCart = (product, variant = {}, quantity = 1, { openDrawer = true } = {}) => {
    variant ||= {};
    if (shiprocketPackageDataMissing(product)) {
      const message = `${product.name} is unavailable because its Shiprocket shipping weight or dimensions are incomplete.`;
      setCartMessage(message);
      showToast(message, "error");
      return false;
    }
    const hasVariants = (product.variationOptions || []).length > 0;
    if (hasVariants && !variant.sku) variant = (product.variants || []).find(item => Number(item.stock) > 0 || item.backOrderAllowed) || {};
    const nextQuantity = Math.max(1, Math.floor(Number(quantity) || 1));
    if (hasVariants && !variant.sku) { showToast("Select an available product variation.", "error"); return false; }
    const stockManaged = hasVariants || product.isStockManageable;
    const stock = Number(hasVariants ? variant.stock : product.stock);
    const backOrderAllowed = hasVariants ? variant.backOrderAllowed : product.backOrderAllowed;
    if (stockManaged && stock < nextQuantity && !backOrderAllowed) {
      showToast(stock > 0 ? `Only ${stock} items are available.` : "This product is currently out of stock.", "error");
      return false;
    }
    let attribution = null;
    try { attribution = JSON.parse(sessionStorage.getItem(`reseller_link_${product._id}`) || "null"); } catch (_error) { attribution = null; }
    const attributedProduct = attribution ? { ...product, offerPrice: attribution.customerPrice, price: Math.max(Number(product.price || 0), Number(attribution.customerPrice)), variants: (product.variants || []).map((item) => ({ ...item, price: attribution.customerPrice })) } : product;
    const attributedVariant = attribution && variant?.sku ? { ...variant, price: attribution.customerPrice } : variant;
    setCart((current) => {
      const key = `${product._id || product.sku || product.name}:${variant.sku || "base"}:${attribution?.code || "direct"}`;
      const existing = current.find((item) => item.key === key);
      if (existing) {
        return current.map((item) => (item.key === key ? { ...item, quantity: item.quantity + nextQuantity } : item));
      }
      return [...current, { key, product: attributedProduct, variant: attributedVariant, quantity: nextQuantity, resellerCode: attribution?.code || "" }];
    });
    setCartMessage(`${nextQuantity} ${product.name}${nextQuantity > 1 ? " items" : ""} added to cart.`);
    showToast(`${product.name} added to cart.`);
    if (openDrawer) setCartOpen(true);
    return true;
  };

  const buyNow = (product, selectedVariant, quantity = 1) => {
    const variant = selectedVariant || (product.variants || []).find(item => Number(item.stock) > 0 || item.backOrderAllowed) || {};
    const hasVariants = (product.variationOptions || []).length > 0;
    const unavailable = hasVariants ? !variant.sku || (Number(variant.stock) <= 0 && !variant.backOrderAllowed) : product.isStockManageable && Number(product.stock) <= 0 && !product.backOrderAllowed;
    if (unavailable) { showToast("This product is currently out of stock.", "error"); return; }
    if (!addToCart(product, variant, quantity, { openDrawer: false })) return;
    setCartOpen(false);
    setOrderId("");
    setPaymentStatus("");
    setCheckoutStep(customer ? "address" : "account");
    navigate("#/checkout");
  };

  const updateCart = (key, quantity) => {
    showToast(quantity > 0 ? "Cart quantity updated." : "Item removed from cart.");
    setCart((current) => current.map((item) => (item.key === key ? { ...item, quantity } : item)).filter((item) => item.quantity > 0));
  };

  const toggleSavedItem = (product) => {
    showToast(savedItems.some(item => item._id === product._id) ? "Product removed from wishlist." : "Product added to wishlist.");
    setSavedItems((current) =>
      current.some((item) => item._id === product._id)
        ? current.filter((item) => item._id !== product._id)
        : [...current, product]
    );
    setCartMessage(
      savedItems.some((item) => item._id === product._id)
        ? `${product.name} removed from wishlist.`
        : `${product.name} saved for later.`
    );
  };

  const logoutCustomer = () => {
    customerAuthStore.clear();
    setCustomer(null);
    setCart([]);
    setAuthPopupOpen(false);
    setCartMessage("Logged out successfully. Your cart is saved to your account.");
    navigate("#/");
  };

  if (storefrontLoading) {
    return <main className="storefrontLoadingScreen" role="status" aria-live="polite"><BrandLogo settings={settings} loading className="storefrontLoadingBrand" showText={false} /><div className="storefrontLoadingSpinner" aria-hidden="true" /></main>;
  }

  if (storefrontError && !products.length && !Object.keys(settings).length) {
    return <main className="storefrontLoadingScreen storefrontLoadError"><div className="storefrontLoadingBrand"><span>HR</span><strong>HRSBasket</strong></div><h1>We couldn’t load the store</h1><p>{storefrontError}</p><button className="heroPrimary" type="button" onClick={onReloadStorefront}>Try Again</button></main>;
  }

  if (route.split("?")[0] === "#/categories") {
    return <StorefrontCategories categories={rootCategories} cartCount={cartCount}
      onBack={() => navigate("#/")}
      onSearch={() => { setSelectedCategory("all"); setQuery(""); setMobileSearchOpen(true); navigate("#/products"); }}
      onCart={() => navigate("#/cart")} onCategory={openCategory} />;
  }

  return (
    <StorefrontCategoryContext.Provider value={rootCategoryFor}>
    <div className="storefront" style={{ "--mobile-product-grid-size": settings.mobileProductGridSize || 2 }}>
      <MobileBottomNav label="Storefront" items={[
        { id: "#/", label: "Home", icon: "home", current: route === "#/" },
        { id: "#/products", label: "Shop", icon: "categories", current: isProductsRoute || isProductRoute },
        { id: "#/reels", label: "Reels", icon: "reels", current: isReelsRoute },
        { id: "#/cart", label: "Cart", icon: "products", badge: cartCount, current: isCartRoute || isCheckoutRoute },
        { id: "#/account", label: "Account", icon: "account", current: isAccountRoute }
      ]} onSelect={navigate} />
      <header className={`shopHeader marketplaceHeader${settings.stickyHeader === true ? " isSticky" : ""}`}>
        <nav className="marketplaceUtility" aria-label="Top menu">
          <div className="headerAnnouncements"><DashboardAnnouncements announcements={settings.announcements} audience="customer" show="text" compact autoOpenMedia={false} /></div>
          <div>
            <button type="button" onClick={() => navigate("#/seller/register")}>Become a Seller</button>
            <button type="button" onClick={() => navigate("#/reseller/register")}>Become a Reseller</button>
            <button type="button" onClick={() => customer ? navigate("#/account") : openCustomerAuth()}>Track Order</button>
            <button type="button" onClick={() => navigate("#/contact")}>Help &amp; Support</button>
          </div>
        </nav>
        <div className="shopHeaderTop">
          <button className="iconButton shopMenuButton" type="button" aria-label="Open menu" onClick={() => setMobileMenuOpen((open) => !open)}>
            <Menu size={23} />
          </button>
          <button className="shopLogo" type="button" onClick={() => navigate("#/")} aria-label={`${settings.shopName || "HRSBasket"} home`}>
            <BrandLogo settings={settings} />
          </button>
            <div className="searchCategorySelectWrap">
              <button type="button" className="searchCategorySelect" aria-expanded={searchCategoryOpen} onClick={() => setSearchCategoryOpen((open) => !open)}>
                <Grid2X2 size={15} /><span>{availableCategories.find((category) => String(category._id) === String(selectedCategory))?.name || "All Categories"}</span>
                <ChevronDown size={13} />
              </button>
              {searchCategoryOpen && (
                <div className="searchCategoryDropdown">
                  <button type="button" className={selectedCategory === "all" ? "active" : ""} onClick={() => { setSelectedCategory("all"); setSearchCategoryOpen(false); }}>
                    All Categories
                  </button>
                  {availableCategories.map((category) => (
                    <button
                      key={category._id}
                      type="button"
                      className={String(category._id) === String(selectedCategory) ? "active" : ""}
                      onClick={() => {
                        setSelectedCategory(category._id);
                        setSearchCategoryOpen(false);
                      }}
                    >
                      {category.name}
                    </button>
                  ))}
                </div>
              )}
            </div>
          <SearchAutocomplete products={products} categoryName={(product) => rootCategoryFor(product.category)?.name} query={query} onChange={setQuery} mobileOpen={mobileSearchOpen} onSubmit={event => { submitStoreSearch(event); setMobileSearchOpen(false); }} onSelect={product => { setMobileSearchOpen(false); openProduct(product); }} imageFor={productImage} formatPrice={money} onImageError={useProductImageFallback} />
          <div className="shopActions"><div className="headerDelivery"><small>Deliver to</small><strong><MapPin size={11} /> India</strong></div>
            <button className="iconButton headerActionButton" type="button" aria-label="Wishlist" onClick={() => navigate("#/wishlist")}>
              <Heart size={20} /><small>Wishlist</small>
              {savedItems.length > 0 && <span className="iconCount">{savedItems.length}</span>}
            </button>
            <button className="iconButton headerActionButton" type="button" aria-label={customer ? "Customer account" : "Customer login"} onClick={() => customer ? navigate("#/account") : openCustomerAuth()}>
              <UserRound size={20} /><small>{customer ? "Account" : "Login"}</small>
            </button>
            <button className="iconButton headerActionButton cartIconButton" type="button" aria-label={`Cart with ${cartCount} items`} onClick={() => setCartOpen(true)}>
              <ShoppingCart size={20} /><small>Cart</small>{cartCount > 0 && <span>{cartCount}</span>}
            </button>
          </div>
        </div>
        <nav className={mobileMenuOpen ? "shopNav open" : "shopNav"} aria-label="Primary navigation">
          <button type="button" className="navMegaTrigger" aria-expanded={megaOpen} onClick={() => setMegaOpen((open) => !open)}>Shop by Category <ChevronDown size={11} /></button>
          <div className="marketplaceMenuLinks">
            <button type="button" className="navAccountLink" aria-current={isAccountRoute ? "page" : undefined} onClick={() => navigate("#/account")}><UserRound size={17} aria-hidden="true" /> Account</button>
            <button type="button" className="navReelsLink" aria-current={isReelsRoute ? "page" : undefined} onClick={() => navigate("#/reels")}><ReelsNavIcon size={19} /> Reels <span className="reelsHotBadge">HOT</span></button>
            <button type="button" onClick={() => { openAllProducts(); navigate("#/products?deal=super"); }}>Super Deals <b className="menuBadge">HOT</b></button>
            <button type="button" onClick={() => { openAllProducts(); navigate("#/products?deal=today"); }}>Today's Deals <b className="menuBadge new">NEW</b></button>
            <button type="button" onClick={() => { setSelectedCategory("all"); navigate("#/products?featured=true"); }}>Best Sellers</button>
            <button type="button" onClick={() => { openAllProducts(); setFilters((current) => ({ ...current, sort: "newest" })); }}>New Arrivals</button>
            <button type="button" onClick={() => navigate("#/seller/register")}>Sell on {settings.shopName || "HRSBasket"}</button>
            <button type="button" onClick={() => navigate("#/seller")}>Seller Login</button>
            <button type="button" onClick={() => customer ? navigate("#/account") : openCustomerAuth()}>Track Order</button>
          </div>
        </nav>
        {megaOpen && (
          <div className="megaMenu">
            <div>
              <span>Categories</span>
              {availableCategories.map((category) => (
                <button
                  key={category._id}
                  type="button"
                  onClick={() => {
                    setSelectedCategory(category._id);
                    setMegaOpen(false);
                    navigate("#/products");
                  }}
                >
                  {category.name}
                </button>
              ))}
            </div>
            <div>
              <span>Popular</span>
              <a href="#featured">Best sellers</a>
              <button type="button" onClick={() => navigate("#/products")}>New arrivals</button>
              <button type="button" onClick={() => navigate("#/products")}>Low stock picks</button>
            </div>
            <div className="megaFeature">
              <strong>Fast, focused shopping</strong>
              <p>Search, filter, compare, and checkout without leaving the page.</p>
            </div>
          </div>
        )}
      </header>

      <main className="shopMain">
        {componentLoading && <ComponentLoader label="Loading section" />}
        {!componentLoading && isWishlistRoute && <section className="shopSection"><div className="shopSectionHeader"><div><h1>My Wishlist</h1><p>{savedItems.length} saved products · Saved in this browser</p></div><button className="shopLinkButton" onClick={() => navigate("#/products")}>Continue shopping</button></div><div className="productGrid">{savedItems.map(item => { const product = products.find(product => product._id === item._id) || item; return <ProductCard key={product._id} product={product} onView={openProduct} onAdd={addToCart} onBuy={buyNow} onSave={toggleSavedItem} saved />; })}</div>{!savedItems.length && <p>Your wishlist is empty. Tap the heart on a product to save it here.</p>}</section>}
        {!componentLoading && !isWishlistRoute && !isProductsRoute && !isProductRoute && !isResellRoute && !isCheckoutRoute && !isCartRoute && !isSellerRoute && !isAccountRoute && !isReelsRoute && !isContactRoute && !isCustomPageRoute && !isBlogRoute && (
          <>
        <HomeHeroCarousel slides={heroSlides} />

        {productBanners.length > 0 && <section className="productBannerGrid" style={{ "--banner-columns": productBannerColumns === 1 ? 1 : 2 }}>{productBanners.map((item) => <button key={item._id} type="button" onClick={() => openProduct({ _id: item.product?._id || item.product })}><img src={item.imageUrl} alt={item.title || item.product?.name || "Product banner"} />{item.title && <span>{item.title}</span>}</button>)}</section>}

        {homeSections.map(renderHomeSection)}
          </>
        )}

        {!componentLoading && isBlogRoute && <BlogDetailPage post={routedBlogPost} loading={blogDetailLoading} onBack={() => navigate("#/")} />}

        {!componentLoading && isProductsRoute && (
        <section className="shopSection productBrowser" id="products">
          {filtersOpen && <div className="filterPopupBackdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) setFiltersOpen(false); }}>
            <section className="filterPopup" role="dialog" aria-modal="true" aria-labelledby="product-filter-title">
              <header className="filterPopupHeader"><h2 id="product-filter-title">Filters</h2><button className="filterPopupClose" type="button" aria-label="Close filters" onClick={() => setFiltersOpen(false)}><X size={20} /></button></header>
              <aside className="filterPanel" aria-label="Product filters">
            <fieldset className="filterGroup categoryFilter"><legend>Category</legend><label><input type="radio" name="catalog-category" checked={selectedCategory === "all"} onChange={() => setSelectedCategory("all")} /><span>All categories ({storefrontProducts.length})</span></label>{availableCategories.map((category) => { const count = categoryCounts.get(String(category._id)); return <label key={category._id}><input type="radio" name="catalog-category" checked={String(selectedCategory) === String(category._id)} onChange={() => setSelectedCategory(category._id)} /><span>{category.name} ({count})</span></label>; })}</fieldset>
            {availableBrands.length > 0 && <FilterGroup title="Brand" items={availableBrands.map((brand) => [brand, `${brand} (${categoryScopeProducts.filter((product) => getProductBrand(product) === brand).length})`])} selected={filters.brands} onToggle={(value) => toggleFilter("brands", value)} />}
            {availabilityItems.length > 0 && <FilterGroup title="Availability" items={availabilityItems} selected={filters.availability} onToggle={(value) => toggleFilter("availability", value)} />}
            {ratingItems.length > 0 && <FilterGroup title="Ratings" items={ratingItems} selected={filters.ratings} onToggle={(value) => toggleFilter("ratings", value)} />}
            <fieldset className="filterGroup priceRangeFilter"><legend>Price range</legend><div className="priceRangeValues"><span>{money(selectedPriceMin)}</span><span>{money(selectedPriceMax)}</span></div><label><span>Minimum</span><input type="range" min={catalogPriceMin} max={catalogPriceMax || 1} value={selectedPriceMin} onChange={(event) => setFilters((current) => ({ ...current, priceMin: Math.min(Number(event.target.value), selectedPriceMax) }))} /></label><label><span>Maximum</span><input type="range" min={catalogPriceMin} max={catalogPriceMax || 1} value={selectedPriceMax} onChange={(event) => setFilters((current) => ({ ...current, priceMax: Math.max(Number(event.target.value), selectedPriceMin) }))} /></label><div className="priceNumberFields"><input aria-label="Minimum price" type="number" min={catalogPriceMin} max={selectedPriceMax} value={selectedPriceMin} onChange={(event) => setFilters((current) => ({ ...current, priceMin: event.target.value }))} /><input aria-label="Maximum price" type="number" min={selectedPriceMin} max={catalogPriceMax} value={selectedPriceMax} onChange={(event) => setFilters((current) => ({ ...current, priceMax: event.target.value }))} /></div></fieldset>
            <button className="shopLinkButton" type="button" onClick={() => { setSelectedCategory("all"); setFilters({ brands: [], availability: [], ratings: [], priceMin: "", priceMax: "", sort: "featured" }); }}>Clear all filters</button>
              </aside>
            </section>
          </div>}
          <div>
            <div className="shopSectionHeader productHeader">
              <div>
                <span className="eyebrow">Catalog</span>
                <h2>{dealType === "super" ? "Super Deals" : dealType === "today" ? "Today’s Deals" : featuredOnly ? "Featured Products" : "All Products"}</h2>
              </div>
              <div className="resultTools">
                <ContentSections sections={sectionsFor("products_top_right")} compact />
                <button className="filterToggle" type="button" aria-haspopup="dialog" aria-expanded={filtersOpen} onClick={() => setFiltersOpen(true)}>
                  <SlidersHorizontal size={16} />
                  {filtersOpen ? "Hide filters" : "Filters"}
                </button>
                <span className="resultCount">{filteredProducts.length} results</span>
                <label className="sortSelect">
                  <span>Sort</span>
                  <select value={filters.sort} onChange={(event) => setFilters((current) => ({ ...current, sort: event.target.value }))}>
                    <option value="featured">Featured</option>
                    <option value="newest">Newest</option>
                    <option value="price-low">Price: low to high</option>
                    <option value="price-high">Price: high to low</option>
                  </select>
                </label>
                <label className="sortSelect">
                  <span>Products per row</span>
                  <select aria-label="Products per row" value={productGridSize} onChange={(event) => {
                    const size = Number(event.target.value);
                    setProductGridSize(size);
                    try { localStorage.setItem("storefront_product_grid_size", String(size)); }
                    catch { showToast("Grid size preference could not be saved in this browser."); }
                  }}>
                    <option value={2}>2</option>
                    <option value={3}>3</option>
                    <option value={4}>4</option>
                    <option value={5}>5</option>
                    <option value={6}>6</option>
                  </select>
                </label>
              </div>
            </div>
            <div className="productGrid" style={{ "--product-grid-size": productGridSize, "--mobile-product-grid-size": Math.min(productGridSize, 2) }}>
              {filteredProducts.map((product) => (
                <ProductCard
                  product={product}
                  key={product._id}
                  onView={openProduct}
                  onAdd={addToCart} onBuy={buyNow}
                  onSave={toggleSavedItem}
                  saved={savedItems.some((item) => item._id === product._id)}
                />
              ))}
              {products.length > 0 && filteredProducts.length === 0 && <div className="catalogEmptyState"><ShoppingBag size={34} /><h3>No products match the selected filters.</h3><p>Clear the current category, search, and price filters to see all available products.</p><button className="heroPrimary" type="button" onClick={openAllProducts}>Show All Products</button></div>}
              {products.length === 0 && <div className="catalogEmptyState"><ShoppingBag size={34} /><h3>No products are currently available.</h3><p>Products will appear here after they are added and activated by the store administrator.</p></div>}
            </div>
          </div>
        </section>
        )}

        {!componentLoading && isCartRoute && (
          <CartPage
            cart={cart}
            total={cartTotal}
            shippingCost={displayShippingCost}
            codCharge={displayCodCharge}
            shippingPending={realtimeShippingPending}
            firstOrderDiscount={firstOrderDiscount}
            deliveryEstimate={deliveryEstimate}
            onUpdate={updateCart}
            onRemove={(key) => setCart((current) => current.filter((item) => item.key !== key))}
            onViewProduct={openProduct}
            onCheckout={() => navigate("#/checkout")}
            onBack={() => navigate("#/products")}
          />
        )}

        {!componentLoading && isReelsRoute && reelSellerId && !reelSeedId && <SellerReelsGallery products={newestReels} seller={reelSellerId === SHOP_SELLER_ID ? shopSeller : newestReels[0]?.seller} loading={storefrontLoading} error={storefrontError} onRetry={onReloadStorefront} onOpen={(product) => navigate(`#/reels?seller=${encodeURIComponent(reelSellerId)}&product=${encodeURIComponent(product._id)}`)} onBack={() => navigate("#/reels")} />}
        {!componentLoading && isReelsRoute && (!reelSellerId || reelSeedId) && <ReelsViewer products={reelProducts} initialIndex={isReelResume ? reelResumePosition : 0} initialProductId={isReelResume ? reelSeedId : ""} sellerScoped={Boolean(reelSellerId)} loading={storefrontLoading} error={storefrontError} onRetry={onReloadStorefront} customer={customer} onRequireLogin={() => openCustomerAuth()} onPositionChange={saveReelPosition} onProduct={openProductFromReel} onCategory={(category) => navigate(category ? `#/reels?category=${encodeURIComponent(category._id)}` : "#/reels")} onSeller={openSellerFromReel} onBuy={(product) => buyNow(product)} onBack={() => navigate(reelSellerId ? `#/reels?seller=${encodeURIComponent(reelSellerId)}` : "#/products")} />}
        {!componentLoading && isContactRoute && <ContactPage details={{ address: settings.contactDetails?.address || settings.address, state: settings.contactDetails?.state, city: settings.contactDetails?.city, pincode: settings.contactDetails?.pincode, email: settings.contactDetails?.email || settings.email, mobile: settings.contactDetails?.mobile, phone: settings.contactDetails?.phone || settings.phone, googleMapUrl: settings.contactDetails?.googleMapUrl }} customer={customer} />}
        {!componentLoading && isCustomPageRoute && <section className="shopSection customPage"><button className="shopLinkButton backButton" type="button" onClick={() => navigate("#/")}>Back to home</button>{customPage ? <><span className="eyebrow">Information</span><h1>{customPage.title}</h1><div className="customPageContent" dangerouslySetInnerHTML={{ __html: customPage.content }} /></> : <><h1>Page not found</h1><p>This page is unavailable.</p></>}</section>}

        {!componentLoading && isCheckoutRoute && customerAuthStore.token && !["ready", "error"].includes(cartSyncStatus) && <ComponentLoader label="Restoring your cart" />}
        {!componentLoading && isCheckoutRoute && !(customerAuthStore.token && !["ready", "error"].includes(cartSyncStatus)) && (
          <CheckoutPage
            cart={cart}
            setCart={setCart}
            total={cartTotal}
            checkout={checkout}
            setCheckout={setCheckout}
            checkoutStep={checkoutStep}
            setCheckoutStep={setCheckoutStep}
            shippingCost={displayShippingCost}
            codCharge={displayCodCharge}
            shippingPending={realtimeShippingPending}
            firstOrderDiscount={firstOrderDiscount}
            shippingRuleId={configuredShipping.ruleId}
            shippingLabel={configuredShipping.label}
            paymentMethods={paymentMethods}
            customer={customer}
            setCustomer={setCustomer}
            deliveryEstimate={deliveryEstimate}
            shiprocketQuoteStatus={shiprocketQuoteStatus}
            emailInvalid={emailInvalid}
            paymentStatus={paymentStatus}
            setPaymentStatus={setPaymentStatus}
            orderId={orderId}
            setOrderId={setOrderId}
            onBack={() => {
              const returnRoute = window.history.state?.productReturnRoute;
              if (returnRoute) navigate(returnRoute);
              else navigate("#/products");
            }}
          />
        )}

        {!componentLoading && isProductRoute && routedProduct && (
          <ProductDetailPage
            key={routedProduct._id}
            product={routedProduct}
            products={storefrontProducts}
            gridColumns={Number(settings.productRecommendationColumns) || 5}
            recommendationSections={settings.productRecommendationSections || {}}
            productDetailSections={settings.productDetailSections}
            customer={customer}
            activeTab={activeTab}
            setActiveTab={setActiveTab}
            onAdd={addToCart} onBuy={buyNow}
            onView={openProduct}
            savedItems={savedItems}
            onSave={toggleSavedItem}
            saved={savedItems.some((item) => item._id === routedProduct._id)}
            onBack={() => returnFromReelPage("#/products")}
            contentSections={sectionsFor("product_detail_below_details")}
            assurances={settings.productAssurances}
            onWatchReel={routedProduct.videoUrl ? () => navigate(`#/reels?product=${encodeURIComponent(routedProduct._id)}`) : undefined}
            onHome={() => navigate("#/")}
            onCategory={openCategory}
          />
        )}

        {!componentLoading && isProductRoute && !routedProduct && productDetailLoading && (
          <section className="shopSection emptyRoute"><div className="storefrontLoadingSpinner" aria-hidden="true" /><h2>Loading product…</h2></section>
        )}

        {!componentLoading && isProductRoute && !routedProduct && !productDetailLoading && (
          <section className="shopSection emptyRoute">
            <h2>{productDetailErrors[productId] ? "Product temporarily unavailable" : "Product not found"}</h2>
            <p>{productDetailErrors[productId] || "The product may have moved or is no longer available."}</p>
            <button className="heroPrimary" type="button" onClick={() => navigate("#/products")}>Back to Products</button>
          </section>
        )}

        {!componentLoading && isSellerRoute && <section className="shopSection sellerStorefront"><button className="shopLinkButton backButton" type="button" onClick={() => returnFromReelPage("#/products")}>{window.history.state?.reelReturnRoute ? "Back to Reel" : "Back to Products"}</button><div className="sellerStorefrontHeader">{routedSeller?.profileImage ? <img className="sellerStorefrontAvatar" src={routedSeller.profileImage} alt="" /> : <Store size={38} />}<div><span className="eyebrow">Seller storefront</span><h2>{routedSeller?.businessName || routedSeller?.companyName || "Seller products"}</h2><p>{[routedSeller?.address, routedSeller?.city, routedSeller?.state].filter(Boolean).join(", ") || "Verified marketplace seller"}</p>{routedSeller?.sellerNumber && <small>Seller ID: {routedSeller.sellerNumber}</small>}{routedSeller?.createdAt && <small>Registered with us since {new Date(routedSeller.createdAt).toLocaleDateString("en-IN", { month: "long", year: "numeric" })}</small>}{routedSeller?.email && <small><a href={`mailto:${routedSeller.email}`}>{routedSeller.email}</a></small>}{routedSeller?.mobile && <small><a href={`tel:${routedSeller.mobile.replace(/[^\d+]/g, "")}`}>{routedSeller.mobile}</a></small>}</div><strong>{sellerProducts.length} approved product{sellerProducts.length === 1 ? "" : "s"}</strong></div>{!isShopSeller && <SellerStoreRating sellerId={routedSeller?._id || sellerId} />}<div className="sellerContentHeading"><div><span className="eyebrow">Watch this seller</span><h3>Reels ({sellerPageReels.length})</h3></div></div>{sellerPageReels.length ? <div className="sellerReelsGrid sellerStoreReelsGrid">{sellerPageReels.map((product) => <button key={product._id} type="button" onClick={() => navigate(`#/reels?seller=${encodeURIComponent(routedSeller?._id || sellerId)}&product=${encodeURIComponent(product._id)}`)} aria-label={`Watch ${product.name}`}>{reelProductImage(product) ? <img src={reelProductImage(product)} alt="" /> : <video src={`${productReelUrl(product)}#t=0.1`} muted playsInline preload="metadata" />}<span><Video size={18} /><strong>{product.name}</strong></span></button>)}</div> : <p>No active reels from this seller yet.</p>}<div className="sellerContentHeading"><div><span className="eyebrow">Shop this seller</span><h3>Products ({sellerProducts.length})</h3></div></div>{sellerCategories.length > 0 && <nav className="sellerStoreCategories" aria-label="Store categories"><button type="button" className={sellerCategory === "all" ? "active" : ""} onClick={() => setSellerCategory("all")}>All Products <span>{sellerProducts.length}</span></button>{sellerCategories.map((category) => { const id = String(category?._id || category); return <button type="button" className={sellerCategory === id ? "active" : ""} key={id} onClick={() => setSellerCategory(id)}>{category?.name || "Category"}<span>{sellerCategoryCounts.get(id)}</span></button>; })}</nav>}<div className="productGrid" style={{ "--product-grid-size": settings.productGridSize || 3 }}>{visibleSellerProducts.map((product) => <ProductCard product={product} key={product._id} onView={openProduct} onAdd={addToCart} onBuy={buyNow} onSave={toggleSavedItem} saved={savedItems.some((item) => item._id === product._id)} />)}{!visibleSellerProducts.length && <p>No active products are available in this category.</p>}</div></section>}

        {!componentLoading && isAccountRoute && customer && <CustomerDashboard customer={customer} setCustomer={setCustomer} onLogout={logoutCustomer} settings={settings} pageMode onClose={() => navigate("#/")} />}
        {!componentLoading && isAccountRoute && !customer && <section className="shopSection accountLoginRequired"><UserRound size={40} /><h2>Sign in to view your account</h2><p>Access your orders, profile, and saved addresses.</p><button className="heroPrimary" type="button" onClick={() => openCustomerAuth()}>Login or Create Account</button></section>}

        {!componentLoading && !isReelsRoute && <ShopBenefits items={settings.benefitItems} />}
      </main>

      <ShopFooter settings={settings} paymentMethods={paymentMethods} onNavigate={url => navigate(url.startsWith("#/") ? url : `#${url}`)} />
      <WhatsAppSupport number={settings.whatsappSupportNumber} shopName={settings.shopName} />

      {cartMessage && <div className="cartToast" role="status">{cartMessage}</div>}

      {route.split("?")[0] === "#/reset-password" && <div className="modalOverlay" role="dialog" aria-modal="true" aria-labelledby="customer-reset-title"><section className="customerAuthModal"><button className="modalClose" type="button" onClick={() => navigate("#/")} aria-label="Close password reset"><X size={20} /></button><div><span className="eyebrow">Customer account</span><h2 id="customer-reset-title">Reset your password</h2></div><CustomerPasswordResetForm token={new URLSearchParams(route.split("?")[1] || "").get("token") || ""} email={new URLSearchParams(route.split("?")[1] || "").get("email") || ""} onBack={() => { navigate("#/"); openCustomerAuth(); }} /></section></div>}

      {authPopupOpen && (
        <CustomerAuthModal
          authMode={authMode}
          setAuthMode={setAuthMode}
          customer={customer}
          setCustomer={setCustomer}
          onSuccess={(signedInCustomer, mode) => {
            setCartMessage(mode === "signup" ? `Account created. Signed in successfully as ${signedInCustomer.name}.` : `Signed in successfully as ${signedInCustomer.name}.`);
            setAuthPopupOpen(false);
          }}
          onLogout={logoutCustomer}
          onClose={() => setAuthPopupOpen(false)}
        />
      )}

      <CartDrawer
        open={cartOpen}
        cart={cart}
        total={cartTotal}
        onClose={() => setCartOpen(false)}
        onUpdate={updateCart}
        onRemove={(key) => setCart((current) => current.filter((item) => item.key !== key))}
        onViewProduct={(product) => { setCartOpen(false); openProduct(product); }}
        shippingCost={displayShippingCost}
        codCharge={displayCodCharge}
        shippingPending={realtimeShippingPending}
        firstOrderDiscount={firstOrderDiscount}
        deliveryEstimate={deliveryEstimate}
        onCheckout={() => {
          setCartOpen(false);
          navigate("#/checkout");
        }}
        onViewCart={() => {
          setCartOpen(false);
          navigate("#/cart");
        }}
      />
    </div>
    </StorefrontCategoryContext.Provider>
  );
}

function FilterGroup({ title, items, selected, onToggle, swatches = false }) {
  return (
    <fieldset className="filterGroup">
      <legend>{title}</legend>
      {items.map((item) => {
        const value = Array.isArray(item) ? item[0] : item;
        const label = Array.isArray(item) ? item[1] : item;
        return (
          <label key={value} className={swatches ? "swatchFilter" : ""}>
            <input type="checkbox" checked={selected.includes(value)} onChange={() => onToggle(value)} />
            {swatches && <span className={`swatch swatch${label}`} />}
            <span>{label}</span>
          </label>
        );
      })}
    </fieldset>
  );
}

function TemplateCategoryShowcase({ onNavigate }) {
  return (
    <section className="shopSection templateShowcase" aria-label="Featured category tiles">
      <button className="templateTile templateTileLarge" type="button" onClick={() => onNavigate("#/products")}>
        <span>Living Room</span>
        <strong>Designer chairs</strong>
        <i />
      </button>
      <div className="templateTileStack">
        <button className="templateTile templateTileTop2" type="button" onClick={() => onNavigate("#/products")}>
          <span>Decor</span>
          <strong>Warm textures</strong>
        </button>
        <button className="templateTile templateTileTop3" type="button" onClick={() => onNavigate("#/products")}>
          <span>Kitchen</span>
          <strong>Daily essentials</strong>
        </button>
      </div>
      <div className="templateTileStack">
        <button className="templateTile templateTileTop4" type="button" onClick={() => onNavigate("#/products")}>
          <span>Bedroom</span>
          <strong>Soft layers</strong>
        </button>
        <button className="templateTile templateTileTop5" type="button" onClick={() => onNavigate("#/products")}>
          <span>New season</span>
          <strong>Explore the edit</strong>
        </button>
      </div>
    </section>
  );
}

function CategoryImageShowcase({ section = {}, categories, onViewAll, onCategory }) {
  const displayedCategories = categories.filter((category) => String(category.imageUrl || "").trim());
  const railRef = useRef(null);
  const canAutoScroll = displayedCategories.length > 1;

  useEffect(() => {
    if (!canAutoScroll) return undefined;
    const rail = railRef.current;
    const hover = window.matchMedia("(any-hover: hover)");
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const timer = window.setInterval(() => {
      if (document.hidden || reducedMotion.matches || rail.querySelector(":focus-visible")) return;
      if (hover.matches && rail.matches(":hover")) return;

      const maxScroll = rail.scrollWidth - rail.clientWidth;
      if (maxScroll <= 1) return;
      if (rail.scrollLeft >= maxScroll - 1) {
        rail.scrollTo({ left: 0, behavior: "instant" });
        return;
      }

      const [first, second] = rail.children;
      const step = second.getBoundingClientRect().left - first.getBoundingClientRect().left;
      rail.scrollBy({ left: step, behavior: "smooth" });
    }, 3200);
    return () => window.clearInterval(timer);
  }, [canAutoScroll]);

  const categoryButton = (category, index) => (
    <button key={category._id} type="button" style={{ "--category-pastel": ["#fff0b5", "#ffe0ed", "#d7f3ff", "#ffdeeb", "#def4ce"][index % 5], "--category-label": ["#ffe34b", "#f77eb5", "#48c8f4", "#f482b5", "#9bdb79"][index % 5] }} onClick={() => onCategory(category)}>
      <span className="categoryImageDisc"><img loading="lazy" src={category.imageUrl} alt="" /></span>
      <span className="categoryImageLabel">{category.name}</span>
    </button>
  );

  return (
    <section className="shopSection categoryImageShowcase" id="categories">
      <div className="templateSectionIntro">
        <span className="eyebrow">Shop by category</span>
        <h2>{section.title || "Browse Collections"}</h2>
        {section.subtitle && <p>{section.subtitle}</p>}
      </div>
      <button className="shopLinkButton categoryDirectoryLink" type="button" onClick={onViewAll}>View all categories</button>
      <div className="categoryImageGrid categoryScrollRail" ref={railRef}>
        {displayedCategories.map(categoryButton)}
      </div>
    </section>
  );
}

function ContentSections({ sections = [], compact = false }) {
  if (!sections.length) return null;

  return (
    <div className={compact ? "contentSections compact" : "shopSection contentSections"}>
      {sections.map((section) => (
        <section className="customContentSection" key={section._id || section.title} style={{ "--section-columns": section.columns || 2 }}>
          {!compact && (
            <div className="templateSectionIntro">
              <span className="eyebrow">Featured</span>
              <h2>{section.title}</h2>
              {section.subtitle && <p>{section.subtitle}</p>}
            </div>
          )}
          <div className="customContentGrid">
            {(section.items || []).map((item, index) => {
              const body = (
                <>
                  {item.type !== "text" && item.imageUrl && <img loading="lazy" src={item.imageUrl} alt={item.title || section.title} />}
                  {item.type !== "image" && (
                    <span>
                      {item.title && <strong>{item.title}</strong>}
                      {item.text && <small>{item.text}</small>}
                      {item.linkLabel && <b>{item.linkLabel}</b>}
                    </span>
                  )}
                </>
              );
              return item.linkUrl ? (
                <a className="customContentItem" href={item.linkUrl} key={item._id || index}>{body}</a>
              ) : (
                <div className="customContentItem" key={item._id || index}>{body}</div>
              );
            })}
          </div>
        </section>
      ))}
    </div>
  );
}

function PromoBanner({ banner = {}, onOpen }) {
  if (banner?.isActive === false || !banner?.imageUrl) return null;
  return <button className="promoBannerImageOnly" type="button" onClick={() => onOpen(banner.linkUrl || "#/products")}><img src={banner.imageUrl} alt="Promotional banner" /></button>;
}

function TemplateEditorialSection({ posts = [], title = "Stories, guides, and style notes", subtitle = "", onOpen }) {
  if (!posts.length) return null;

  return (
    <section className="shopSection templateEditorial">
      <div className="templateSectionIntro">
        <span className="eyebrow">From our blog</span>
        <h2>{title}</h2>
        {subtitle && <p>{subtitle}</p>}
      </div>
      <div className="templateEditorialGrid">
        {posts.map((post, index) => (
          <article key={post._id || post.slug || index} role="link" tabIndex="0" onClick={() => onOpen?.(post)} onKeyDown={(event) => { if (event.key === "Enter") onOpen?.(post); }}>
            <img loading="lazy" src={post.imageVariants?.home || post.imageUrl || `/images/e-commerce/home/article${(index % 3) + 1}.jpg`} alt={post.title} />
            <span>{post.category?.name || post.authorName || "Store notes"}</span>
            <h3>{post.title}</h3>
            {post.excerpt && <p>{post.excerpt}</p>}
          </article>
        ))}
      </div>
    </section>
  );
}

function BlogDetailPage({ post, loading, onBack }) {
  if (loading && !post?.content) return <ComponentLoader label="Loading blog post" />;
  if (!post) return <section className="shopSection blogDetailPage"><button className="shopLinkButton" type="button" onClick={onBack}>Back to home</button><h1>Blog post not found</h1></section>;
  return <article className="shopSection blogDetailPage"><button className="shopLinkButton" type="button" onClick={onBack}>Back to home</button><header><div><span className="eyebrow">{post.category?.name || "From our blog"}</span><h1>{post.title}</h1><p>{post.authorName || "Store Team"}{post.publishedAt ? ` · ${new Date(post.publishedAt).toLocaleDateString("en-IN")}` : ""}</p></div>{(post.imageVariants?.detail || post.imageUrl) && <img src={post.imageVariants?.detail || post.imageUrl} alt={post.title} />}</header><div className="blogDetailContent" dangerouslySetInnerHTML={{ __html: post.content || `<p>${post.excerpt || ""}</p>` }} /></article>;
}

function TemplateInstagram() {
  return (
    <section className="shopSection templateInstagram" aria-label="Follow on Instagram">
      <div className="templateSectionIntro">
        <span className="eyebrow">Follow on Instagram</span>
        <h2>@commerceops.store</h2>
      </div>
      <div className="instagramGrid">
        {[1, 2, 3, 4, 5, 6].map((item) => (
          <a key={item} href="#support" aria-label={`Instagram post ${item}`}>
            <img loading="lazy" src={`/images/e-commerce/home/insta${item}.jpg`} alt="" />
          </a>
        ))}
      </div>
    </section>
  );
}

function FeaturedProductsCarousel({ products, onBuy, onView, onAdd, onViewAll, onSave, savedItems = [] }) {
  const trackRef = useRef(null);
  const scroll = (direction) => {
    const track = trackRef.current;
    if (!track) return;
    const card = track.querySelector(".productCard");
    track.scrollBy({ left: direction * ((card?.getBoundingClientRect().width || 280) + 18), behavior: "smooth" });
  };
  useEffect(() => {
    if (products.length < 2) return undefined;
    const timer = window.setInterval(() => {
      const track = trackRef.current;
      if (!track) return;
      const atEnd = track.scrollLeft + track.clientWidth >= track.scrollWidth - 4;
      if (atEnd) track.scrollTo({ left: 0, behavior: "smooth" });
      else scroll(1);
    }, 4000);
    return () => window.clearInterval(timer);
  }, [products.length]);
  if (!products.length) return null;
  return <section className="shopSection featuredCarouselSection" id="featured"><div className="shopSectionHeader templateSectionHeader"><div><span className="eyebrow">Handpicked for you</span><h2>Featured Products</h2><p>Explore products selected by our store team.</p></div><button className="shopLinkButton" type="button" onClick={onViewAll}>View all</button></div><div className="featuredCarouselViewport"><button className="carouselArrow carouselArrowLeft" type="button" aria-label="Previous featured products" onClick={() => scroll(-1)}>‹</button><div className="featuredCarouselTrack" ref={trackRef}>{products.map((product) => <ProductCard product={product} key={product._id} featured onView={onView} onBuy={onBuy} onAdd={onAdd} onSave={onSave} saved={savedItems.some(item => item._id === product._id)} />)}</div><button className="carouselArrow carouselArrowRight" type="button" aria-label="Next featured products" onClick={() => scroll(1)}>›</button></div></section>;
}

function SellerReelsGallery({ products, seller, loading, error, onRetry, onOpen, onBack }) {
  if (loading) return <section className="shopSection emptyRoute"><h2>Loading seller reels…</h2></section>;
  if (error) return <section className="shopSection emptyRoute"><h2>Could not load seller reels</h2><p>{error}</p><button className="heroPrimary" type="button" onClick={onRetry}>Try again</button></section>;

  return <section className="sellerReelsPage">
    <header>
      <button className="shopLinkButton" type="button" onClick={onBack}>Back to all reels</button>
      <div><span className="sellerReelsAvatar"><Store size={25} /></span><div><h1>{seller?.companyName || seller?.name || "Seller"} Reels</h1><p>{products.length} product reel{products.length === 1 ? "" : "s"}</p></div></div>
    </header>
    {products.length > 0
      ? <div className="sellerReelsGrid">{products.map((product) => <button key={product._id} type="button" onClick={() => onOpen(product)} aria-label={`Watch ${product.name}`}>{reelProductImage(product) ? <img src={reelProductImage(product)} alt="" /> : <video src={`${productReelUrl(product)}#t=0.1`} muted playsInline preload="metadata" aria-label={`${product.name} video preview`} />}<span><Video size={18} /><strong>{product.name}</strong></span></button>)}</div>
      : <div className="sellerReelsEmpty"><Video size={38} /><h2>No reels from this seller yet</h2><p>New seller reels will appear here.</p></div>}
  </section>;
}

function ReelsViewer({ products, initialIndex = 0, initialProductId = "", sellerScoped = false, loading, error, onRetry, customer, onRequireLogin, onPositionChange, onProduct, onCategory, onSeller, onBuy, onBack }) {
  const rootCategoryFor = useContext(StorefrontCategoryContext);
  const resolvedInitialIndex = () => {
    const productIndex = initialProductId ? products.findIndex((product) => String(product._id) === String(initialProductId)) : -1;
    return productIndex >= 0 ? productIndex : Math.max(0, initialIndex || 0);
  };
  const [activeIndex, setActiveIndex] = useState(resolvedInitialIndex);
  const [reelSearch, setReelSearch] = useState("");
  const [searchOpen, setSearchOpen] = useState(false);
  const [videoError, setVideoError] = useState("");
  const [videoReady, setVideoReady] = useState(false);
  const [muted, setMuted] = useState(reelMutedPreference);
  const videoRef = useRef(null);
  const viewRecordedAtRef = useRef(new Map());
  const viewPendingRef = useRef(new Set());
  const activeReelIdRef = useRef(null);
  const [touchStart, setTouchStart] = useState(null);
  const [engagement, setEngagement] = useState({ viewCount: 0, likeCount: 0, liked: false, comments: [] });
  const [shareMessage, setShareMessage] = useState("");
  const [downloading, setDownloading] = useState(false);
  const searchedProducts = useMemo(() => { const term = reelSearch.trim().toLowerCase(); if (!term) return products; return products.filter((item) => [item.name, item.sku, item.category?.name, item.category?.parent?.name, item.seller?.sellerNumber, item.seller?.companyName, item.seller?.name].filter(Boolean).join(" ").toLowerCase().includes(term)); }, [products, reelSearch]);
  useEffect(() => { setActiveIndex(reelSearch ? 0 : Math.min(resolvedInitialIndex(), Math.max(0, products.length - 1))); }, [products.map((product) => product._id).join("|"), reelSearch, initialIndex, initialProductId]);
  const activeProduct = searchedProducts[Math.min(activeIndex, Math.max(searchedProducts.length - 1, 0))];
  useEffect(() => {
    if (activeProduct?._id) onPositionChange?.(activeProduct, activeIndex);
  }, [activeProduct?._id, activeIndex]);
  const visibleReelId = !loading && !error ? activeProduct?._id : undefined;
  useEffect(() => {
    if (visibleReelId) api.recordProductEngagement("impressions", [visibleReelId]).catch(() => {});
  }, [visibleReelId]);
  // Warm one upcoming reel as soon as the active video can play.
  const nextReelUrl = searchedProducts[activeIndex + 1] ? productReelUrl(searchedProducts[activeIndex + 1]) : "";
  useEffect(() => {
    const current = videoRef.current;
    const connection = navigator.connection;
    if (!current || !nextReelUrl || loading || error || connection?.saveData || /(^|-)2g$/.test(connection?.effectiveType || "")) return;
    let nextVideo;
    const warmNext = () => {
      if (nextVideo || current.paused || document.visibilityState !== "visible") return;
      const position = current.currentTime;
      const buffered = Array.from({ length: current.buffered.length }, (_, i) => i)
        .some(i => current.buffered.start(i) <= position && current.buffered.end(i) - position >= 1.5);
      if (current.readyState < HTMLMediaElement.HAVE_FUTURE_DATA && !buffered) return;
      nextVideo = document.createElement("video");
      nextVideo.muted = true;
      nextVideo.playsInline = true;
      nextVideo.preload = "auto";
      nextVideo.src = nextReelUrl;
      nextVideo.load();
    };
    current.addEventListener("progress", warmNext);
    current.addEventListener("timeupdate", warmNext);
    current.addEventListener("loadedmetadata", warmNext);
    current.addEventListener("canplay", warmNext);
    current.addEventListener("playing", warmNext);
    warmNext();
    return () => {
      current.removeEventListener("progress", warmNext);
      current.removeEventListener("timeupdate", warmNext);
      current.removeEventListener("loadedmetadata", warmNext);
      current.removeEventListener("canplay", warmNext);
      current.removeEventListener("playing", warmNext);
      if (nextVideo) { nextVideo.removeAttribute("src"); nextVideo.load(); }
    };
  }, [activeProduct?._id, nextReelUrl, loading, error]);
  activeReelIdRef.current = activeProduct?._id;
  useEffect(() => {
    let cancelled = false;
    setVideoError(""); setVideoReady(false);
    setEngagement({ viewCount: 0, likeCount: 0, liked: false, comments: [] });
    if (activeProduct?._id) api.reelEngagement(activeProduct._id).then(data => {
      if (!cancelled) setEngagement(current => ({ ...data, viewCount: Math.max(current.viewCount || 0, data.viewCount || 0) }));
    }).catch(() => {});
    return () => { cancelled = true; };
  }, [activeProduct?._id, customer?._id]);
  if (loading) return <section className="shopSection emptyRoute"><h2>Loading reels…</h2><p>Fetching the latest product videos.</p></section>;
  if (error) return <section className="shopSection emptyRoute"><h2>Could not load reels</h2><p>{error}</p><button className="heroPrimary" type="button" onClick={onRetry}>Try again</button></section>;
  if (!products.length) return <section className="shopSection emptyRoute"><h2>No product reels yet</h2><p>Reels uploaded by the store will appear here.</p><button className="heroPrimary" type="button" onClick={onBack}>Browse products</button></section>;
  if (!searchedProducts.length) return <section className="reelsPage"><div className="reelSearchBar open"><Search size={18} /><input autoFocus value={reelSearch} onChange={(event) => setReelSearch(event.target.value)} placeholder="Search category, seller or product" /><button type="button" onClick={() => setReelSearch("")}>Clear</button></div><div className="shopSection emptyRoute"><h2>No matching reels</h2><p>Try another category, Seller ID, product name, or SKU.</p></div></section>;
  const product = activeProduct;
  const category = rootCategoryFor(product?.category);
  const downloadReel = async () => {
    setDownloading(true);
    try {
      const response = await fetch(productReelUrl(product));
      if (!response.ok) throw new Error("Unable to download this reel. Please retry.");
      const blob = await response.blob();
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      const extension = blob.type.includes("webm") ? "webm" : blob.type.includes("quicktime") ? "mov" : "mp4";
      link.download = `${String(product.name || "reel").replace(/[^a-zA-Z0-9_-]+/g, "-")}.${extension}`;
      document.body.appendChild(link); link.click(); link.remove();
      setTimeout(() => URL.revokeObjectURL(url), 60000);
    } catch (error) { showToast(error.message || "Unable to download this reel.", "error"); }
    finally { setDownloading(false); }
  };
  const requireCustomer = (action) => { if (!customer) { onRequireLogin(); return; } action(); };
  const recordView = () => {
    const id = product._id;
    const lastRecorded = viewRecordedAtRef.current.get(id) || 0;
    if (Date.now() - lastRecorded < 60_000 || viewPendingRef.current.has(id)) return;
    viewPendingRef.current.add(id);
    api.recordReelView(id, reelVisitorId()).then(data => {
      viewRecordedAtRef.current.set(id, Date.now());
      api.recordProductEngagement("impressions", [id]).catch(() => {});
      if (activeReelIdRef.current === id) setEngagement(current => ({ ...data, viewCount: Math.max(current.viewCount || 0, data.viewCount || 0) }));
    }).catch(() => {
      // Retry during playback after a temporary network failure.
      viewRecordedAtRef.current.set(id, Date.now() - 55_000);
    }).finally(() => viewPendingRef.current.delete(id));
  };
  const toggleSound = () => {
    const nextMuted = !muted;
    setMuted(nextMuted);
    try { localStorage.setItem("storefront_reels_muted", String(nextMuted)); } catch (_error) { /* The preference remains active for this visit. */ }
    if (!videoRef.current) return;
    videoRef.current.muted = nextMuted;
    videoRef.current.volume = 1;
    if (!nextMuted) videoRef.current.play().catch(() => {});
  };
  const openFullscreen = () => {
    const target = videoRef.current || videoRef.current?.parentElement;
    const request = target?.requestFullscreen || target?.webkitRequestFullscreen;
    if (request) request.call(target);
  };
  const share = async () => { const url = `${window.location.origin}${window.location.pathname}#/reels?product=${encodeURIComponent(product._id)}`; try { if (navigator.share) await navigator.share({ title: product.name, text: product.shortDescription, url }); else { await navigator.clipboard.writeText(url); setShareMessage("Link copied"); window.setTimeout(() => setShareMessage(""), 2000); } } catch (_error) { /* Sharing was cancelled. */ } };
  return <section className="reelsPage reelsPlayback">
    <div className="reelViewport" onTouchStart={(event) => setTouchStart(event.touches[0].clientY)} onTouchEnd={(event) => { if (touchStart == null) return; const distance = touchStart - event.changedTouches[0].clientY; if (Math.abs(distance) > 45) setActiveIndex((index) => distance > 0 ? Math.min(searchedProducts.length - 1, index + 1) : Math.max(0, index - 1)); setTouchStart(null); }}>
      <button className="reelExit" type="button" aria-label="Close reels" onClick={onBack}><X size={22} /></button>
      <button className="reelSearchPop" type="button" aria-label="Search reels" onClick={() => setSearchOpen((open) => !open)}><Search size={21} /></button>
      {searchOpen && <div className="reelSearchBar open"><Search size={18} /><input autoFocus value={reelSearch} onChange={(event) => setReelSearch(event.target.value)} placeholder="Search category, seller or product" aria-label="Search reels" />{reelSearch && <button type="button" onClick={() => setReelSearch("")}>Clear</button>}<button type="button" onClick={() => setSearchOpen(false)} aria-label="Close search">×</button></div>}
      {productReelUrl(product) && !videoError
        ? <><video ref={videoRef} className={videoReady ? "reelVideoReady" : "reelVideoLoading"} key={product._id} src={productReelUrl(product)} autoPlay muted={muted} loop playsInline controls preload="auto" onCanPlay={() => setVideoReady(true)} onPlaying={() => { setVideoReady(true); recordView(); }} onTimeUpdate={() => { if (!videoRef.current?.paused && document.visibilityState === "visible") recordView(); }} onWaiting={() => setVideoReady(false)} onError={() => setVideoError("The Reel video file could not be loaded from the server.")} />{!videoReady && <div className="reelVideoLoader" role="status"><span className="storefrontLoadingSpinner" aria-hidden="true" /><strong>Loading Reel…</strong></div>}</>
        : <div className="reelMediaUnavailable" role="status"><Video size={48} /><strong>{videoError || "Reel video is missing"}</strong><span>{videoError ? "Check that the uploaded file still exists in the backend uploads folder." : "Edit this product in Admin and upload its Reel video again."}</span></div>}
      <button className="reelBack" type="button" aria-label="Previous reel" disabled={activeIndex === 0} onClick={() => setActiveIndex((index) => Math.max(0, index - 1))}>← Previous reel</button>
      <div className="reelProductCard"><div className="reelProductIdentity"><button className="reelProductLink" type="button" onClick={() => onProduct(product, activeIndex)}>
        {reelProductImage(product) ? <img src={reelProductImage(product)} alt={product.name} /> : <span className="reelProductImageMissing"><ShoppingBag size={22} /></span>}
        <span><strong>{product.name}</strong><small>{money(product.offerPrice || product.price)}</small></span>
      </button><button className="reelCategoryLink" type="button" onClick={() => onCategory(category)}>{category?.name || "Products"}</button>{product.seller && <button className="reelSellerLink" type="button" onClick={() => onSeller(product.seller)}>Sold by {product.seller.companyName || product.seller.name || "Seller store"}{product.seller.sellerNumber ? ` · Seller ID: ${product.seller.sellerNumber}` : ""}</button>}</div><div className="reelProductActions"><button className="reelBuyNow" type="button" onClick={() => onBuy(product, activeIndex)}><ShoppingBag size={16} /> Buy Now</button></div></div>
      <aside className="reelActions" aria-label="Reel actions">
        <button type="button" disabled={downloading} onClick={downloadReel} aria-label="Download reel"><Download size={23} /><span>{downloading ? "Saving…" : "Download"}</span></button>
        <button type="button" title={`${engagement.viewCount || 0} views`} aria-label={`${engagement.viewCount || 0} views`}><Eye size={23} /><span>{engagement.viewCount || 0}</span></button>
        {productReelUrl(product) && !videoError && <button type="button" onClick={toggleSound} title={muted ? "Turn sound on" : "Turn sound off"} aria-label={muted ? "Turn sound on" : "Turn sound off"}>{muted ? <VolumeX size={23} /> : <Volume2 size={23} />}</button>}
        {productReelUrl(product) && !videoError && <button className="reelNativeFullscreen" type="button" onClick={openFullscreen} title="Full screen" aria-label="Full screen"><Maximize2 size={23} /></button>}
        <button className={engagement.liked ? "active" : ""} type="button" onClick={() => requireCustomer(async () => setEngagement(await api.toggleReelLike(product._id)))}><Heart size={23} fill={engagement.liked ? "currentColor" : "none"} /><span>{engagement.likeCount || "Like"}</span></button>
        <button type="button" onClick={share}><Share2 size={23} /><span>{shareMessage || "Share"}</span></button>
        {product.seller?.mobile && <a href={`tel:${String(product.seller.mobile).replace(/[^\d+]/g, "")}`} title="Call seller" aria-label="Call seller"><Phone size={23} /><span>Call</span></a>}
      </aside>
      <div className="reelTopRight">
        <div className="reelCounter">{activeIndex + 1} / {searchedProducts.length}</div>
        <button className="reelSellerShortcut" type="button" onClick={() => onSeller(product.seller)} aria-label="View seller page" title="View seller page"><Store size={22} aria-hidden="true" /></button>
      </div>
      {sellerScoped && activeIndex === searchedProducts.length - 1 && <div className="reelEndMessage" role="status"><strong>You&apos;re all caught up</strong><span>You&apos;ve seen all reels from this seller.</span></div>}
      <div className="reelControls"><button type="button" aria-label="Previous reel" disabled={activeIndex === 0} onClick={() => setActiveIndex((index) => Math.max(0, index - 1))}>↑</button><button type="button" aria-label="Next reel" disabled={activeIndex === searchedProducts.length - 1} onClick={() => setActiveIndex((index) => Math.min(searchedProducts.length - 1, index + 1))}>↓</button></div>
    </div>
  </section>;
}

function ProductRecommendationRail({ title, eyebrow = "Discover their store", products, onView, onAdd, onBuy, onSave, savedItems, gridColumns = 4, overlayRating = false, autoScroll = false }) {
  const track = useRef(null);
  const [paused, setPaused] = useState(false);
  const scroll = direction => track.current?.scrollBy({ left: direction * track.current.clientWidth, behavior: "smooth" });
  useEffect(() => {
    const element = track.current;
    if (!autoScroll || paused || !element || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return undefined;
    const timer = window.setInterval(() => {
      if (element.scrollWidth <= element.clientWidth) return;
      const end = element.scrollWidth - element.clientWidth;
      if (element.scrollLeft >= end - 10) element.scrollTo({ left: 0, behavior: "smooth" });
      else element.scrollBy({ left: element.clientWidth, behavior: "smooth" });
    }, 5000);
    return () => window.clearInterval(timer);
  }, [autoScroll, paused, products.length]);
  return <section className="flatAlsoLike sellerRecommendationSection">
    <div className="relatedHeading"><span className="eyebrow">{eyebrow}</span><h2>{title}</h2></div>
    <div className="featuredCarouselViewport" onMouseEnter={() => setPaused(true)} onMouseLeave={() => setPaused(false)} onFocusCapture={() => setPaused(true)} onBlurCapture={(event) => { if (!event.currentTarget.contains(event.relatedTarget)) setPaused(false); }}>
      <button className="carouselArrow carouselArrowLeft" type="button" aria-label={`Previous ${title.toLowerCase()}`} onClick={() => scroll(-1)}>‹</button>
      <div className="featuredCarouselTrack" style={{ "--carousel-columns": gridColumns }} ref={track} tabIndex={0} aria-label={title}>
        {products.map(item => <ProductCard key={item._id} product={item} featured onView={onView} onAdd={onAdd} onBuy={onBuy} onSave={onSave} saved={savedItems.some(savedItem => savedItem._id === item._id)} overlayRating={overlayRating} />)}
      </div>
      <button className="carouselArrow carouselArrowRight" type="button" aria-label={`Next ${title.toLowerCase()}`} onClick={() => scroll(1)}>›</button>
    </div>
  </section>;
}

function ProductCard({ product, featured = false, onView, onAdd, onBuy, onSave, saved = false, overlayRating = false }) {
  const impressionRef = useProductImpression(product._id);
  const category = useContext(StorefrontCategoryContext)(product.category);
  const hasVariants = (product.variationOptions || []).length > 0;
  const cartVariant = (product.variants || []).find(item => Number(item.stock) > 0 || item.backOrderAllowed) || {};
  const outOfStock = hasVariants ? !cartVariant.sku : product.isStockManageable && Number(product.stock) <= 0 && !product.backOrderAllowed;
  const onSale = Number(product.offerPrice || product.price) < Number(product.price);
  const discount = onSale ? Math.round((1 - Number(product.offerPrice) / Number(product.price)) * 100) : 0;
  const lowStock = product.isStockManageable && product.stock > 0 && product.stock <= 10;

  return (
    <article className={featured ? "productCard featured" : "productCard"}>
      <div className="productImageWrap" ref={impressionRef}><button className="productImage" type="button" onClick={() => onView(product)} aria-label={`View ${product.name}`}>
        <img loading="lazy" src={productImage(product, "storefront")} onError={(event) => useProductImageFallback(event, product)} alt={product.name} />
        {product.displayType === "Reel" && <span className="imageBadge">Reel</span>}
        {discount > 0 && product.displayType !== "Reel" && <span className="imageBadge">{discount}% OFF</span>}
        {(overlayRating || lowStock) && <span className="stockBadge">{overlayRating ? outOfStock ? "Out of stock" : hasVariants ? `${cartVariant.stock} in stock` : product.isStockManageable ? `${product.stock} in stock` : "In stock" : `Only ${product.stock} left`}</span>}
      </button>
      {overlayRating && <span className="productImageRating" aria-label={product.reviewCount > 0 ? `Rated ${product.averageRating || 0} out of 5` : "No reviews yet"}><Star size={13} fill={product.reviewCount > 0 ? "currentColor" : "none"} />{product.reviewCount > 0 ? Number(product.averageRating || 0).toFixed(1) : "New"}</span>}
      {onSave && <button className={`wishlistButton${saved ? " saved" : ""}`} type="button" aria-label={`${saved ? "Remove" : "Save"} ${product.name} ${saved ? "from" : "to"} wishlist`} aria-pressed={saved} onClick={() => onSave(product)}><Heart size={19} fill={saved ? "currentColor" : "none"} /></button>}
      </div>
      <div className="productInfo">
        <div className="productCardMeta">
          <span className="productCardCategory">{getProductBrand(product)} / {category?.name || "Product"}</span>
          {product.seller ? <a className="sellerLink" href={`/sellers/${encodeURIComponent(product.seller._id || product.seller)}`}>Sold by {product.seller.companyName || "Seller"}</a> : <span className="sellerLink adminSellerLabel">Sold by HRSBasket</span>}
        </div>
        <button className="productTitleButton" type="button" onClick={() => onView(product)}><h3>{product.name}</h3></button>
        {!overlayRating && <div className={product.reviewCount > 0 ? "ratingRow" : "ratingRow noReviews"} aria-label={product.reviewCount > 0 ? `Rated ${product.averageRating || 0} out of 5` : "No reviews yet"}>
          <Star size={15} fill={product.reviewCount > 0 ? "currentColor" : "none"} />
          {product.reviewCount > 0 ? <><strong>{product.averageRating}</strong><small>{product.reviewCount} reviews</small></> : <small>No reviews yet</small>}
        </div>}
        <div className="priceRow">
          <strong>{money(product.offerPrice || product.price)}</strong>
          {onSale && <span>{money(product.price)}</span>}
        </div>
        <div className="cardActions">
          <button className="cartButton wide" type="button" disabled={outOfStock} onClick={() => onAdd(product, cartVariant)}>
            <ShoppingBag size={17} /> Add to Cart
          </button>
          <button className="buyNowCardButton" type="button" disabled={outOfStock} onClick={() => onBuy(product)}>Buy Now</button>
        </div>
      </div>
    </article>
  );
}

function SellerStoreRating({ sellerId }) {
  const [summary, setSummary] = useState({ averageRating: 0, reviewCount: 0, items: [] });
  const [store, setStore] = useState(null);
  useEffect(() => { if (sellerId) api.sellerReviews(sellerId).then(setSummary).catch(() => {}); }, [sellerId]);
  useEffect(() => { if (sellerId) api.sellerStore(sellerId).then(setStore).catch(() => {}); }, [sellerId]);
  return <><nav className="sellerStoreContentTabs" aria-label="Seller content"><a href={`/reels?seller=${encodeURIComponent(store?._id || sellerId)}`}><Video size={18} /> Reels <strong>{store?.reelCount || 0}</strong></a><a href={`/sellers/${encodeURIComponent(store?._id || sellerId)}`}><ShoppingBag size={18} /> Products <strong>{store?.productCount || 0}</strong></a>{store?.mobile && <a href={`tel:${String(store.mobile).replace(/[^\d+]/g, "")}`}><Phone size={18} /> Call Seller</a>}</nav>{!summary.reviewCount ? <p className="sellerStoreNoRatings">No store ratings yet.</p> : <section className="sellerStoreRatings"><div className="ratingRow">{[1,2,3,4,5].map((value) => <Star key={value} size={17} fill={value <= Math.round(summary.averageRating) ? "currentColor" : "none"} />)}<strong>{summary.averageRating}</strong><span>{summary.reviewCount} store review{summary.reviewCount === 1 ? "" : "s"}</span></div>{summary.items.slice(0, 3).map((review) => <article key={review._id}>{review.profileImage ? <img className="sellerReviewAvatar" src={review.profileImage} alt="" /> : <span className="sellerReviewAvatar fallback">{review.name?.charAt(0)?.toUpperCase()}</span>}<div><strong>{review.name}</strong><span>{review.rating}/5 · {review.productName}</span><p>{review.comment}</p></div></article>)}</section>}</>;
}

function FormattedProductDescription({ text }) {
  const lines = String(text || "").replace(/\r\n/g, "\n").split("\n");
  return <div className="formattedProductDescription">{lines.map((source, index) => { const line = source.trim(); if (!line) return <div className="descriptionSpacer" key={index} aria-hidden="true" />; if (/^[-*•]\s+/.test(line)) return <div className="descriptionBullet" key={index}><CheckCircle2 size={16} /><span>{line.replace(/^[-*•]\s+/, "")}</span></div>; if (/^#{1,3}\s+/.test(line) || (line.endsWith(":") && line.length < 80)) return <h3 key={index}>{line.replace(/^#{1,3}\s+/, "")}</h3>; return <p key={index}>{line}</p>; })}</div>;
}

function ReadMoreProductDescription({ text }) {
  const [expanded, setExpanded] = useState(false);
  const description = String(text || "").trim();
  const shouldCollapse = description.length > 520;
  const visibleText = !expanded && shouldCollapse ? `${description.slice(0, 520).trimEnd()}…` : description;
  return <div className="readMoreDescription"><FormattedProductDescription text={visibleText} />{shouldCollapse && <button className="shopLinkButton" type="button" onClick={() => setExpanded((value) => !value)}>{expanded ? "Read less" : "Read more"}</button>}</div>;
}

function ProductSidebarReviewBox({ product }) {
  const [reviews, setReviews] = useState([]);
  const [sellerStore, setSellerStore] = useState(null);

  const sellerId = product.seller?._id || product.seller;

  useEffect(() => {
    let active = true;
    if (product._id) {
      api.productReviews(product._id).then((items) => {
        if (active) setReviews(items || []);
      }).catch(() => {
        if (active) setReviews([]);
      });
    }
    if (sellerId) {
      api.sellerStore(sellerId).then((store) => {
        if (active) setSellerStore(store || null);
      }).catch(() => {
        if (active) setSellerStore(null);
      });
    }
    return () => { active = false; };
  }, [product._id, sellerId]);

  const ratingAverage = reviews.length ? (reviews.reduce((total, review) => total + Number(review.rating || 0), 0) / reviews.length).toFixed(1) : "0.0";
  const sellerName = product.seller?.companyName || product.seller?.name || sellerStore?.companyName || sellerStore?.name || "Seller";
  const sellerBadge = (sellerName || "S").charAt(0).toUpperCase();
  const productCount = Number(sellerStore?.productCount ?? product.seller?.productCount ?? 0) || 0;
  const sellerStatus = product.seller?.approvalStatus === "approved" || sellerStore?.approvalStatus === "approved" ? "Verified Seller" : "Seller";

  return (
    <aside className="productDescriptionSidebar">
      <div className="sellerSidebarCard">
        <div className="sellerSidebarHeader">
          <span className="sellerSidebarBadge">{sellerBadge}</span>
          <div>
            <small>{sellerStatus}</small>
            <strong>{sellerName}</strong>
          </div>
        </div>
        <div className="sellerSidebarStats">
          <strong>{productCount}</strong>
          <span>Products</span>
        </div>
        {sellerId && (
          <button type="button" className="sellerSidebarButton" onClick={() => window.location.assign(`/sellers/${encodeURIComponent(sellerId)}`)}>
            View Store
          </button>
        )}
      </div>

      <div className="reviewSidebarBox">
        <div className="reviewSidebarHead">
          <h3>Customer Reviews</h3>
          <span>{reviews.length || 0} reviews</span>
        </div>
        <div className="reviewSidebarSummary">
          <div className="reviewSummaryStars" aria-label={`${ratingAverage} out of 5`}>
            {[1, 2, 3, 4, 5].map((value) => (
              <Star key={value} size={14} fill={value <= Math.round(Number(ratingAverage) || 0) ? "currentColor" : "none"} />
            ))}
          </div>
          <strong>{ratingAverage}</strong>
        </div>
        <div className="reviewSidebarList">
          {reviews.length ? reviews.slice(0, 4).map((review) => (
            <article key={review._id || `${review.name}-${review.createdAt}`} className="reviewSidebarItem">
              <header>
                <strong>{review.name || "Customer"}</strong>
                <span>{review.rating || 5}/5</span>
              </header>
              <p>{review.comment || "Great product and quick delivery."}</p>
            </article>
          )) : (
            <article className="reviewSidebarItem emptyReviewItem">
              <strong>No reviews yet</strong>
              <p>Be the first to review this product after your purchase.</p>
            </article>
          )}
        </div>
      </div>
    </aside>
  );
}

function ProductDetailPage({ product, products, gridColumns, recommendationSections = {}, productDetailSections, customer, onView, savedItems = [], onBack, onHome, onCategory, onAdd, onBuy, onSave, saved, contentSections = [], assurances = {}, onWatchReel }) {
  const category = useContext(StorefrontCategoryContext)(product.category);
  const [deliveryPincode, setDeliveryPincode] = useState("");
  const [deliveryResult, setDeliveryResult] = useState("");
  const [checkingDelivery, setCheckingDelivery] = useState(false);
  const deliveryRequest = useRef(0);
  useEffect(() => { deliveryRequest.current += 1; setDeliveryPincode(""); setDeliveryResult(""); setCheckingDelivery(false); }, [product._id]);
  const checkDelivery = async (event) => {
    event.preventDefault();
    const requestId = ++deliveryRequest.current;
    setCheckingDelivery(true); setDeliveryResult("");
    try {
      const result = await api.checkProductDelivery(product._id, deliveryPincode);
      if (requestId !== deliveryRequest.current) return;
      setDeliveryResult(result.estimatedDays ? `Estimated delivery in ${result.estimatedDays} days via ${result.courierName}.` : result.etd ? `Estimated delivery: ${result.etd} via ${result.courierName}.` : "Delivery available. The courier has not provided a delivery estimate yet.");
    } catch (error) { if (requestId === deliveryRequest.current) setDeliveryResult(error.message); }
    finally { if (requestId === deliveryRequest.current) setCheckingDelivery(false); }
  };
  const [quantity, setQuantity] = useState(1);
  const defaultOptions = () => {
    const availableVariant = (product.variants || []).find(item => Number(item.stock) > 0 || item.backOrderAllowed);
    return Object.fromEntries((product.variationOptions || []).map(option => [option.name, availableVariant?.attributes?.[option.name] ?? option.values?.[0] ?? ""]));
  };
  const [selectedOptions, setSelectedOptions] = useState(defaultOptions);
  const variationKey = JSON.stringify([product._id, product.variationOptions, (product.variants || []).map(item => [item.sku, item.attributes, item.stock, item.backOrderAllowed])]);
  useEffect(() => { setSelectedOptions(defaultOptions()); setQuantity(1); }, [variationKey]);
  const media = product.media?.filter((item) => item.type === "image") || [];
  const templateDetailImages = [
    productImage(product, "detail"),
    "/images/e-commerce/details/1-right.png",
    "/images/e-commerce/details/1-center.png",
    "/images/e-commerce/details/1-left.png"
  ];
  const gallery = media.length
    ? [{ url: productImage(product, "detail"), alt: product.name }, ...media.filter((item) => item.url !== productImage(product, "detail")).map((item) => ({ url: item.url, alt: item.alt || product.name }))]
    : templateDetailImages.map((url) => ({ url, alt: product.name }));
  const [activeImage, setActiveImage] = useState(gallery[0]?.url || productImage(product, "detail"));
  const galleryPointerStart = useRef(null);
  const galleryWheelTimestamp = useRef(0);
  const [showVideo, setShowVideo] = useState(false);
  const selectAdjacentImage = (direction) => {
    if (gallery.length < 2) return;
    const activeIndex = gallery.findIndex((item) => item.url === activeImage);
    const nextIndex = (Math.max(0, activeIndex) + direction + gallery.length) % gallery.length;
    setActiveImage(gallery[nextIndex].url);
    setShowVideo(false);
  };
  const handleGalleryWheel = (event) => {
    const horizontalDelta = event.deltaX || (event.shiftKey ? event.deltaY : 0);
    if (Math.abs(horizontalDelta) < 12) return;
    event.preventDefault();
    const now = Date.now();
    if (now - galleryWheelTimestamp.current < 300) return;
    galleryWheelTimestamp.current = now;
    selectAdjacentImage(horizontalDelta > 0 ? 1 : -1);
  };
  useEffect(() => {
    setActiveImage(gallery[0]?.url || productImage(product, "detail"));
    setShowVideo(false);
  }, [product._id]);
  const variant = (product.variants || []).find((item) => Object.entries(selectedOptions).every(([name, value]) => item.attributes?.[name] === value)) || {};
  const variantUnavailable = (product.variationOptions || []).length > 0 && (!variant.sku || (Number(variant.stock) <= 0 && !variant.backOrderAllowed));
  const unitPrice = Number(variant.price ?? product.offerPrice ?? product.price);
  const subtotal = unitPrice * quantity;
  const hasVariants = (product.variationOptions || []).length > 0;
  const stockManaged = hasVariants || product.isStockManageable;
  const availableStock = Number(hasVariants ? variant.stock || 0 : product.stock || 0);
  const backOrderAllowed = hasVariants ? variant.backOrderAllowed : product.backOrderAllowed;
  const outOfStock = variantUnavailable || (stockManaged && availableStock <= 0 && !backOrderAllowed);
  const stockLabel = outOfStock ? "Out of Stock" : stockManaged && availableStock <= 0 ? "Available on backorder" : stockManaged ? `In Stock (${availableStock} left)` : "In Stock";
  const originalPrice = Number(product.price);
  const savings = Math.max(0, originalPrice - unitPrice);
  const discountPercent = originalPrice > 0 ? Math.round(savings / originalPrice * 100) : 0;
  const categoryId = String(product.category?._id || product.category || "");
  const sellerId = String(product.seller?._id || product.seller || "");
  const otherProducts = products.filter((item) => item && String(item._id) !== String(product._id));
  const productCategoryId = (item) => String(item.category?._id || item.category || "");
  const productSellerId = (item) => String(item.seller?._id || item.seller || "");
  const byPopularity = (left, right) =>
    (Number(right.reviewCount) || 0) - (Number(left.reviewCount) || 0) ||
    (Number(right.averageRating) || 0) - (Number(left.averageRating) || 0);
  const sameCategoryProducts = otherProducts.filter((item) => productCategoryId(item) === categoryId).sort(byPopularity);
  const sameSellerProducts = sellerId ? otherProducts.filter((item) => productSellerId(item) === sellerId).sort(byPopularity) : [];
  const categoryParentId = String(product.category?.parent?._id || product.category?.parent || "");
  const similarCategoryProducts = categoryParentId
    ? otherProducts.filter((item) => productCategoryId(item) !== categoryId && String(item.category?.parent?._id || item.category?.parent || "") === categoryParentId).sort(byPopularity)
    : [];
  const recommendationTypes = [
    ["moreLikeThis", "same_category_seller", "More like this", "From this seller and category"],
    ["moreFromSeller", "same_seller", "More products from this seller", "Discover their store"],
    ["popularCategory", "same_category", "More products from this category from popular sellers", "Popular in this category"]
  ];
  const configuredProductSections = Array.isArray(productDetailSections)
    ? productDetailSections
    : recommendationTypes
      .filter(([legacyType]) => recommendationSections[legacyType] !== false)
      .map(([, type, title]) => ({ type, title, isActive: true, productLimit: 10 }));
  const productsForSection = (section) => {
    switch (section.type) {
      case "same_category_seller":
        return sellerId ? sameCategoryProducts.filter((item) => productSellerId(item) === sellerId) : [];
      case "same_seller":
        return sameSellerProducts;
      case "same_category":
        return sameCategoryProducts;
      case "similar_category":
        return similarCategoryProducts;
      default:
        return [];
    }
  };
  const productDetailRecommendations = configuredProductSections
    .filter((section) => section.isActive !== false)
    .sort((left, right) => (left.sortOrder || 0) - (right.sortOrder || 0))
    .map((section) => {
      const legacy = recommendationTypes.find(([, type]) => type === section.type);
      return {
        ...section,
        title: section.title || legacy?.[2] || section.type,
        eyebrow: section.subtitle || legacy?.[3] || "Discover more products",
        products: productsForSection(section).slice(0, Math.max(1, Math.min(24, Number(section.productLimit) || 10)))
      };
    })
    .filter((section) => section.products.length > 0);

  return (
    <section className="shopSection productDetailPage flatProductDetail">
      <div className="productDetailNav"><button className="shopLinkButton backButton" type="button" onClick={onBack}>Back to Products</button><nav className="breadcrumb productDetailBreadcrumb" aria-label="Breadcrumb"><button type="button" onClick={onHome}>Home</button><ChevronRight size={14} />{category && <><button type="button" onClick={() => onCategory(category)}>{category.name}</button><ChevronRight size={14} /></>}<span>{product.name}</span></nav></div>
      <div className="flatProductTop">
        <div className="flatGallery">
          <div
            className="flatMainImage zoomFrame"
            onWheel={handleGalleryWheel}
            onPointerDown={(event) => {
              if (event.button !== 0 || gallery.length < 2 || event.target.closest("button")) return;
              galleryPointerStart.current = { x: event.clientX, y: event.clientY };
              event.currentTarget.setPointerCapture(event.pointerId);
            }}
            onPointerUp={(event) => {
              const start = galleryPointerStart.current;
              galleryPointerStart.current = null;
              if (!start) return;
              const deltaX = event.clientX - start.x;
              const deltaY = event.clientY - start.y;
              if (Math.abs(deltaX) > 40 && Math.abs(deltaX) > Math.abs(deltaY)) {
                selectAdjacentImage(deltaX < 0 ? 1 : -1);
              }
            }}
            onPointerCancel={() => { galleryPointerStart.current = null; }}
          >
            {showVideo && product.videoUrl ? <video className="productMainVideo" src={product.videoUrl} poster={productImage(product)} controls autoPlay playsInline /> : <img draggable="false" src={activeImage} onError={(event) => useProductImageFallback(event, product)} alt={product.name} />}
            {!showVideo && gallery.length > 1 && (
              <>
                <button
                  className="flatGalleryArrow flatGalleryArrowPrevious"
                  type="button"
                  aria-label="Previous product image"
                  onClick={() => selectAdjacentImage(-1)}
                >
                  <ChevronLeft size={24} />
                </button>
                <button
                  className="flatGalleryArrow flatGalleryArrowNext"
                  type="button"
                  aria-label="Next product image"
                  onClick={() => selectAdjacentImage(1)}
                >
                  <ChevronRight size={24} />
                </button>
              </>
            )}
          </div>
          <div className="flatThumbRail">
            {gallery.map((item) => (
              <button className={!showVideo && activeImage === item.url ? "active" : ""} key={item.url} type="button" onClick={() => { setActiveImage(item.url); setShowVideo(false); }}>
                <img src={item.url} onError={(event) => useProductImageFallback(event, product)} alt={item.alt || product.name} />
              </button>
            ))}
            {product.displayType !== "Reel" && product.videoUrl && (
              <button type="button" className={showVideo ? "videoThumb active" : "videoThumb"} onClick={() => setShowVideo(true)}>
                Video
              </button>
            )}
          </div>
        </div>
        <div className="flatProductInfo">
          <span className="brandLine">{category?.name || "Product"}</span>
          <h1>{product.name}</h1>
          {product.reviewCount > 0 && <div className="ratingRow">
            {[1, 2, 3, 4, 5].map((item) => (
              <Star key={item} size={17} fill={item <= Math.round(product.averageRating || 0) ? "currentColor" : "none"} />
            ))}
            <a href="#product-reviews">{product.reviewCount || 0} reviews</a>
          </div>}
          <p>{product.shortDescription}</p>
          {(product.variationOptions || []).length > 0 && <div className="productVariationSelectors">{product.variationOptions.map((option) => <fieldset key={option.name}><legend>{option.name}: <span>{selectedOptions[option.name]}</span></legend><div className="variationValueList">{(option.values || []).map((value) => {
            const style = (option.valueStyles || []).find((item) => item.value === value) || {};
            const type = option.type || "text";
            return <button className={`variationValue variationValue--${type}${selectedOptions[option.name] === value ? " active" : ""}`} style={type === "color" ? { backgroundColor: style.color || "#8338ec" } : undefined} type="button" key={value} title={value} aria-label={`${option.name}: ${value}`} aria-pressed={selectedOptions[option.name] === value} onClick={() => setSelectedOptions({ ...selectedOptions, [option.name]: value })}>{type === "image" && style.image ? <img src={style.image} alt={value} /> : type === "color" ? null : value}</button>;
          })}</div></fieldset>)}{variant.sku && <small>{variant.stock} in stock</small>}</div>}

          <div className="productOfferSummary" aria-label="Price and availability">
            <div className="productOfferInventory">
              {(variant.sku || product.sku) && <span>SKU: {variant.sku || product.sku}</span>}
              <span className={`productOfferStock ${outOfStock ? "unavailable" : stockManaged && availableStock <= 0 ? "backorder" : ""}`}><span aria-hidden="true">●</span> {stockLabel}</span>
            </div>
            <div className="productOfferPrices">
              <strong className="productOfferCurrent">{money(unitPrice)}</strong>
              {savings > 0 && <><del aria-label="Original price">{money(originalPrice)}</del>{discountPercent > 0 && <span className="productOfferDiscount">{discountPercent}% OFF</span>}<span className="productOfferSavings">Save {money(savings)}</span></>}
            </div>
            <div className="productOfferSeller"><span>Sold by</span>
              {product.seller ? <a href={`/sellers/${encodeURIComponent(product.seller._id || product.seller)}`}>{product.seller.companyName || "Seller"}</a> : <strong>HRSBasket</strong>}
              {product.seller?.approvalStatus === "approved" && <span className="productOfferVerified"><CheckCircle2 size={14} aria-hidden="true" /> Verified</span>}
            </div>
          </div>
          <form className="productDeliveryCheck" onSubmit={checkDelivery}>
            <label htmlFor="product-delivery-pincode">Check delivery</label>
            <div><input id="product-delivery-pincode" inputMode="numeric" pattern="[1-9][0-9]{5}" maxLength={6} required placeholder="Enter pincode" value={deliveryPincode} onChange={event => { deliveryRequest.current += 1; setCheckingDelivery(false); setDeliveryResult(""); setDeliveryPincode(event.target.value.replace(/\D/g, "").slice(0, 6)); }} /><button type="submit" className="heroSecondary" disabled={checkingDelivery}>{checkingDelivery ? "Checking…" : "Check"}</button></div>
            {deliveryResult && <p className={`productDeliveryResult${deliveryResult.startsWith("Shipping unavailable:") ? " isUnavailable" : " isAvailable"}`} role="status">{deliveryResult}</p>}
            <small>Shiprocket estimates may vary with pickup and courier availability.</small>
          </form>
          <div className="flatPurchaseRow">
            <div>
              <h6>Quantity</h6>
              <div className="quantityStepper detailQuantity">
                <button type="button" onClick={() => setQuantity((value) => Math.max(1, value - 1))}><Minus size={14} /></button>
                <span>{quantity}</span>
                <button type="button" onClick={() => setQuantity((value) => value + 1)}><Plus size={14} /></button>
              </div>
            </div>
            <div>
              <h6>Price</h6>
              <strong>{money(subtotal)}</strong>
              {unitPrice < Number(product.price) && <small>{money(Number(product.price) * quantity)}</small>}
            </div>
          </div>
          <div className="flatActionRow">
            <button className="heroSecondary detailAdd" type="button" disabled={outOfStock} onClick={() => onAdd(product, variant, quantity)}>
              <ShoppingBag size={18} /> Add to Cart
            </button>
            <button className="heroPrimary detailAdd" type="button" disabled={outOfStock} onClick={() => onBuy(product, variant, quantity)}>
              Buy Now
            </button>
          </div>
          {product.resellerPricing?.enabled && <button className="heroSecondary detailAdd" type="button" onClick={() => { window.history.pushState(null, "", `/reseller/register?product=${encodeURIComponent(product._id)}`); window.dispatchEvent(new PopStateEvent("popstate")); }}><Share2 size={18} /> Resell This Product</button>}
          <button className={saved ? "shopLinkButton savedAction" : "shopLinkButton"} type="button" onClick={() => onSave(product)}>
            <Heart size={18} fill={saved ? "currentColor" : "none"} /> {saved ? "Saved for Later" : "Add to Wishlist"}
          </button>
          {onWatchReel && <button className="shopLinkButton savedAction" type="button" onClick={onWatchReel}><Video size={18} /> Watch product reel</button>}

        </div>
      </div>
      <section className="panel productDescriptionPanel">
        <header><span className="eyebrow">Everything you need to know</span><h2>About this product</h2><p>{product.shortDescription}</p></header>
        <div className="productDescriptionLayout">
          <ReadMoreProductDescription text={product.detailedDescription || product.shortDescription} />
          <ProductSidebarReviewBox product={product} />
        </div>
      </section>
      <section className="panel productSpecificationsPanel">
        <header><span className="eyebrow">Specifications</span><h2>Product details</h2></header>
        <dl className="productSpecificationList">
          {product.manufacturerBrand && <><dt>Manufacturer / Brand</dt><dd>{product.manufacturerBrand}</dd></>}
          {product.hsnCode && <><dt>HSN Code</dt><dd>{product.hsnCode}</dd></>}
          {product.volumetricWeight != null && <><dt>Volumetric weight</dt><dd>{product.volumetricWeight}</dd></>}
          {product.length != null && <><dt>Length</dt><dd>{product.length}</dd></>}
          {product.height != null && <><dt>Height</dt><dd>{product.height}</dd></>}
          {product.warranty && <><dt>Warranty</dt><dd>{product.warranty}</dd></>}
          {product.countryOfOrigin && <><dt>Country of origin</dt><dd>{product.countryOfOrigin}</dd></>}
          <dt>Return policy</dt><dd>{product.isReturnable === false || !product.returnDays ? "No return" : `Returnable within ${product.returnDays} days after delivery`}</dd>
        </dl>
      </section>
      <ContentSections sections={contentSections} />
      <FlatReviews product={product} customer={customer} />
      {productDetailRecommendations.map((section) => <ProductRecommendationRail key={section._id || `${section.type}-${section.sortOrder}`} title={section.title} eyebrow={section.eyebrow} products={section.products} onView={onView} onAdd={onAdd} onBuy={onBuy} onSave={onSave} savedItems={savedItems} gridColumns={gridColumns} overlayRating={section.type === "same_category_seller"} autoScroll={section.type === "same_category_seller"} />)}
    </section>
  );
}

function FlatReviews({ product, customer }) {
  const [reviews, setReviews] = useState([]);
  const [formOpen, setFormOpen] = useState(false);
  const [form, setForm] = useState({ rating: 5, sellerRating: 5, comment: "" });
  const [status, setStatus] = useState("");
  useEffect(() => { api.productReviews(product._id).then(setReviews).catch((error) => setStatus(error.message)); }, [product._id]);
  const submit = async (event) => { event.preventDefault(); setStatus(""); try { const result = await api.createProductReview(product._id, form); setStatus(result.message || "Your review is awaiting approval."); setFormOpen(false); setForm({ rating: 5, sellerRating: 5, comment: "" }); } catch (error) { setStatus(error.message); } };

  return (
    <section className="flatReviews" id="product-reviews">
      <div className="flatReviewHeader">
        <h2>Reviews:</h2>
      </div>
      {status && <p className="authStatus">{status}</p>}
      {!reviews.length && <p>Buy this product and write the first review.</p>}
      {reviews.map((review) => (
        <article key={review._id}>
          <div className="reviewAvatar">{review.profileImage ? <img src={review.profileImage} alt="" /> : review.name?.charAt(0)?.toUpperCase()}</div>
          <div>
            <header>
              <strong>{review.name}</strong>
              <span>{new Date(review.createdAt).toLocaleDateString()}</span>
            </header>
            <div className="ratingRow">
              {[1, 2, 3, 4, 5].map((item) => (
                <Star key={item} size={16} fill={item <= review.rating ? "currentColor" : "none"} />
              ))}
            </div>
            <p>{review.comment}</p>
          </div>
        </article>
      ))}
    </section>
  );
}

function CustomerAuthModal({ authMode, setAuthMode, customer, setCustomer, onSuccess, onLogout, onClose }) {
  const [form, setForm] = useState({ name: "", email: "", phone: "", password: "", confirmPassword: "", gender: "" });
  const [status, setStatus] = useState(customer ? `Signed in as ${customer.name}.` : "");
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  const updateForm = (field, value) => setForm((current) => ({ ...current, [field]: value }));

  const submitAuth = async (event) => {
    event.preventDefault();
    setStatus("");

    if (authMode === "signup" && form.password !== form.confirmPassword) {
      setStatus("Passwords do not match.");
      return;
    }

    setLoading(true);
    try {
      const payload =
        authMode === "signup"
          ? { name: form.name, email: form.email, phone: form.phone, password: form.password, confirmPassword: form.confirmPassword, gender: form.gender }
          : { email: form.email, password: form.password };
      const data = authMode === "signup" ? await api.customerRegister(payload) : await api.customerLogin(payload);
      if (authMode === "signup") {
        setStatus(data.message || "Account created. Verify your email before signing in.");
        setAuthMode("login");
        return;
      }
      customerAuthStore.token = data.token;
      customerAuthStore.customer = data.customer;
      setCustomer(data.customer);
      onSuccess(data.customer, authMode);
    } catch (error) {
      setStatus(error.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="modalOverlay" role="dialog" aria-modal="true" aria-label="Customer account">
      <section className="customerAuthModal">
        <button className="modalClose" type="button" onClick={onClose} aria-label="Close login popup">
          <X size={20} />
        </button>
        <div>
          <span className="eyebrow">Customer account</span>
          <h2>{authMode === "signup" ? "Create Account" : authMode === "forgot" ? "Reset Your Password" : "Login to Your Account"}</h2>
          <p>{authMode === "forgot" ? "Let’s get you back into your account." : "Use your customer account for faster checkout."}</p>
        </div>
        {customer && (
          <div className="customerSignedIn">
            <strong>{customer.name}</strong>
            <span>{customer.email}</span>
            <button className="shopLinkButton" type="button" onClick={onLogout}>Sign Out</button>
          </div>
        )}
        {authMode !== "forgot" && <div className="authSwitch">
          <button className={authMode === "login" ? "selected" : ""} type="button" onClick={() => setAuthMode("login")}>
            Login
          </button>
          <button className={authMode === "signup" ? "selected" : ""} type="button" onClick={() => setAuthMode("signup")}>
            Sign Up
          </button>
        </div>}
        {authMode === "forgot" ? <CustomerPasswordResetForm initialEmail={form.email} onBack={() => setAuthMode("login")} /> : <form className="customerAuthForm" onSubmit={submitAuth}>
          {authMode === "signup" && (
            <select value={form.gender} onChange={(event) => updateForm("gender", event.target.value)} required aria-label="Gender"><option value="">Select gender</option><option value="female">Female</option><option value="male">Male</option><option value="other">Other</option><option value="prefer_not_to_say">Prefer not to say</option></select>
          )}
          {authMode === "signup" && (
            <input
              value={form.name}
              onChange={(event) => updateForm("name", event.target.value)}
              placeholder="Full name"
              aria-label="Full name"
              required
            />
          )}
          {authMode === "signup" && (
            <input
              inputMode="numeric"
              autoComplete="tel"
              maxLength="10"
              value={form.phone}
              onChange={(event) => updateForm("phone", event.target.value.replace(/\D/g, "").slice(0, 10))}
              placeholder="10-digit mobile number"
              aria-label="Mobile number"
              required
            />
          )}
          <input
            type="email"
            value={form.email}
            onChange={(event) => updateForm("email", event.target.value)}
            placeholder="Email address"
            aria-label="Customer email"
            required
          />
          <span className="passwordInputWithToggle customerPasswordInput">
            <input type={showPassword ? "text" : "password"} value={form.password} onChange={(event) => updateForm("password", event.target.value)} placeholder="Password" aria-label="Customer password" required />
            <button type="button" onClick={() => setShowPassword((visible) => !visible)} aria-label={showPassword ? "Hide password" : "Show password"}>{showPassword ? <EyeOff size={18} /> : <Eye size={18} />}</button>
          </span>
          {authMode === "signup" && (
            <span className="passwordInputWithToggle customerPasswordInput">
              <input type={showConfirmPassword ? "text" : "password"} value={form.confirmPassword} onChange={(event) => updateForm("confirmPassword", event.target.value)} placeholder="Confirm password" aria-label="Confirm password" minLength={8} required />
              <button type="button" onClick={() => setShowConfirmPassword((visible) => !visible)} aria-label={showConfirmPassword ? "Hide password" : "Show password"}>{showConfirmPassword ? <EyeOff size={18} /> : <Eye size={18} />}</button>
            </span>
          )}
          {status && <p className="authStatus" role="status">{status}</p>}
          <button className="heroPrimary" type="submit" disabled={loading}>
            {loading ? "Please wait..." : authMode === "signup" ? "Create Account" : "Login"}
          </button>
          {authMode === "login" && <button className="shopLinkButton" type="button" onClick={() => setAuthMode("forgot")}>Forgot password?</button>}
        </form>}
      </section>
    </div>
  );
}

function CustomerOrderItemRow({ order, item, index, onReturn, onReview, onViewDetails }) {
  const deliveredAt = new Date(item.deliveredAt || order.fulfillment?.deliveredAt || order.updatedAt);
  const returnDeadline = item.returnWindowClosesAt ? new Date(item.returnWindowClosesAt) : new Date(deliveredAt.getTime() + Number(item.returnDays || 0) * 86400000);
  const canReturn = item.returnApplicable && item.returnDays > 0 && ["Delivered", "Return Rejected"].includes(item.sellerStatus || order.status) && returnDeadline >= new Date() && !["Requested", "Approved", "Pickup Arranged", "Received", "Closed"].includes(item.returnRequest?.status);
  const canReview = ["Delivered", "Completed", "Return Rejected"].includes(item.sellerStatus || order.status) && returnDeadline <= new Date() && !["Requested", "Approved", "Pickup Arranged", "Received", "Closed"].includes(item.returnRequest?.status);
  const openDetails = (event) => { event.stopPropagation(); onViewDetails({ order, item }); };
  return <div><button className="customerOrderProduct" type="button" onClick={openDetails} aria-label={`View details for ${item.name}`}><img src={item.product ? productImage(item.product) : "/images/e-commerce/home/product4.png"} onError={(event) => useProductImageFallback(event, item.product || item)} alt={item.name} /></button><div><button className="customerOrderProductName" type="button" onClick={openDetails}><strong>{item.name}</strong></button><span>{item.sku} · Qty {item.quantity}</span><small className={`itemOrderStatus ${String(item.sellerStatus || order.status).toLowerCase().replaceAll(" ", "-")}`}>Item status: {item.sellerStatus || order.status}</small>{item.returnApplicable && item.returnDays > 0 && <small>Return window: until {returnDeadline.toLocaleDateString("en-IN")}</small>}{order.shipping?.awbCode && <small>Tracking ID: {order.shipping.awbCode}</small>}{item.returnRequest?.status && <small>Return: {item.returnRequest.status}{item.returnRequest.reviewNote ? ` · ${item.returnRequest.reviewNote}` : ""}</small>}{item.returnRequest?.reason && <p>Return reason: {item.returnRequest.reason}</p>}<ReturnEvidence evidence={item.returnRequest?.evidence} />{canReturn && <button className="shopLinkButton" type="button" onClick={() => onReturn({ order, item })}>Return item by {returnDeadline.toLocaleDateString("en-IN")}</button>}{canReview && <button className="shopLinkButton orderReviewButton" type="button" onClick={() => onReview({ order, item })}><Star size={15} /> Rate product &amp; store</button>}{!item.returnApplicable && <small>Not returnable</small>}</div><strong>{money(item.price * item.quantity)}</strong></div>;
}

function OrderedProductDetailsDialog({ target, onClose }) {
  const { order, item } = target;
  const product = item.product && typeof item.product === "object" ? item.product : {};
  const description = product.shortDescription || product.detailedDescription || product.description;
  const variants = item.variantAttributes instanceof Map ? Object.fromEntries(item.variantAttributes) : item.variantAttributes;
  return <div className="modalOverlay orderedProductOverlay" role="dialog" aria-modal="true" aria-labelledby="ordered-product-title" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}><section className="orderedProductDialog"><button className="modalClose" type="button" onClick={onClose} aria-label="Close product details"><X size={20} /></button><div className="orderedProductImage"><img src={productImage(product._id ? product : item, "detail")} onError={(event) => useProductImageFallback(event, product._id ? product : item)} alt={item.name} /></div><div className="orderedProductInfo"><span className="eyebrow">Ordered product</span><h2 id="ordered-product-title">{item.name}</h2>{product.manufacturerBrand && <p className="orderedProductBrand">{product.manufacturerBrand}</p>}{description && <p className="orderedProductDescription">{description}</p>}<dl><div><dt>Order number</dt><dd>{order.orderNumber}</dd></div><div><dt>Order date</dt><dd>{new Date(order.createdAt).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" })}</dd></div><div><dt>SKU</dt><dd>{item.sku}</dd></div><div><dt>Quantity</dt><dd>{item.quantity}</dd></div><div><dt>Price</dt><dd>{money(item.price)}</dd></div><div><dt>Item total</dt><dd>{money(item.price * item.quantity)}</dd></div><div><dt>Status</dt><dd>{item.sellerStatus || order.status}</dd></div><div><dt>Payment</dt><dd>{order.payment?.methodName || order.paymentStatus}</dd></div>{variants && Object.entries(variants).map(([name, value]) => <div key={name}><dt>{name}</dt><dd>{value}</dd></div>)}{product.warranty && <div><dt>Warranty</dt><dd>{product.warranty}</dd></div>}{product.countryOfOrigin && <div><dt>Country of origin</dt><dd>{product.countryOfOrigin}</dd></div>}<div><dt>Return policy</dt><dd>{item.returnApplicable && item.returnDays > 0 ? `${item.returnDays} days` : "Not returnable"}</dd></div></dl>{product._id && <a className="heroSecondary" href={`#/product/${encodeURIComponent(product._id)}`} onClick={onClose}>View product page</a>}</div></section></div>;
}

function OrderReviewDialog({ target, onClose }) {
  const [form, setForm] = useState({ rating: 5, sellerRating: 5, comment: "" });
  const [status, setStatus] = useState("");
  return <div className="modalOverlay" role="dialog" aria-modal="true"><form className="sellerStatusModal" onSubmit={async (event) => { event.preventDefault(); try { await api.createProductReview(target.item.product?._id || target.item.product, form); setStatus("Your product and store ratings were submitted successfully."); window.setTimeout(onClose, 900); } catch (error) { setStatus(error.message); } }}><div className="panelHeader"><div><span className="eyebrow">Verified purchase review</span><h2>{target.item.name}</h2></div><button className="inlineButton" type="button" onClick={onClose}>Close</button></div><label>Product rating<select value={form.rating} onChange={(event) => setForm({ ...form, rating: Number(event.target.value) })}>{[5,4,3,2,1].map((value) => <option key={value} value={value}>{value} stars</option>)}</select></label>{target.item.seller && <label>Seller store rating<select value={form.sellerRating} onChange={(event) => setForm({ ...form, sellerRating: Number(event.target.value) })}>{[5,4,3,2,1].map((value) => <option key={value} value={value}>{value} stars</option>)}</select></label>}<label>Review<textarea required maxLength="2000" value={form.comment} onChange={(event) => setForm({ ...form, comment: event.target.value })} placeholder="Share your experience with the product and seller" /></label>{status && <p className="accountNotice">{status}</p>}<button className="heroPrimary">Submit ratings</button></form></div>;
}

function OrderTrackingDialog({ order, onClose }) {
  const [tracking, setTracking] = useState(null);
  const [currentOrder, setCurrentOrder] = useState(order);
  const [reviewTarget, setReviewTarget] = useState(null);
  const [cancelTarget, setCancelTarget] = useState(null);
  const [notice, setNotice] = useState("");
  useEffect(() => {
    let active = true;
    let refreshing = false;
    setCurrentOrder(order);
    const refresh = async () => {
      if (refreshing || document.visibilityState === "hidden") return;
      refreshing = true;
      const [detail, history] = await Promise.allSettled([api.customerOrder(order._id), api.trackCustomerOrder(order._id)]);
      if (active) {
        if (detail.status === "fulfilled") setCurrentOrder(detail.value.order);
        if (history.status === "fulfilled") { setTracking(history.value); if (history.value.order) setCurrentOrder(history.value.order); }
        else setTracking({ error: history.reason.message });
      }
      refreshing = false;
    };
    refresh();
    const timer = window.setInterval(refresh, 30000);
    window.addEventListener("focus", refresh);
    document.addEventListener("visibilitychange", refresh);
    return () => { active = false; window.clearInterval(timer); window.removeEventListener("focus", refresh); document.removeEventListener("visibilitychange", refresh); };
  }, [order._id]);
  const activities = tracking?.activities || currentOrder.timeline || [];
  if (new URLSearchParams(window.location.hash.split("?")[1] || "").get("view") === "tracking") {
    return <div className="customerTrackingRoute"><OrderTrackingPage order={currentOrder} activities={activities} loading={!tracking} error={tracking?.error} onBack={() => { window.location.hash = "#/account"; onClose(); }} /></div>;
  }
  return <div className="customerTrackingRoute"><CustomerOrderDetails order={currentOrder} activities={activities} loading={!tracking} error={tracking?.error} notice={notice} onCancel={setCancelTarget} onReview={setReviewTarget} onBack={() => { window.location.hash = "#/account"; onClose(); }} />{cancelTarget && <CancelOrderDialog order={cancelTarget} onClose={() => setCancelTarget(null)} onComplete={({ order: updated, message }) => { setCurrentOrder(updated); setTracking(current => ({ ...(current || {}), activities: updated.timeline || [] })); setCancelTarget(null); setNotice(message); }} />}{reviewTarget && <OrderReviewDialog target={reviewTarget} onClose={() => setReviewTarget(null)} />}</div>;
}

const accountTabFromLocation = () => {
  if (window.location.hash.startsWith("#/support/customer/")) return "support";
  const tab = new URLSearchParams(window.location.hash.split("?")[1] || window.location.search).get("tab");
  return ["orders", "profile", "addresses", "support"].includes(tab) ? tab : "orders";
};

function CustomerDashboard({ customer, setCustomer, onLogout, settings = {}, onClose, pageMode = false }) {
  const [tab, setTab] = useState(accountTabFromLocation);
  useEffect(() => {
    const syncSupport = () => { setTab(accountTabFromLocation()); };
    window.addEventListener("popstate", syncSupport);
    window.addEventListener("hashchange", syncSupport);
    return () => { window.removeEventListener("popstate", syncSupport); window.removeEventListener("hashchange", syncSupport); };
  }, []);
  const [orders, setOrders] = useState([]);
  const [profile, setProfile] = useState({ name: customer.name || "", email: customer.email || "", phone: customer.phone || "", profileImage: customer.profileImage || "", gender: customer.gender || "prefer_not_to_say" });
  const [addresses, setAddresses] = useState(customer.addresses || []);
  const [status, setStatus] = useState("");
  const [loading, setLoading] = useState(true);
  const [returnTarget, setReturnTarget] = useState(null);
  const [trackingOrder, setTrackingOrder] = useState(null);
  const [ratingTarget, setRatingTarget] = useState(null);
  const [productDetailsTarget, setProductDetailsTarget] = useState(null);
  const [cancelTarget, setCancelTarget] = useState(null);
  const [orderPagination, setOrderPagination] = useState({ page: 1, pages: 1, total: 0, limit: 5 });
  useEffect(() => { if (trackingOrder && !window.location.hash.includes(String(trackingOrder._id))) window.location.hash = `#/account/orders/${trackingOrder._id}`; }, [trackingOrder]);
  useEffect(() => {
    const cards = [...document.querySelectorAll(".customerOrderList > article")];
    const cleanups = cards.map((card, index) => {
      const openTracking = (event) => {
        if (event.target.closest("button,a,input,select,textarea")) return;
        const order = orders[index];
        if (order) setTrackingOrder(order);
      };
      card.addEventListener("click", openTracking);
      return () => card.removeEventListener("click", openTracking);
    });
    return () => cleanups.forEach((cleanup) => cleanup());
  }, [orders, tab, loading]);
  useEffect(() => {
    const handleReturn = (event) => { setTrackingOrder(null); setReturnTarget(event.detail); window.location.hash = "#/account"; };
    window.addEventListener("customer-order-return", handleReturn);
    return () => window.removeEventListener("customer-order-return", handleReturn);
  }, []);
  useEffect(() => {
    const cards = [...document.querySelectorAll(".customerOrderList > article")];
    const buttons = cards.flatMap((card, index) => {
      const order = orders[index];
      if (!order?.invoiceNumber) return [];
      const button = document.createElement("button");
      button.type = "button"; button.className = "orderInvoiceIcon"; button.title = "View invoice"; button.setAttribute("aria-label", `View invoice ${order.invoiceNumber}`); button.textContent = "▤";
      button.onclick = (event) => { event.stopPropagation(); viewCustomerInvoice({ ...order, invoiceStore: { ...order.invoiceStore, logoUrl: settings.logoUrl || settings.footerLogoUrl || order.invoiceStore?.logoUrl } }); };
      card.querySelector("footer")?.insertBefore(button, card.querySelector("footer strong"));
      return [button];
    });
    return () => buttons.forEach((button) => button.remove());
  }, [orders, tab, loading, settings.logoUrl, settings.footerLogoUrl]);

  const loadOrders = async (page = 1) => {
    const result = await api.customerOrders(page);
    setOrders(result.items || []);
    setOrderPagination(result.pagination || { page, pages: 1, total: result.items?.length || 0, limit: 5 });
  };

  useEffect(() => {
    Promise.all([api.customerAccount(), api.customerOrders(1)])
      .then(([account, orderData]) => {
        const next = account.customer;
        customerAuthStore.customer = next;
        setCustomer(next);
        setProfile({ name: next.name || "", email: next.email || "", phone: next.phone || "", profileImage: next.profileImage || "", gender: next.gender || "prefer_not_to_say" });
        setAddresses(next.addresses || []);
        setOrders(orderData.items || []);
        setOrderPagination(orderData.pagination || { page: 1, pages: 1, total: orderData.items?.length || 0, limit: 5 });
      })
      .catch((error) => setStatus(error.message))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    if (loading || tab !== "orders") return;
    let active = true;
    let refreshing = false;
    const refresh = async () => {
      if (refreshing || document.visibilityState === "hidden") return;
      refreshing = true;
      try {
        const data = await api.customerOrders(orderPagination.page);
        if (active) { setOrders(data.items || []); if (data.pagination) setOrderPagination(data.pagination); }
      } catch (error) { if (active) setStatus(error.message); }
      finally { refreshing = false; }
    };
    const timer = window.setInterval(refresh, 30000);
    window.addEventListener("focus", refresh);
    document.addEventListener("visibilitychange", refresh);
    return () => { active = false; window.clearInterval(timer); window.removeEventListener("focus", refresh); document.removeEventListener("visibilitychange", refresh); };
  }, [loading, tab, orderPagination.page]);

  useEffect(() => {
    if (loading) return undefined;
    let active = true;
    let request = 0;
    const syncOrderRoute = async () => {
      const currentRequest = ++request;
      const id = window.location.hash.match(/^#\/account\/orders\/([^/?]+)/)?.[1];
      if (!id) { setTrackingOrder(null); return; }
      setTab("orders");
      const orderId = decodeURIComponent(id);
      const knownOrder = orders.find(order => String(order._id) === orderId);
      if (knownOrder) { setTrackingOrder(knownOrder); return; }
      try {
        const result = await api.customerOrder(orderId);
        if (active && currentRequest === request) setTrackingOrder(result.order);
      } catch (error) { if (active && currentRequest === request) { setTrackingOrder(null); setStatus(error.message); } }
    };
    syncOrderRoute();
    window.addEventListener("hashchange", syncOrderRoute);
    window.addEventListener("popstate", syncOrderRoute);
    return () => { active = false; window.removeEventListener("hashchange", syncOrderRoute); window.removeEventListener("popstate", syncOrderRoute); };
  }, [orders, loading]);

  const saveProfile = async (event) => {
    event.preventDefault(); setStatus("");
    try { const data = await api.updateCustomerProfile(profile); customerAuthStore.customer = data.customer; setCustomer(data.customer); setStatus("Profile updated successfully."); }
    catch (error) { setStatus(error.message); }
  };
  const addAddress = () => setAddresses((current) => [...current, { label: "Home", line1: "", city: "", state: "", postalCode: "", country: "India", isDefault: current.length === 0 }]);
  const updateAddress = (index, field, value) => setAddresses((current) => current.map((address, itemIndex) => itemIndex === index ? { ...address, [field]: value } : address));
  const setDefaultAddress = (index) => setAddresses((current) => current.map((address, itemIndex) => ({ ...address, isDefault: itemIndex === index })));
  const saveAddresses = async () => {
    setStatus("");
    try { const data = await api.saveCustomerAddresses(addresses); customerAuthStore.customer = data.customer; setCustomer(data.customer); setAddresses(data.customer.addresses || []); setStatus("Addresses saved successfully."); }
    catch (error) { setStatus(error.message); }
  };

  return <div className={pageMode ? "shopSection customerAccountPage" : "modalOverlay customerDashboardOverlay"} role={pageMode ? undefined : "dialog"} aria-modal={pageMode ? undefined : "true"} aria-label="Customer dashboard">
    <section className="customerDashboard">
      <button className={pageMode ? "shopLinkButton accountBack" : "modalClose"} type="button" onClick={onClose} aria-label={pageMode ? "Back to storefront" : "Close customer dashboard"}>{pageMode ? "← Back to Store" : <X size={20} />}</button>
      <aside className="customerDashboardNav">
        <div className="customerIdentity"><div>{customer.profileImage ? <img src={customer.profileImage} alt="" /> : customer.name?.charAt(0)?.toUpperCase()}</div><strong>{customer.name}</strong><span>{customer.email}</span></div>
        {[['orders','Order History'],['profile','Profile Update'],['addresses','Manage Addresses'],['support','Support Tickets']].map(([id,label]) => <button key={id} className={tab === id ? "active" : ""} type="button" onClick={() => { setTrackingOrder(null); setTab(id); setStatus(""); window.history.replaceState(null, "", `/account?tab=${id}`); window.dispatchEvent(new PopStateEvent("popstate")); }}>{label}</button>)}
        <button type="button" onClick={onLogout}>Logout</button>
      </aside>
      <div className="customerDashboardContent">
        {status && <div className="accountNotice" role="status">{status}</div>}
        {loading && <p>Loading your account…</p>}
        {!loading && tab === "orders" && <><span className="eyebrow">Your purchases</span><h2>Order History</h2>{!orders.length && <div className="accountEmpty"><PackageCheck size={34} /><h3>No orders yet</h3><p>Your completed orders will appear here.</p></div>}<div className="customerOrderList">{orders.map((order) => { const displayStatus = order.items?.[0]?.sellerStatus || order.status; const canCancel = !["Ready to Dispatch", "Shipped", "Out for Delivery", "Delivered", "Return Requested", "Returned", "RTO", "Cancelled"].includes(order.status) && !(order.items || []).some(item => ["Ready to Dispatch", "Shipped", "Out for Delivery", "Delivered", "Return Requested", "Returned", "RTO", "Cancelled"].includes(item.sellerStatus)); return <article key={order._id}><header><div><strong>{order.orderNumber}</strong><span>{new Date(order.createdAt).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" })}</span></div><span className={`orderStatus ${String(displayStatus).toLowerCase().replaceAll(" ", "-")}`}>{displayStatus}</span></header><div className="customerOrderItems">{order.items.map((item, index) => <CustomerOrderItemRow key={`${item.product?._id || item.sku}-${index}`} order={order} item={item} index={index} onReturn={setReturnTarget} onReview={setRatingTarget} onViewDetails={setProductDetailsTarget} />)}</div><footer><span>Payment: {order.payment?.methodName || order.paymentStatus}</span><div className="customerOrderFooterActions">{canCancel && <button className="orderTrackIcon orderCancelIcon" type="button" title="Cancel order" aria-label={`Cancel order ${order.orderNumber}`} onClick={() => setCancelTarget(order)}><CircleX size={17} aria-hidden="true" /></button>}{!isCancelledOrder(order) && <a className="orderTrackIcon" title="Track package (opens in a new tab)" aria-label={`Track ${order.orderNumber} (opens in a new tab)`} href={`#/account/orders/${encodeURIComponent(order._id)}?view=tracking`} target="_blank" rel="noopener noreferrer"><MapPin size={17} /></a>}</div><strong>Total {money(order.grandTotal)}</strong></footer></article>; })}</div>{orderPagination.pages > 1 && <nav className="customerOrderPagination" aria-label="Order history pages"><button type="button" disabled={orderPagination.page <= 1} onClick={() => loadOrders(orderPagination.page - 1)}>Previous</button><span>Page {orderPagination.page} of {orderPagination.pages}</span><button type="button" disabled={orderPagination.page >= orderPagination.pages} onClick={() => loadOrders(orderPagination.page + 1)}>Next</button></nav>}</>}
        {!loading && tab === "profile" && <><span className="eyebrow">Personal details</span><h2>Profile Update</h2><form className="accountForm" onSubmit={saveProfile}><label className="customerPhotoField"><span>Profile photo</span>{profile.profileImage ? <img src={profile.profileImage} alt="Your profile" /> : <span className="customerPhotoPlaceholder">{profile.name?.charAt(0)?.toUpperCase() || "?"}</span>}<input type="file" accept="image/*" onChange={async (event) => { const file = event.target.files?.[0]; if (!file) return; setStatus("Uploading profile photo…"); try { const uploaded = await api.uploadImage(file, "customer-profile"); setProfile((current) => ({ ...current, profileImage: uploaded.url })); setStatus("Profile photo uploaded. Save your profile to apply it."); } catch (error) { setStatus(error.message); } }} /></label><label>Name<input required value={profile.name} onChange={(event) => setProfile({ ...profile, name: event.target.value })} /></label><label>Email<input value={profile.email} disabled /></label><label>Phone<input value={profile.phone} onChange={(event) => setProfile({ ...profile, phone: event.target.value })} /></label><label>Gender<select value={profile.gender} onChange={(event) => setProfile({ ...profile, gender: event.target.value })}><option value="female">Female</option><option value="male">Male</option><option value="other">Other</option><option value="prefer_not_to_say">Prefer not to say</option></select></label><button className="heroPrimary">Save Profile</button></form></>}
        {!loading && tab === "support" && <SupportTickets accountType="Customer" orders={orders} />}{!loading && tab === "addresses" && <><div className="accountTitleRow"><div><span className="eyebrow">Saved delivery details</span><h2>Manage Addresses</h2></div><button className="heroSecondary" type="button" onClick={addAddress}><Plus size={16} /> Add Address</button></div><div className="addressEditorList">{addresses.map((address, index) => <article key={address._id || index}><label className="toggleRow"><input type="radio" name="defaultAddress" checked={Boolean(address.isDefault)} onChange={() => setDefaultAddress(index)} /><span>Use as default shopping address</span></label>{['label','line1','city','state','postalCode','country'].map((field) => <label key={field}>{field === 'line1' ? 'Address line' : field === 'postalCode' ? 'Postal code' : field}<input required value={address[field] || ""} onChange={(event) => updateAddress(index, field, event.target.value)} /></label>)}<button className="shopLinkButton" type="button" onClick={() => setAddresses((current) => current.filter((_item, itemIndex) => itemIndex !== index))}>Remove</button></article>)}</div>{addresses.length > 0 && <button className="heroPrimary" type="button" onClick={saveAddresses}>Save Addresses</button>}{!addresses.length && <div className="accountEmpty"><h3>No saved addresses</h3><p>Add an address for faster checkout.</p></div>}</>}{returnTarget && <ReturnRequestDialog target={returnTarget} onCancel={() => setReturnTarget(null)} onComplete={(updated) => { setOrders((current) => current.map((order) => order._id === updated._id ? updated : order)); setReturnTarget(null); setStatus("Return request submitted successfully. The seller and administrator have been notified."); }} />}{trackingOrder && <OrderTrackingDialog order={trackingOrder} onClose={() => setTrackingOrder(null)} />}{ratingTarget && <OrderReviewDialog target={ratingTarget} onClose={() => setRatingTarget(null)} />}{productDetailsTarget && <OrderedProductDetailsDialog target={productDetailsTarget} onClose={() => setProductDetailsTarget(null)} />}
        {cancelTarget && <CancelOrderDialog order={cancelTarget} onClose={() => setCancelTarget(null)} onComplete={({ order: updated, message }) => { setOrders(current => current.map(order => order._id === updated._id ? updated : order)); setCancelTarget(null); setStatus(message); }} />}
      </div>
    </section>
  </div>;
}

function CancelOrderDialog({ order, onClose, onComplete }) {
  const [reason, setReason] = useState(""); const [busy, setBusy] = useState(false); const [error, setError] = useState(""); const [challengeId, setChallengeId] = useState(""); const [otp, setOtp] = useState("");
  const cod = order.payment?.provider === "cod";
  return <div className="modalOverlay" role="dialog" aria-modal="true" aria-labelledby="cancel-order-title"><form className="sellerStatusModal" onSubmit={async event => { event.preventDefault(); setBusy(true); setError(""); try { if (!challengeId) { const result = await api.requestCustomerOrderCancellationOtp(order._id); setChallengeId(result.challengeId); setError(result.message); return; } onComplete(await api.cancelCustomerOrder(order._id, { reason, otpChallengeId: challengeId, otp })); } catch (requestError) { setError(requestError.message); } finally { setBusy(false); } }}><div className="panelHeader"><div><span className="eyebrow">Order {order.orderNumber}</span><h2 id="cancel-order-title">Cancel this order?</h2></div><button className="inlineButton" type="button" disabled={busy} onClick={onClose}>Close</button></div><label>Why are you cancelling?<textarea required minLength={3} maxLength={500} rows={4} value={reason} onChange={event => setReason(event.target.value)} placeholder="Please tell us the reason" /></label>{challengeId && <label>Email verification code<input autoComplete="one-time-code" inputMode="numeric" pattern="\\d{6}" maxLength={6} required value={otp} onChange={event => setOtp(event.target.value.replace(/\\D/g, "").slice(0, 6))} /></label>}<p>{cod ? "This is a Cash on Delivery order. No refund will be required." : order.paymentStatus === "Paid" ? "If payment has already been made, your refund will be processed shortly." : "No payment has been completed, so no refund is required."}</p>{error && <p className={challengeId ? "notice" : "errorText"} role="status">{error}</p>}<button className="heroPrimary cancelOrderConfirm" disabled={busy || reason.trim().length < 3 || (challengeId && otp.length !== 6)}>{busy ? "Please wait…" : challengeId ? "Verify and cancel order" : "Send OTP to email"}</button></form></div>;
}

function ReturnRequestDialog({ target, onCancel, onComplete }) {
  const [evidence, setEvidence] = useState([]); const [uploading, setUploading] = useState(false); const [category, setCategory] = useState("Unboxing Photo");
  const [reason, setReason] = useState(""); const [comments, setComments] = useState(""); const [busy, setBusy] = useState(false); const [error, setError] = useState("");
  return <div className="modalOverlay" role="dialog" aria-modal="true"><form className="sellerStatusModal" onSubmit={async (event) => { event.preventDefault(); setBusy(true); setError(""); try { const updated = await api.requestCustomerItemReturn(target.order._id, target.item.product?._id || target.item.product, { reason, comments, evidence }); onComplete(updated); } catch (requestError) { setError(requestError.message); } finally { setBusy(false); } }}><div className="panelHeader"><div><span className="eyebrow">Product return</span><h2>Return {target.item.name}</h2></div><button className="inlineButton" type="button" disabled={busy} onClick={onCancel}>Close</button></div><fieldset><legend>Return reason (select one)</legend>{["Damaged product", "Wrong item received", "Product not as described", "Quality issue", "Other"].map(option => <label className="toggleRow" key={option}><input type="radio" name="returnReason" required value={option} checked={reason === option} onChange={() => setReason(option)} />{option}</label>)}</fieldset><label>Evidence category<select value={category} onChange={e=>setCategory(e.target.value)}>{["Unboxing Photo", "Unboxing Video", "Product Damage Video", "Product Label Photo"].map(label=><option key={label}>{label}</option>)}</select></label><label>Upload return evidence (required)<input type="file" disabled={uploading || busy} accept={["Unboxing Photo", "Product Label Photo"].includes(category) ? "image/*" : "video/*"} onChange={async e=>{const file=e.target.files?.[0]; if(!file)return; setUploading(true); setError(""); try { const result=["Unboxing Photo", "Product Label Photo"].includes(category) ? await api.uploadImage(file, "return-evidence") : await api.uploadVideo(file); setEvidence(current=>[...current,{category,url:result.url}]); } catch(error){setError(error.message)} finally{setUploading(false); e.target.value="";} }}/></label>{uploading && <p>Uploading evidence…</p>}{evidence.map((entry,index)=><p key={entry.url}><a href={entry.url} target="_blank" rel="noreferrer">{entry.category}</a> <button type="button" onClick={()=>setEvidence(current=>current.filter((_,i)=>i!==index))}>Remove</button></p>)}<label>Additional comments<textarea rows="4" value={comments} onChange={(event) => setComments(event.target.value)} placeholder="Describe the issue for the seller and administrator" /></label>{error && <p className="errorText">{error}</p>}<button className="heroPrimary" disabled={busy || uploading || !reason || !evidence.length}>{busy ? "Submitting…" : "Submit return request"}</button></form></div>;
}

function CheckoutPage({
  cart,
  setCart,
  total,
  checkout,
  setCheckout,
  checkoutStep,
  setCheckoutStep,
  shippingCost,
  codCharge,
  shippingPending,
  firstOrderDiscount,
  deliveryEstimate,
  shiprocketQuoteStatus,
  emailInvalid,
  paymentStatus,
  setPaymentStatus,
  orderId,
  setOrderId,
  shippingRuleId,
  shippingLabel,
  paymentMethods,
  customer,
  setCustomer,
  onBack
}) {
  const [showCheckoutPassword, setShowCheckoutPassword] = useState(false);
  const [showCheckoutConfirmPassword, setShowCheckoutConfirmPassword] = useState(false);
  const discountTotal = getFirstOrderDiscount(firstOrderDiscount, total);
  const finalTotal = total + shippingCost + codCharge - discountTotal;
  const [activePaymentMethods, setActivePaymentMethods] = useState(paymentMethods || []);
  const [paymentMethodsLoading, setPaymentMethodsLoading] = useState(true);
  const productAllowsMethod = (product, type) => type === "cod" ? product.codAvailable === true : product.prepaidAvailable !== false;
  const eligiblePaymentMethods = activePaymentMethods.filter((method) => cart.length > 0 && cart.every((item) => productAllowsMethod(item.product, method.type)));
  const selectedPayment = eligiblePaymentMethods.find((method) => method.code === checkout.paymentMethod) || eligiblePaymentMethods[0];
  const [validationMessage, setValidationMessage] = useState("");
  const [otpChallengeId, setOtpChallengeId] = useState("");
  const [otp, setOtp] = useState("");
  const [otpVerified, setOtpVerified] = useState(false);
  const [otpResendSeconds, setOtpResendSeconds] = useState(0);
  const otpResendCountdown = `${String(Math.floor(otpResendSeconds / 60)).padStart(2, "0")}:${String(otpResendSeconds % 60).padStart(2, "0")}`;
  const [submitting, setSubmitting] = useState(false);
  const [completedOrder, setCompletedOrder] = useState(null);
  const [completedOrders, setCompletedOrders] = useState([]);
  const payuProcessing = useRef(false);
  const savedAddresses = customer?.addresses || [];
  const defaultAddress = savedAddresses.find((address) => address.isDefault);
  const [selectedSavedAddress, setSelectedSavedAddress] = useState(defaultAddress?._id ? String(defaultAddress._id) : "");
  const steps = customer ? ["address", "payment", "confirmation"] : ["account", "address", "payment", "confirmation"];
  const stepIndex = steps.indexOf(checkoutStep);
  const billingComplete = checkout.billingAddress.trim() && checkout.billingCity.trim() && checkout.billingState.trim() && checkout.billingPostalCode.trim();
  const shippingComplete = checkout.sameAsBilling || (checkout.shippingAddress.trim() && checkout.city.trim() && checkout.state.trim() && checkout.postalCode.trim());
  const addressComplete = checkout.name.trim() && checkout.phone.trim() && billingComplete && shippingComplete;
  // Customer details can be restored from the auth session after this checkout
  // component has mounted (common when opening checkout in a fresh mobile tab).
  // Use the authenticated email as a fallback so the payment gate does not stay
  // disabled just because the checkout form's copy has not hydrated yet.
  const checkoutEmail = String(checkout.email || customer?.email || "").trim();
  const checkoutEmailInvalid = checkoutEmail.length > 0 && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(checkoutEmail);
  const canPay = cart.length > 0 && eligiblePaymentMethods.length > 0 && Boolean(customer) && Boolean(checkoutEmail) && !checkoutEmailInvalid && !shippingPending && !deliveryEstimate.startsWith("Shipping unavailable:");
  const paymentBlockMessage = !customer
    ? "Sign in to your customer account to place this order."
    : !eligiblePaymentMethods.length && !paymentMethodsLoading
      ? "No payment method is available for the products in your cart."
      : !checkoutEmail || checkoutEmailInvalid
        ? "Enter a valid email address before continuing with payment."
        : deliveryEstimate.startsWith("Shipping unavailable:")
          ? deliveryEstimate
          : shippingPending
            ? "Calculating shipping. Payment will be available when the quote is ready."
            : "";

  useEffect(() => {
    if (!customer || checkoutStep !== "account") return;
    const preferredAddress = customer.addresses?.find((address) => address.isDefault);
    setCheckout((current) => ({
      ...current,
      name: current.name || customer.name || "",
      email: customer.email || current.email,
      phone: current.phone || customer.phone || "",
      gender: current.gender || customer.gender || "",
      ...(preferredAddress && !current.billingAddress ? {
        billingAddress: preferredAddress.line1 || "",
        billingCity: preferredAddress.city || "",
        billingState: preferredAddress.state || "",
        billingPostalCode: preferredAddress.postalCode || "",
        shippingAddress: preferredAddress.line1 || "",
        city: preferredAddress.city || "",
        state: preferredAddress.state || "",
        postalCode: preferredAddress.postalCode || "",
        sameAsBilling: true
      } : {})
    }));
    if (preferredAddress?._id) setSelectedSavedAddress(String(preferredAddress._id));
    setValidationMessage("");
    setCheckoutStep("address");
  }, [customer, checkoutStep, setCheckout, setCheckoutStep]);

  useEffect(() => {
    let current = true;
    setPaymentMethodsLoading(true);
    api.storefrontPaymentMethods()
      .then((methods) => { if (current) setActivePaymentMethods(methods || []); })
      .catch(() => { if (current) setActivePaymentMethods(paymentMethods || []); })
      .finally(() => { if (current) setPaymentMethodsLoading(false); });
    return () => { current = false; };
  }, []);

  useEffect(() => {
    if (!eligiblePaymentMethods.length) return;
    const method = eligiblePaymentMethods.find((item) => item.code === checkout.paymentMethod) || eligiblePaymentMethods[0];
    if (checkout.paymentMethod !== method.code || checkout.paymentType !== method.type) {
      setCheckout((current) => ({ ...current, paymentMethod: method.code, paymentType: method.type }));
    }
  }, [activePaymentMethods, cart, checkout.paymentMethod, checkout.paymentType, setCheckout]);

  useEffect(() => {
    if (otpResendSeconds <= 0) return undefined;
    const timer = window.setInterval(() => setOtpResendSeconds((seconds) => Math.max(0, seconds - 1)), 1000);
    return () => window.clearInterval(timer);
  }, [otpResendSeconds > 0]);

  const sendCodOtp = async () => {
    setPaymentStatus("Sending a confirmation OTP to your account email...");
    const data = await api.requestOrderOtp({});
    setOtpChallengeId(data.challengeId);
    setOtp("");
    setOtpVerified(false);
    setOtpResendSeconds(60);
    setPaymentStatus(`${data.message}. Enter it below to confirm your order.`);
  };

  const placeOrder = async (challengeId = otpChallengeId, razorpayPayment = {}) => {
    const data = await api.createStorefrontOrder({
      items: cart.map((item) => ({ productId: item.product._id, variantSku: item.variant?.sku, quantity: item.quantity, resellerCode: item.resellerCode })),
      checkout: {
        ...checkout,
        shippingAddress: checkout.sameAsBilling ? checkout.billingAddress : checkout.shippingAddress,
        city: checkout.sameAsBilling ? checkout.billingCity : checkout.city,
        state: checkout.sameAsBilling ? checkout.billingState : checkout.state,
        postalCode: checkout.sameAsBilling ? checkout.billingPostalCode : checkout.postalCode
      },
      paymentMethodCode: selectedPayment.code,
      shippingRuleId,
      ...razorpayPayment,
      otpChallengeId: challengeId
    });
    setCompletedOrders(data.orders || [data.order]); setCompletedOrder(data.order);
    setOrderId(data.order.orderNumber);
    setPaymentStatus(`${selectedPayment.name} accepted. Order ${data.order.orderNumber} issued.`);
    setCart([]);
    setCheckoutStep("confirmation");
  };

  const recoverPayuOrder = async () => {
    const returned = readPayuReturn();
    if (!returned || payuProcessing.current) return;
    if (returned.kind !== "storefront" || !returned.orderPayload) {
      setPaymentStatus(`Your checkout details could not be recovered. Contact support with PayU reference ${returned.txnid} before making another payment.`);
      return;
    }
    setCheckoutStep("payment");
    if (returned.status !== "success" || !returned.orderPayload) {
      setPaymentStatus("PayU did not confirm payment. If your account was debited, contact support with transaction " + returned.txnid + ".");
      return;
    }
    payuProcessing.current = true;
    setSubmitting(true);
    setPaymentStatus("Verifying PayU payment and placing your order...");
    try {
      const data = await api.createStorefrontOrder({ ...returned.orderPayload, payuTxnId: returned.txnid });
      setCompletedOrders(data.orders || [data.order]);
      setCompletedOrder(data.order);
      setOrderId(data.order.orderNumber);
      setPaymentStatus("Payment accepted. Your order is confirmed.");
      setCart([]);
      setCheckoutStep("confirmation");
      clearPayuReturn();
    } catch (error) {
      setPaymentStatus(`${error.message} — Payment reference: ${returned.txnid}. Retry confirmation below; do not pay again.`);
    } finally {
      payuProcessing.current = false;
      setSubmitting(false);
    }
  };

  useEffect(() => { recoverPayuOrder(); }, []);

  const confirmPayment = async () => {
    if (readPayuReturn()?.status === "success") return recoverPayuOrder();
    if (!canPay || submitting) return;
    setSubmitting(true);
    try {
      if (selectedPayment.type === "cod" && !otpChallengeId) {
        await sendCodOtp();
        return;
      }
      if (selectedPayment.type === "cod" && !otpVerified) {
        if (otp.length !== 6) {
          setPaymentStatus("Enter the 6-digit OTP sent to your email.");
          return;
        }
        setPaymentStatus("Verifying OTP and placing your order...");
        await api.requestOrderOtp({ challengeId: otpChallengeId, otp });
        setOtpVerified(true);
        await placeOrder(otpChallengeId);
        return;
      }
      if (selectedPayment.type === "razorpay") {
        setPaymentStatus("Opening secure Razorpay checkout...");
        const items = cart.map((item) => ({ productId: item.product._id, variantSku: item.variant?.sku, quantity: item.quantity, resellerCode: item.resellerCode }));
        const razorpayOrder = await api.createRazorpayCheckoutOrder({ items, shippingRuleId, paymentMethodCode: selectedPayment.code, checkout: { state: checkout.sameAsBilling ? checkout.billingState : checkout.state, postalCode: checkout.sameAsBilling ? checkout.billingPostalCode : checkout.postalCode } });
        await loadRazorpayCheckout();
        const payment = await new Promise((resolve, reject) => {
          const instance = new window.Razorpay({
            key: razorpayOrder.keyId,
            amount: razorpayOrder.amount,
            currency: razorpayOrder.currency,
            name: razorpayOrder.merchantName || "HRSBasket",
            description: "Store order payment",
            order_id: razorpayOrder.orderId,
            prefill: { name: checkout.name, email: checkout.email, contact: checkout.phone },
            handler: resolve,
            modal: { ondismiss: () => reject(new Error("Payment was cancelled.")) },
            theme: { color: "#883c26" }
          });
          instance.on("payment.failed", (response) => reject(new Error(response.error?.description || "Razorpay payment failed")));
          instance.open();
        });
        setPaymentStatus("Verifying payment and placing your order...");
        await placeOrder("", { razorpayOrderId: payment.razorpay_order_id, razorpayPaymentId: payment.razorpay_payment_id, razorpaySignature: payment.razorpay_signature });
        return;
      }
      if (selectedPayment.type === "payu") {
        setPaymentStatus("Opening secure PayU checkout...");
        const items = cart.map((item) => ({ productId: item.product._id, variantSku: item.variant?.sku, quantity: item.quantity, resellerCode: item.resellerCode }));
        const orderPayload = { items, checkout: { ...checkout, shippingAddress: checkout.sameAsBilling ? checkout.billingAddress : checkout.shippingAddress, city: checkout.sameAsBilling ? checkout.billingCity : checkout.city, state: checkout.sameAsBilling ? checkout.billingState : checkout.state, postalCode: checkout.sameAsBilling ? checkout.billingPostalCode : checkout.postalCode }, paymentMethodCode: selectedPayment.code, shippingRuleId };
        const payuCheckout = await api.createPayuCheckout({ items, shippingRuleId, paymentMethodCode: selectedPayment.code, firstname: checkout.name, phone: checkout.phone, checkout: { state: checkout.sameAsBilling ? checkout.billingState : checkout.state, postalCode: checkout.sameAsBilling ? checkout.billingPostalCode : checkout.postalCode }, returnUrl: window.location.href });
        await openPayuModal(payuCheckout, { kind: "storefront", orderPayload });
        return;
      }
      setPaymentStatus("Placing order...");
      await placeOrder();
    } catch (error) {
      setPaymentStatus(error.message);
    } finally {
      setSubmitting(false);
    }
  };

  const completeAccount = async () => {
    setValidationMessage("");
    if (!checkout.email || emailInvalid || !checkout.password) return setValidationMessage("Enter a valid email and password.");
    if (checkout.accountMode === "create" && (!checkout.name.trim() || !checkout.phone || !checkout.confirmPassword || !checkout.gender)) return setValidationMessage("Name, email, phone, password, confirm password, and gender are compulsory.");
    if (checkout.accountMode === "create" && !/^\d{10}$/.test(checkout.phone)) return setValidationMessage("Enter a valid 10-digit mobile number.");
    if (checkout.accountMode === "create" && checkout.password !== checkout.confirmPassword) return setValidationMessage("Passwords do not match.");
    try {
      const payload = checkout.accountMode === "create" ? { name: checkout.name, email: checkout.email, phone: checkout.phone, password: checkout.password, confirmPassword: checkout.confirmPassword, gender: checkout.gender } : { email: checkout.email, password: checkout.password };
      const data = checkout.accountMode === "create" ? await api.customerRegister(payload) : await api.customerLogin(payload);
      customerAuthStore.token = data.token;
      customerAuthStore.customer = data.customer;
      setCustomer(data.customer);
      setCheckout({ ...checkout, name: checkout.name || data.customer.name, email: data.customer.email, phone: checkout.phone || data.customer.phone || "" });
      setCheckoutStep("address");
    } catch (error) { setValidationMessage(error.message); }
  };

  const continueToPayment = () => {
    if (!addressComplete) {
      const missing = [
        !checkout.name.trim() && "name",
        !checkout.phone.trim() && "phone number",
        !checkout.billingAddress.trim() && "billing address",
        !checkout.billingCity.trim() && "billing city",
        !checkout.billingState.trim() && "billing state",
        !checkout.billingPostalCode.trim() && "billing pincode",
        !shippingComplete && "shipping address, city, state, and pincode"
      ].filter(Boolean);
      return setValidationMessage(`Please complete the following before continuing: ${missing.join(", ")}.`);
    }
    setValidationMessage("");
    setCheckout({
      ...checkout,
      shippingAddress: checkout.sameAsBilling ? checkout.billingAddress : checkout.shippingAddress,
      city: checkout.sameAsBilling ? checkout.billingCity : checkout.city,
      state: checkout.sameAsBilling ? checkout.billingState : checkout.state,
      postalCode: checkout.sameAsBilling ? checkout.billingPostalCode : checkout.postalCode
    });
    setCheckoutStep("payment");
  };

  const chooseSavedAddress = (value) => {
    setSelectedSavedAddress(value);
    const address = savedAddresses.find((item, index) => String(item._id || index) === value);
    if (!address) return;
    setCheckout((current) => ({
      ...current,
      billingAddress: address.line1 || "",
      billingCity: address.city || "",
      billingState: address.state || "",
      billingPostalCode: address.postalCode || "",
      shippingAddress: address.line1 || "",
      city: address.city || "",
      state: address.state || "",
      postalCode: address.postalCode || "",
      sameAsBilling: true
    }));
  };

  if (!cart.length && checkoutStep !== "confirmation") {
    return <section className="shopSection checkoutPage"><div className="cartPageEmpty"><ShoppingBag size={38} /><h2>Your cart is empty.</h2><p>Add products before starting checkout.</p><button className="heroPrimary" type="button" onClick={onBack}>Continue Shopping</button></div></section>;
  }

  return (
    <section className="shopSection checkoutPage">
      <button className="shopLinkButton backButton" type="button" onClick={onBack}>Back to Products</button>
      <div className={`checkoutLayout ${checkoutStep === "confirmation" ? "checkoutCompleteLayout" : ""}`}>
        <div className="checkoutMain">
          <div className="checkoutSteps" aria-label="Checkout steps">
            {steps.map((step) => (
              <button
                className={`${checkoutStep === step ? "active" : ""} ${steps.indexOf(step) < stepIndex ? "complete" : ""}`}
                key={step}
                type="button"
                disabled={steps.indexOf(step) >= stepIndex || step === "confirmation"}
                onClick={() => setCheckoutStep(step)}
              >
                {step}
              </button>
            ))}
          </div>

          {checkoutStep === "account" && (
            <div className="checkoutPanel">
              <span className="eyebrow">Account</span>
              <h2>Login or Create Account</h2>
              <div className="fulfillmentToggle">
                <button className={checkout.accountMode === "login" ? "selected" : ""} type="button" onClick={() => setCheckout({ ...checkout, accountMode: "login" })}>
                  <UserRound size={16} /> Login
                </button>
                <button className={checkout.accountMode === "create" ? "selected" : ""} type="button" onClick={() => setCheckout({ ...checkout, accountMode: "create" })}>
                  <Plus size={16} /> Create Account
                </button>
              </div>
              <label>
                <span>Email</span>
                <input value={checkout.email} onChange={(event) => setCheckout({ ...checkout, email: event.target.value })} placeholder="you@example.com" />
                {emailInvalid && <small>Email format looks incorrect.</small>}
              </label>
              <label>
                <span>Password</span>
                <span className="passwordInputWithToggle customerPasswordInput"><input type={showCheckoutPassword ? "text" : "password"} minLength="8" required value={checkout.password} onChange={(event) => setCheckout({ ...checkout, password: event.target.value })} placeholder="Password" /><button type="button" onClick={() => setShowCheckoutPassword((visible) => !visible)} aria-label={showCheckoutPassword ? "Hide password" : "Show password"}>{showCheckoutPassword ? <EyeOff size={18} /> : <Eye size={18} />}</button></span>
              </label>
              {checkout.accountMode === "create" && <>
                <label><span>Name</span><input required value={checkout.name} onChange={(event) => setCheckout({ ...checkout, name: event.target.value })} placeholder="Full name" /></label>
                <label><span>Mobile number</span><input required inputMode="numeric" maxLength="10" value={checkout.phone} onChange={(event) => setCheckout({ ...checkout, phone: event.target.value.replace(/\D/g, "").slice(0, 10) })} placeholder="10-digit mobile number" /></label>
                <label><span>Confirm password</span><span className="passwordInputWithToggle customerPasswordInput"><input type={showCheckoutConfirmPassword ? "text" : "password"} minLength="8" required value={checkout.confirmPassword} onChange={(event) => setCheckout({ ...checkout, confirmPassword: event.target.value })} /><button type="button" onClick={() => setShowCheckoutConfirmPassword((visible) => !visible)} aria-label={showCheckoutConfirmPassword ? "Hide password" : "Show password"}>{showCheckoutConfirmPassword ? <EyeOff size={18} /> : <Eye size={18} />}</button></span></label>
                <label><span>Gender</span><select required value={checkout.gender} onChange={(event) => setCheckout({ ...checkout, gender: event.target.value })}><option value="">Select gender</option><option value="female">Female</option><option value="male">Male</option><option value="other">Other</option><option value="prefer_not_to_say">Prefer not to say</option></select></label>
              </>}
              {validationMessage && <p className="authStatus">{validationMessage}</p>}
              <button className="heroPrimary" type="button" onClick={completeAccount}>
                Continue
              </button>
            </div>
          )}

          {checkoutStep === "address" && (
            <div className="checkoutPanel">
              <span className="eyebrow">Billing & Shipping</span>
              <h2>Where should we send it?</h2>
              {savedAddresses.length > 0 && <label><span>Choose a saved address</span><select value={selectedSavedAddress} onChange={(event) => chooseSavedAddress(event.target.value)}><option value="">Enter a different address</option>{savedAddresses.map((address, index) => <option key={address._id || index} value={String(address._id || index)}>{address.label || `Address ${index + 1}`}{address.isDefault ? " (Default)" : ""} — {address.line1}, {address.city}</option>)}</select></label>}
              <label>
                <span>Name</span>
                <input value={checkout.name} onChange={(event) => setCheckout({ ...checkout, name: event.target.value })} placeholder="Full name" />
              </label>
              <label><span>Phone</span><input required value={checkout.phone} onChange={(event) => setCheckout({ ...checkout, phone: event.target.value })} placeholder="Phone number" /></label>
              <label>
                <span>Billing address</span>
                <input required value={checkout.billingAddress} onChange={(event) => setCheckout({ ...checkout, billingAddress: event.target.value })} placeholder="Street, building, area" />
              </label>
              <label><span>Billing city</span><input required value={checkout.billingCity} onChange={(event) => setCheckout({ ...checkout, billingCity: event.target.value })} placeholder="City" /></label>
              <label><span>Billing state</span><input required value={checkout.billingState} onChange={(event) => setCheckout({ ...checkout, billingState: event.target.value })} placeholder="State" /></label>
              <label><span>Billing pincode</span><input required inputMode="numeric" value={checkout.billingPostalCode} onChange={(event) => setCheckout({ ...checkout, billingPostalCode: event.target.value.replace(/\D/g, "").slice(0, 10) })} placeholder="110001" />{checkout.sameAsBilling && <small>{deliveryEstimate.startsWith("Shipping unavailable:") ? deliveryEstimate : <>{deliveryEstimate} · Shipping {shippingPending ? "being calculated" : shippingCost === 0 ? "free" : money(shippingCost)}</>}</small>}</label>
              <label className="toggleRow">
                <input
                  type="checkbox"
                  checked={checkout.sameAsBilling}
                  onChange={(event) =>
                    setCheckout({
                      ...checkout,
                      sameAsBilling: event.target.checked,
                      shippingAddress: event.target.checked ? checkout.billingAddress : checkout.shippingAddress,
                      city: event.target.checked ? checkout.billingCity : checkout.city,
                      state: event.target.checked ? checkout.billingState : checkout.state,
                      postalCode: event.target.checked ? checkout.billingPostalCode : checkout.postalCode
                    })
                  }
                />
                <span>Shipping same as billing</span>
              </label>
              {!checkout.sameAsBilling && <div className="shippingAddressFields"><label>
                <span>Shipping address</span>
                <input
                  required
                  value={checkout.shippingAddress}
                  onChange={(event) => setCheckout({ ...checkout, shippingAddress: event.target.value, sameAsBilling: false })}
                  placeholder="Street, building, area"
                />
              </label>
              <label>
                <span>City</span>
                <input required value={checkout.city} onChange={(event) => setCheckout({ ...checkout, city: event.target.value })} placeholder="City" />
              </label>
              <label>
                <span>State</span>
                <input required value={checkout.state} onChange={(event) => setCheckout({ ...checkout, state: event.target.value })} placeholder="State" />
              </label>
              <label>
                <span>Pincode</span>
                <input required inputMode="numeric" value={checkout.postalCode} onChange={(event) => setCheckout({ ...checkout, postalCode: event.target.value.replace(/\D/g, "").slice(0, 10) })} placeholder="110001" />
                <small>{deliveryEstimate.startsWith("Shipping unavailable:") ? deliveryEstimate : <>{deliveryEstimate} · Shipping {shippingPending ? "being calculated" : shippingCost === 0 ? "free" : money(shippingCost)}</>}</small>
              </label>
              </div>}
              <button
                className="heroPrimary"
                type="button"
                onClick={continueToPayment}
              >
                Continue to Payment
              </button>
              {validationMessage && <p className="authStatus">{validationMessage}</p>}
            </div>
          )}

          {checkoutStep === "payment" && (
            <div className="checkoutPanel">
              <span className="eyebrow">Payment</span>
              <h2>Select Payment Method</h2>
              <div className="paymentMethods">
                {eligiblePaymentMethods.map((method) => {
                  const Icon = method.type === "razorpay" ? WalletCards : CreditCard;
                  return (
                  <button
                    className={checkout.paymentMethod === method.code ? "selected" : ""}
                    key={method.code}
                    type="button"
                    onClick={() => {
                      const removed = cart.filter((item) => !productAllowsMethod(item.product, method.type));
                      if (removed.length) {
                        setCart((current) => current.filter((item) => productAllowsMethod(item.product, method.type)));
                        setPaymentStatus(`${removed.length} product${removed.length === 1 ? " was" : "s were"} removed because ${method.name} is not enabled for them.`);
                      } else setPaymentStatus("");
                      setCheckout({ ...checkout, paymentMethod: method.code, paymentType: method.type });
                      setOtpChallengeId("");
                      setOtp("");
                      setOtpVerified(false);
                    }}
                  >
                    <span className="paymentMethodIcon"><Icon size={21} /></span><span><strong>{method.name}</strong><small>{method.instructions || (method.type === "cod" ? "Pay after your order arrives" : "Complete payment securely online")}</small></span><span className="paymentMethodCheck" aria-hidden="true">{checkout.paymentMethod === method.code ? "✓" : ""}</span>
                  </button>
                  );
                })}
                {paymentMethodsLoading && <p>Loading active payment methods…</p>}
                {!paymentMethodsLoading && !eligiblePaymentMethods.length && <p>The products in this cart do not share an available payment method.</p>}
              </div>
              {selectedPayment?.type === "razorpay" && <p className="paymentStatus">{selectedPayment.instructions || "Pay securely in the Razorpay checkout window."}</p>}
              {selectedPayment?.type === "payu" && <p className="paymentStatus">{selectedPayment.instructions || "Pay securely using PayU Hosted Checkout."}</p>}
              {selectedPayment?.type === "cod" && <p className="paymentStatus">{deliveryEstimate.startsWith("Shipping unavailable:") ? `COD Not Available ✕ · ${deliveryEstimate.replace("Shipping unavailable: ", "")}` : `${shiprocketQuoteStatus === "COD Available ✓" ? "COD Available ✓ · " : ""}${codCharge > 0 ? `COD charge ${money(codCharge)} is included in the total.` : "Pay the displayed total on delivery."}`}</p>}
              {selectedPayment?.type === "cod" && otpChallengeId && !otpVerified && <div className="otpConfirmation"><label><span>Email confirmation OTP</span><OtpInput showPasteButton={false} autoFocus inputMode="numeric" autoComplete="one-time-code" maxLength="6" value={otp} onChange={(event) => setOtp(event.target.value.replace(/\D/g, "").slice(0, 6))} placeholder="6-digit OTP" /></label><div className="otpResendRow"><small>{otpResendSeconds > 0 ? `Resend OTP available in ${otpResendCountdown}` : "Didn’t receive the email OTP? You can resend it now."}</small><button className="shopLinkButton" type="button" disabled={submitting || otpResendSeconds > 0} onClick={async () => { setSubmitting(true); try { await sendCodOtp(); } catch (error) { setPaymentStatus(error.message); } finally { setSubmitting(false); } }}>{otpResendSeconds > 0 ? `Resend OTP · ${otpResendCountdown}` : "Resend OTP"}</button></div></div>}
              {paymentStatus && <p className="paymentStatus">{paymentStatus}</p>}
              {!canPay && paymentBlockMessage && <p className="paymentStatus" role="status">{paymentBlockMessage}</p>}
              <button className="heroPrimary" type="button" disabled={submitting || (readPayuReturn()?.status === "success" ? !readPayuReturn()?.orderPayload : !canPay)} onClick={confirmPayment}>
                {readPayuReturn()?.status === "success" ? "Retry order confirmation" : selectedPayment?.type === "cod" && otpChallengeId && !otpVerified ? `Confirm OTP & place order for ${money(finalTotal)}` : selectedPayment?.type === "cod" ? `Place order for ${money(finalTotal)}` : `Pay ${money(finalTotal)} with ${selectedPayment?.name}`}
              </button>
            </div>
          )}

          {checkoutStep === "confirmation" && (
            <div className="checkoutPanel confirmationPanel">
              <CheckCircle2 size={42} />
              <h2>Order Confirmed</h2>
              <p>{paymentStatus || "Payment confirmed."}</p>
              <strong>{orderId}</strong>
              <p>Order status: {completedOrder?.status || "Pending"}</p>
              <div className="confirmationOrders">{completedOrders.map(order => <section key={order._id}>
                <header><div><span className="eyebrow">Your purchase</span><h3>{order.orderNumber}</h3></div><a className="heroSecondary" href={`#/account/orders/${order._id}`}>Track order</a></header>
                <OrderSummaryPanel order={order} productUrl={id => `#/product/${id}`} />
              </section>)}</div>
              <button className="heroPrimary" type="button" onClick={onBack}>Continue Shopping</button>
            </div>
          )}
        </div>

        {checkoutStep !== "confirmation" && <aside className="checkoutSummary">
          <h2>Order Summary</h2>
          {cart.length === 0 && !completedOrder ? (
            <p>Your cart is empty.</p>
          ) : (
            (cart.length ? cart : completedOrder?.items || []).map((item) => (
              <div className="summaryLine" key={item.key}>
                <img src={productImage(item.product)} alt={item.product.name} />
                <div>
                  <strong>{item.product.name}</strong>
                  <span>Qty {item.quantity}</span>
                </div>
                <strong>{money(cartUnitPrice(item) * item.quantity)}</strong>
              </div>
            ))
          )}
          <div className="cartSummary inlineSummary">
            <div><span>Subtotal</span><strong>{money(completedOrder?.subtotal ?? total)}</strong></div>
            {(completedOrder?.discount ?? discountTotal) > 0 && <div><span>First order discount</span><strong>-{money(completedOrder?.discount ?? discountTotal)}</strong></div>}
            <div><span>Shipping</span><strong>{Number(completedOrder?.shipping?.amount ?? completedOrder?.shippingTotal ?? shippingCost) === 0 ? "Free" : money(completedOrder?.shipping?.amount ?? completedOrder?.shippingTotal ?? shippingCost)}</strong></div>
            {codCharge > 0 && <div><span>COD charges</span><strong>{money(codCharge)}</strong></div>}
            <div><span>Total</span><strong>{money(completedOrder?.total ?? finalTotal)}</strong></div>
          </div>
        </aside>}
      </div>
    </section>
  );
}

function ReviewWidget() {
  return (
    <div className="reviewWidget">
      <div className="reviewPhotos">
        <img src="https://images.unsplash.com/photo-1523381210434-271e8be1f52b" alt="Customer review" />
        <img src="https://images.unsplash.com/photo-1515886657613-9f3515b0c78f" alt="Customer review" />
      </div>
      <p><strong>Really well made.</strong> The product matched the photos, shipped quickly, and felt premium out of the box.</p>
    </div>
  );
}

function ComponentLoader({ label }) {
  return (
    <section className="componentLoader" aria-live="polite" aria-label={label}>
      <span />
      <strong>{label}</strong>
    </section>
  );
}

function CartPage({ cart, total, shippingCost, codCharge, shippingPending, firstOrderDiscount, onUpdate, onRemove, onViewProduct, onCheckout, onBack }) {
  const discountTotal = getFirstOrderDiscount(firstOrderDiscount, total);
  return (
    <section className="shopSection cartPage">
      <button className="shopLinkButton backButton" type="button" onClick={onBack}>Back to Products</button>
      <div className="cartPageHeader">
        <span className="eyebrow">Shopping cart</span>
        <h1>Your Cart</h1>
      </div>
      {cart.length === 0 ? (
        <div className="cartPageEmpty">
          <ShoppingBag size={38} />
          <h2>Your cart is empty.</h2>
          <button className="heroPrimary" type="button" onClick={onBack}>Shop Products</button>
        </div>
      ) : (
        <div className="cartPageLayout">
          <div className="cartPageItems">
            {cart.map((item) => (
              <div className="cartPageLine" key={item.key}>
                <button className="cartProductImage" type="button" onClick={() => onViewProduct(item.product)}><img src={productImage(item.product)} alt={item.product.name} /></button>
                <div className="cartProductDetails" role="button" tabIndex="0" onClick={() => onViewProduct(item.product)} onKeyDown={(event) => { if (event.key === "Enter") onViewProduct(item.product); }}>
                  <strong>{item.product.name}</strong>
                  <small>{money(cartUnitPrice(item))}{item.variant?.sku ? ` · ${Object.values(item.variant.attributes || {}).join(" / ")}` : ""}</small>
                </div>
                <div className="quantityStepper">
                  <button type="button" disabled={item.quantity <= 1} onClick={() => onUpdate(item.key, Math.max(1, item.quantity - 1))}><Minus size={14} /></button>
                  <span>{item.quantity}</span>
                  <button type="button" onClick={() => onUpdate(item.key, item.quantity + 1)}><Plus size={14} /></button>
                </div>
                <strong>{money(cartUnitPrice(item) * item.quantity)}</strong>
                <button className="removeCartItem" type="button" onClick={() => onRemove(item.key)} aria-label={`Remove ${item.product.name}`}><Trash2 size={17} /> Remove</button>
              </div>
            ))}
          </div>
          <aside className="cartPageSummary">
            <h2>Summary</h2>
            <div className="cartSummary">
              <div><span>Subtotal</span><strong>{money(total)}</strong></div>
              {discountTotal > 0 && <div><span>First order discount</span><strong>-{money(discountTotal)}</strong></div>}
              <div><span>Shipping</span><strong>{shippingPending ? "Enter pincode at checkout" : shippingCost === 0 ? "Free" : money(shippingCost)}</strong></div>
              {codCharge > 0 && <div><span>COD charges</span><strong>{money(codCharge)}</strong></div>}
              <div><span>Total</span><strong>{money(total + shippingCost + codCharge - discountTotal)}</strong></div>
            </div>
            <button className="heroPrimary" type="button" onClick={onCheckout}>Checkout</button>
          </aside>
        </div>
      )}
    </section>
  );
}

function CartDrawer({
  open,
  cart,
  total,
  onClose,
  onUpdate,
  onRemove,
  onViewProduct,
  shippingCost,
  codCharge,
  shippingPending,
  firstOrderDiscount,
  deliveryEstimate,
  onCheckout,
  onViewCart
}) {
  if (!open) return null;
  const discountTotal = getFirstOrderDiscount(firstOrderDiscount, total);

  return (
    <aside className="cartDrawer" aria-label="Shopping cart">
      <div className="cartHeader">
        <h2>Your Cart</h2>
        <button className="iconButton" type="button" onClick={onClose} aria-label="Close cart">
          <X size={18} />
        </button>
      </div>
          <div className="cartItems">
            {cart.length === 0 ? (
              <p className="mutedText">Your cart is empty.</p>
            ) : (
              cart.map((item) => (
                <div className="cartLine" key={item.key}>
                  <button className="cartProductImage" type="button" onClick={() => onViewProduct(item.product)}><img src={productImage(item.product)} alt={item.product.name} /></button>
                  <div className="cartProductDetails" role="button" tabIndex="0" onClick={() => onViewProduct(item.product)} onKeyDown={(event) => { if (event.key === "Enter") onViewProduct(item.product); }}>
                    <strong>{item.product.name}</strong>
                    <small>{money(cartUnitPrice(item))}{item.variant?.sku ? ` · ${Object.values(item.variant.attributes || {}).join(" / ")}` : ""}</small>
                  </div>
                  <div className="quantityStepper">
                    <button type="button" disabled={item.quantity <= 1} onClick={() => onUpdate(item.key, Math.max(1, item.quantity - 1))}><Minus size={14} /></button>
                    <span>{item.quantity}</span>
                    <button type="button" onClick={() => onUpdate(item.key, item.quantity + 1)}><Plus size={14} /></button>
                  </div>
                  <button className="removeCartItem iconOnly" type="button" onClick={() => onRemove(item.key)} aria-label={`Remove ${item.product.name}`}><Trash2 size={17} /></button>
                </div>
              ))
            )}
          </div>
          {cart.length === 0 ? <div className="cartSummary"><div><span>Subtotal</span><strong>{money(0)}</strong></div><div><span>Shipping</span><strong>{money(0)}</strong></div><div><span>Total</span><strong>{money(0)}</strong></div><button className="heroPrimary" type="button" onClick={onClose}>Continue Shopping</button></div> : <div className="cartSummary">
            <div><span>Subtotal</span><strong>{money(total)}</strong></div>
            {discountTotal > 0 && <div><span>First order discount</span><strong>-{money(discountTotal)}</strong></div>}
            <div><span>Shipping</span><strong>{shippingPending ? "Calculated from pincode" : shippingCost === 0 ? "Free" : money(shippingCost)}</strong></div>
            {codCharge > 0 && <div><span>COD charges</span><strong>{money(codCharge)}</strong></div>}
            <div><span>Total</span><strong>{money(total + shippingCost + codCharge - discountTotal)}</strong></div>
            <div className="checkoutTrust">
              <span><ShieldCheck size={15} /> Encrypted checkout</span>
              <span><WalletCards size={15} /> Razorpay supported</span>
            </div>
            <button className="heroPrimary" type="button" onClick={onCheckout}>
              Checkout
            </button>
            <button className="heroSecondary" type="button" onClick={onViewCart}>
              View Cart
            </button>
          </div>}
    </aside>
  );
}

function ContactPage({ details, customer }) {
  const [form, setForm] = useState({ name: customer?.name || "", email: customer?.email || "", mobile: customer?.phone || "", subject: "", message: "" });
  const [status, setStatus] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const submit = async (event) => { event.preventDefault(); setSubmitting(true); setStatus(""); try { const result = await api.submitContactMessage(form); setStatus(result.message); setForm((current) => ({ ...current, subject: "", message: "" })); } catch (error) { setStatus(error.message); } finally { setSubmitting(false); } };
  const address = [details.address, details.city, details.state, details.pincode].filter(Boolean).join(", ");
  return <section className="contactPage shopSection">
    <header className="contactHero"><span className="eyebrow">We’re here to help</span><h1>Contact Us</h1><p>Questions about a product, an order, or shopping with us? Send a message and our team will get back to you.</p></header>
    <div className="contactLayout">
      <aside className="contactDetailsCard">
        <span className="eyebrow">Store details</span><h2>Let’s start a conversation</h2>
        {address && <div className="contactDetail"><MapPin size={21} /><span><strong>Visit us</strong><small>{address}</small></span></div>}
        {details.email && <a className="contactDetail" href={`mailto:${details.email}`}><Mail size={21} /><span><strong>Email</strong><small>{details.email}</small></span></a>}
        {(details.mobile || details.phone) && <a className="contactDetail" href={`tel:${details.mobile || details.phone}`}><Phone size={21} /><span><strong>Call us</strong><small>{[details.mobile, details.phone].filter(Boolean).join(" / ")}</small></span></a>}
        {details.googleMapUrl && <a className="heroSecondary contactMapLink" href={details.googleMapUrl} target="_blank" rel="noreferrer"><MapPin size={17} /> Open in Google Maps</a>}
      </aside>
      <form className="contactForm" onSubmit={submit}><div><span className="eyebrow">Send a message</span><h2>How can we help?</h2></div><div className="formGrid"><label><span>Name</span><input required value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} /></label><label><span>Email</span><input type="email" required value={form.email} onChange={(event) => setForm({ ...form, email: event.target.value })} /></label><label><span>Mobile</span><input value={form.mobile} onChange={(event) => setForm({ ...form, mobile: event.target.value })} /></label><label><span>Subject</span><input required value={form.subject} onChange={(event) => setForm({ ...form, subject: event.target.value })} /></label></div><label><span>Message</span><textarea rows="7" required value={form.message} onChange={(event) => setForm({ ...form, message: event.target.value })} placeholder="Tell us how we can help..." /></label>{status && <p className="authStatus" role="status">{status}</p>}<button className="heroPrimary" disabled={submitting}><Send size={17} /> {submitting ? "Sending…" : "Send Message"}</button></form>
    </div>
    {details.googleMapUrl && <div className="contactMapPanel"><div><span className="eyebrow">Find us</span><h2>Our location</h2><p>{address}</p></div><a href={details.googleMapUrl} target="_blank" rel="noreferrer">View location on Google Maps <ChevronRight size={16} /></a></div>}
  </section>;
}

function ShopFooter({ settings = {}, paymentMethods = [], onNavigate }) {
  const footerPages = settings.pages?.filter((page) => page.isActive && ["footer", "both"].includes(page.menu)) || [];
  const design = resolveFooterDesign(settings.footerDesign);
  const acceptsOnline = paymentMethods.some(({ type }) => type === "razorpay" || type === "payu");
  const acceptsCash = paymentMethods.some(({ type }) => type === "cod");
  const paymentBadges = [...new Set((design.paymentLabels || []).flatMap(value => {
    const label = value.trim();
    switch (label.toLowerCase()) {
      case "cards": return acceptsOnline ? ["Visa", "Mastercard"] : [];
      case "visa":
      case "mastercard":
      case "upi": return acceptsOnline ? [label] : [];
      case "cod":
      case "cash on delivery": return acceptsCash ? ["COD"] : [];
      default: return label ? [label] : [];
    }
  }))];
  const footerColumns = resolveFooterColumns(settings.footerColumns, settings);
  const usableLinks = links => (links || []).filter(link=>link.label?.trim() && /^(https?:\/\/|\/|#|mailto:|tel:)/i.test(link.url || ""));
  const followLink = event => {
    if (!onNavigate || event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    const link = event.target.closest("a");
    if (!link || link.target === "_blank" || !link.getAttribute("href")?.startsWith("/")) return;
    const url = new URL(link.href, window.location.origin);
    if (url.origin !== window.location.origin) return;
    event.preventDefault();
    onNavigate(`${url.pathname}${url.search}${url.hash}`);
  };
  const trustIcons = [ShieldCheck,PackageCheck,Truck,Store,MessageCircle];
  const logo = settings.footerLogoUrl || settings.logoUrl;
  return <footer className="shopFooter marketplaceFooter" id="support" onClick={followLink} style={{"--footer-background":design.backgroundColor,"--footer-accent":design.accentColor}}>
    {design.showTrustStrip && design.trustLabels?.some(label=>label.trim()) && <div className="footerTrustStrip">{design.trustLabels.filter(label=>label.trim()).map((label,index)=>{const Icon=trustIcons[index%trustIcons.length];return <div key={index}><Icon size={20}/><strong>{label}</strong></div>;})}</div>}
    <div className="footerContentWrap">
      <div className="footerMain" style={{"--footer-menu-count":Math.max(1,footerColumns.length - 1)}}>

        {footerColumns.map((column,index)=>column.type === "brand" ? <div className="footerBrand" key={column._id || index}><a className="footerBrandHome" href="/">{logo ? <img src={logo} alt={settings.shopName || "HRSBasket"}/> : <strong className="footerLogoText">{settings.shopName || "HRSBasket"}</strong>}</a><h3>{column.title || "About us"}</h3><p>{column.text || design.description}</p>{settings.address && <p>{settings.address}</p>}<div className="footerContactLinks">{settings.email && <a href={`mailto:${settings.email}`}>{settings.email}</a>}{settings.phone && <a href={`tel:${settings.phone}`}>{settings.phone}</a>}</div>
          {usableLinks(design.appLinks).length>0 && <div className="footerAppLinks"><h3>Download app</h3>{usableLinks(design.appLinks).map((link,index)=><a key={index} href={link.url} target="_blank" rel="noreferrer">{link.label}</a>)}</div>}
          {usableLinks(design.socialLinks).length>0 && <div><h3>Follow us</h3><div className="footerSocials">{usableLinks(design.socialLinks).map((link,index)=><a key={index} href={link.url} target="_blank" rel="noreferrer">{link.label}</a>)}</div></div>}
        </div> : <div className="footerMenuColumn" key={column._id || index}><h3>{column.title || "Menu"}</h3>{column.type === "text" && <div dangerouslySetInnerHTML={{__html:column.text}}/>}{column.type === "links" && usableLinks(column.links).filter(link=>!/(?:^|[\/#])partner(?:[/?#]|$)/i.test(link.url)).map((link,index)=><a key={index} href={cleanStorefrontUrl(link.url)}>{link.label}</a>)}{column.type === "pages" && (column.pageIds || []).map(id=>footerPages.find(page=>String(page._id || page.slug)===String(id))).filter(Boolean).map(page=><a key={page._id || page.slug} href={`/page/${page.slug}`}>{page.title}</a>)}</div>)}
      </div>
      {usableLinks(design.legalLinks).length>0 && <nav className="footerLegalLinks" aria-label="Footer legal links">{usableLinks(design.legalLinks).map((link,index)=><a key={index} href={cleanStorefrontUrl(link.url)}>{link.label}</a>)}</nav>}
    </div>
    <div className="footerBottom">
      <small>{settings.copyrightText || "Copyright 2026 HRSBasket. All rights reserved."}</small>
      {paymentBadges.length > 0 && (
        <div className="footerPaymentBadges">
          <strong>We accept</strong>
          {paymentBadges.map(label => (
            <span key={label} data-brand={label.toLowerCase()} aria-label={label === "COD" ? "Cash on delivery" : undefined}>{label}</span>
          ))}
        </div>
      )}
    </div>
  </footer>;
}
