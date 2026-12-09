import { portalLocation, navigatePortalPath } from "../utils/portalRoutes.js";
import MobileBottomNav from "../components/MobileBottomNav.jsx";
import ProfileSettings from "../components/ProfileSettings.jsx";
import useOrderActivity from "../hooks/useOrderActivity.js";
import NewOrderNotice from "../components/NewOrderNotice.jsx";
import DashboardAnnouncements from "../components/DashboardAnnouncements.jsx";
import ChangePasswordForm from "../components/ChangePasswordForm.jsx";
import { useState, useEffect, useRef } from "react";
import { api, resellerAuthStore } from "../services/api.js";
import { resellerViewFromHash, resellerLocationRoute, resellerRoutes, strongPasswordPattern } from "../components/reseller/portalUtils.js";
import { Home, ShoppingBag, Share2, ShoppingCart, RotateCcw, PackageCheck, WalletCards, Gift, TrendingUp, Tag, Heart, BarChart3, Bell, CircleHelp, User, Settings, IndianRupee, Megaphone, FileCheck2 } from "lucide-react";
import "../styles/reseller-dashboard.css";
import ResellerQuickRegistration from "../components/reseller/ResellerQuickRegistration.jsx";
import ResellerLogin from "../components/reseller/ResellerLogin.jsx";
import ResellerSidebar from "../components/reseller/ResellerSidebar.jsx";
import ResellerTopbar from "../components/reseller/ResellerTopbar.jsx";
import DashboardOverview from "../components/reseller/DashboardOverview.jsx";
import ResellerCatalog from "../components/reseller/ResellerCatalog.jsx";
import ResellerMarginFlow from "../components/reseller/ResellerMarginFlow.jsx";
import ResellerLinks from "../components/reseller/ResellerLinks.jsx";
import ResellerOrders from "../components/reseller/ResellerOrders.jsx";
import ResellerInsights from "../components/reseller/ResellerInsights.jsx";
import ResellerSupport from "../components/reseller/ResellerSupport.jsx";
import ResellerExtras from "../components/reseller/ResellerExtras.jsx";
import ResellerEarningsPage from "../components/reseller/ResellerEarningsPage.jsx";
import SellerWalletRepayment from "../components/SellerWalletRepayment.jsx";
import { readPayuReturn } from "../utils/payuCheckout.js";
import ResellerPayoutPage from "../components/reseller/ResellerPayoutPage.jsx";
import ResellerBankProfile from "../components/reseller/ResellerBankProfile.jsx";
import ResellerKyc from "../components/reseller/ResellerKyc.jsx";
export default function ResellerPortal({ onBack, announcementContent, settings = {} }) {
  const branding = settings;
  const [menuOpen, setMenuOpen] = useState(false);
  useEffect(() => {
    if (!menuOpen) return;
    const drawer = document.getElementById("reseller-navigation");
    drawer?.querySelector("button")?.focus();
    const close = (event) => {
      if (event.key === "Escape") { setMenuOpen(false); document.querySelector(".resellerMenuButton")?.focus(); }
      if (event.key === "Tab") {
        const buttons = drawer?.querySelectorAll("button, a[href], input, select, textarea");
        const first = buttons?.[0]; const last = buttons?.[buttons.length - 1];
        if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last?.focus(); }
        else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first?.focus(); }
      }
    };
    const resize = () => { if (window.innerWidth > 760) setMenuOpen(false); };
    document.addEventListener("keydown", close); window.addEventListener("resize", resize);
    const previous = document.body.style.overflow; document.body.style.overflow = "hidden";
    return () => { document.removeEventListener("keydown", close); window.removeEventListener("resize", resize); document.body.style.overflow = previous; };
  }, [menuOpen]);
  const [account, setAccount] = useState(null);
  const orderActivity = useOrderActivity(account && resellerAuthStore.token ? `reseller:${account._id}` : null, api.resellerOrderActivity);
  const [dashboard, setDashboard] = useState(null);
  const [products, setProducts] = useState([]);
  const [links, setLinks] = useState([]);
  const [orders, setOrders] = useState([]);
  const [legacyWalletReturn] = useState(() => Boolean(readPayuReturn()));
  const [wallet, setWallet] = useState({ balance: 0, totalCredited: 0, transactions: [], bankDetails: null });
  const [withdrawals, setWithdrawals] = useState([]);
  const [margins, setMargins] = useState({});
  const [view, setViewState] = useState(() => resellerViewFromHash());
  useEffect(() => {
    if (!account) return;
    let live = true;
    const refresh = async () => {
      try {
        const sales = await api.resellerOrders();
        if (!live) return;
        setOrders(sales);
        const summary = await api.resellerDashboard();
        if (!live) return;
        setDashboard(summary);
        const walletData = await api.resellerWallet();
        if (live) setWallet(walletData);
      } catch { /* Keep the last successful data and retry on the next activity poll. */ }
    };
    refresh();
    return () => { live = false; };
  }, [account?._id, orderActivity, view]);
  const [addStep, setAddStep] = useState(1);
  const [selectedProduct, setSelectedProduct] = useState(null);
  const [createdLink, setCreatedLink] = useState(null);
  const [accessMode, setAccessMode] = useState("login");
  const [accessForm, setAccessForm] = useState({ name: "", email: "", password: "", confirmPassword: "" });
  const [accessBusy, setAccessBusy] = useState(false);
  const [showAccessPassword, setShowAccessPassword] = useState(false);
  const [quickForm, setQuickForm] = useState({ fullName: "", mobile: "", email: "", password: "", confirmPassword: "", businessName: "", businessType: "", city: "", address: "", gstStatus: "gst", gstin: "", gstState: "", gstCertificate: "", taxVerificationToken: "", termsAccepted: false });
  const [quickRegistrationResult, setQuickRegistrationResult] = useState(null);
  const [quickGstVerification, setQuickGstVerification] = useState({ busy: false, status: "", message: "" });
  const [quickCertificate, setQuickCertificate] = useState({ busy: false, name: "", error: "" });
  const [portalRoute, setPortalRoute] = useState(() => resellerLocationRoute().split("?")[0]);
  const portalRouteRef = useRef(portalRoute);
  const registrationRoute = portalRoute === "/reseller/register";
  useEffect(() => {
    const sync = () => {
      const route = resellerLocationRoute().split("?")[0];
      setMenuOpen(false);
      setPortalRoute(route);
      setViewState(resellerViewFromHash(route));
      if (route === "/reseller/margin" && portalRouteRef.current.startsWith("/reseller/margin/product/")) {
        setSelectedProduct(null);
        setAddStep(1);
      } else if (route.startsWith("/reseller/margin/product/")) {
        setAddStep(2);
      }
      portalRouteRef.current = route;
    };
    window.addEventListener("hashchange", sync);
    window.addEventListener("popstate", sync);
    return () => { window.removeEventListener("hashchange", sync); window.removeEventListener("popstate", sync); };
  }, []);
  useEffect(() => {
    const productId = portalRoute.match(/^\/reseller\/margin\/product\/([^/]+)$/)?.[1];
    if (!productId) return;
    const product = products.find((item) => String(item._id) === productId);
    if (product && String(selectedProduct?._id) !== productId) {
      setSelectedProduct(product);
      setAddStep(2);
    }
  }, [portalRoute, products, selectedProduct]);
  useEffect(() => { if (!resellerAuthStore.token) setAccessMode(registrationRoute ? "signup" : "login"); }, [registrationRoute]);
  const [status, setStatus] = useState("");
  const [loading, setLoading] = useState(true);
  const setView = (nextView) => {
    const next = resellerRoutes[nextView] ? nextView : "dashboard";
    setMenuOpen(false);
    setViewState(next);
    const nextHash = `/reseller/${resellerRoutes[next]}`;
    if (portalLocation() !== nextHash) navigatePortalPath(nextHash);
  };
  const load = async () => {
    if (!resellerAuthStore.token) { setLoading(false); return; }
    try {
      const me = await api.resellerMe(); setAccount(me);
      const [summary, catalog, shared, sales, walletData, withdrawalRows] = await Promise.all([api.resellerDashboard(), api.resellerProducts(), api.resellerLinks(), api.resellerOrders(), api.resellerWallet(), api.resellerWithdrawals()]);
      setDashboard(summary); setProducts(catalog); setLinks(shared); setOrders(sales); setWallet(walletData); setWithdrawals(withdrawalRows);
    } catch (error) {
      if (error.status === 401) {
        resellerAuthStore.clear();
        setAccount(null);
        setAccessMode("login");
        setStatus("Your session expired or is unavailable. Please sign in again.");
      } else if (!/reseller account/i.test(error.message)) setStatus(error.message);
    }
    finally { setLoading(false); }
  };
  const logout = () => {
    setMenuOpen(false);
    resellerAuthStore.clear();
    setAccount(null);
    setDashboard(null);
    setProducts([]);
    setLinks([]);
    setOrders([]);
    setStatus("");
    navigatePortalPath("/reseller/register");
    setPortalRoute("/reseller/register");
    setAccessMode("signup");
  };
  useEffect(() => { load(); }, []);
  useEffect(() => { if (account && ["/reseller", "/reseller/"].includes(portalLocation())) setView("dashboard"); }, [account?._id]);
  const generate = async (product) => { try { const result = await api.createResellerLink({ productId: product._id, margin: Number(margins[product._id] || 0) }); setLinks((current) => [result, ...current.filter((item) => item._id !== result._id)]); setCreatedLink(result); setAddStep(3); setStatus("Selling link generated."); } catch (error) { setStatus(error.message); } };
  const copy = async (url) => { try { await navigator.clipboard.writeText(url); setStatus("Link copied."); } catch { setStatus("Unable to copy automatically. Select and copy the displayed link."); } };
  const submitAccess = async (event) => {
    event.preventDefault(); setStatus("");
    setAccessBusy(true);
    try {
      const result = await api.resellerLogin({ identifier: accessForm.email, password: accessForm.password });
      resellerAuthStore.token = result.token;
      setLoading(true); await load();
    } catch (error) { setStatus(error.message); setLoading(false); }
    finally { setAccessBusy(false); }
  };
  const submitQuickRegistration = async (event) => {
    event.preventDefault(); setStatus("");
    if (!strongPasswordPattern.test(quickForm.password)) { setStatus("Use at least 8 characters with uppercase, lowercase, number, and special character."); return; }
    if (quickForm.password !== quickForm.confirmPassword) { setStatus("Password and confirm password do not match."); return; }
    setAccessBusy(true);
    try {
      const result = await api.resellerQuickRegister(quickForm);
      resellerAuthStore.token = result.token;
      setQuickRegistrationResult(result);
    } catch (error) { setStatus(error.message); }
    finally { setAccessBusy(false); }
  };
  const verifyQuickGstin = async () => {
    setQuickGstVerification({ busy: true, status: "", message: "Verifying with GST service…" });
    try {
      const result = await api.verifySellerTaxIdentifier({ kind: "gstin", value: quickForm.gstin });
      const details = result?.data || result?.result || result || {};
      const taxpayer = details?.taxpayerInfo || details?.taxpayer_info || details?.gstinDetails || details;
      const legalName = result?.legalName || taxpayer?.legalName || taxpayer?.legal_name || taxpayer?.legal_name_of_business || taxpayer?.lgnm || "";
      const tradeName = result?.tradeName || taxpayer?.tradeName || taxpayer?.trade_name || taxpayer?.tradeNam || taxpayer?.trade_name_of_business || "";
      const gstState = result?.state || result?.gstState || taxpayer?.state || taxpayer?.stateName || taxpayer?.state_name || taxpayer?.gstState || taxpayer?.pradr?.addr?.stcd || taxpayer?.address?.state || "";
      const businessName = tradeName || legalName;
      setQuickForm(current => ({ ...current, businessName: businessName || current.businessName, gstState, taxVerificationToken: result.verificationToken || "" }));
      setQuickGstVerification({ busy: false, status: businessName && gstState ? "success" : "warning", message: result.verificationMode === "manual" ? "GSTIN format verified. Business details will also be reviewed by the administrator." : businessName && gstState ? "GSTIN verified successfully." : "GSTIN verified, but business details were not returned by the service." });
    } catch (error) { setQuickGstVerification({ busy: false, status: "error", message: error.message }); }
  };
  if (loading) return <main className="resellerAccessPage" ><span className="storefrontLoadingSpinner" /><p>Loading reseller workspace…</p></main>;
  if ((!resellerAuthStore.token || quickRegistrationResult) && registrationRoute) return <ResellerQuickRegistration setPortalRoute={setPortalRoute} branding={branding} status={status} submitQuickRegistration={submitQuickRegistration} quickForm={quickForm} setQuickForm={setQuickForm} showAccessPassword={showAccessPassword} setShowAccessPassword={setShowAccessPassword} setQuickGstVerification={setQuickGstVerification} quickGstVerification={quickGstVerification} verifyQuickGstin={verifyQuickGstin} quickCertificate={quickCertificate} setQuickCertificate={setQuickCertificate} accessBusy={accessBusy} registrationResult={quickRegistrationResult} onLogin={() => { resellerAuthStore.clear(); setQuickRegistrationResult(null); navigatePortalPath("/reseller"); setPortalRoute("/reseller"); setAccessMode("login"); }} />;
  if (!resellerAuthStore.token) return <ResellerLogin branding={branding} onBack={onBack} accessMode={accessMode} status={status} submitAccess={submitAccess} accessForm={accessForm} setAccessForm={setAccessForm} showAccessPassword={showAccessPassword} setShowAccessPassword={setShowAccessPassword} accessBusy={accessBusy} setPortalRoute={setPortalRoute} setStatus={setStatus} onForgot={() => { setAccessMode("forgot"); setStatus(""); }} onResetDone={() => { setAccessMode("login"); setStatus("Password reset successfully. Sign in with your new password."); }} onForgotBack={() => { setAccessMode("login"); setStatus(""); }} />;
  if (!account) return <main className="resellerAccessPage"><p role="alert">{status || "Unable to load your reseller account."}</p><button type="button" onClick={load}>Try again</button><button type="button" onClick={logout}>Sign out</button></main>;
  const navItems = [
    ["dashboard", "Dashboard", Home],
    ["add", "Set Margin", IndianRupee],
    ["products", "My Products", ShoppingBag], ["links", "Share & Earn", Share2],
    ["orders", "My Orders", ShoppingCart], ["returns", "Returns / RTO", RotateCcw], ["earnings", "My Earnings", PackageCheck],
    ["payouts", "Wallet / Withdraw", WalletCards], ["referrals", "Referral & Rewards", Gift], ["performance", "My Performance", TrendingUp],
    ["offers", "Offers & Promotions", Tag], ["wishlist", "Wishlist", Heart], ["reports", "Reports", BarChart3],
    ["notifications", "Notifications", Bell], ["support", "Help & Support", CircleHelp], ["profile", "My Profile", User], ["kyc", "KYC Verification", FileCheck2], ["password", "Change Password", Settings],
    ["marketing", "Marketing Tools", Megaphone]
  ];
  const catalogLinks = links.filter((link, index, all) => all.findIndex((item) => String(item.product?._id || item.product) === String(link.product?._id || link.product)) === index);
  const chosenMargin = Number(selectedProduct ? margins[selectedProduct._id] || 0 : 0);
  const chosenBase = Number(selectedProduct?.resellerPricing?.basePrice || 0);
  const sellingUrl = createdLink ? createdLink.url || `${window.location.origin}/#/resell/${createdLink.code}` : "";
  const openAddFlow = () => { setSelectedProduct(null); setCreatedLink(null); setAddStep(1); setView("add"); setStatus(""); };
  const selectMarginProduct = (product) => {
    setSelectedProduct(product);
    setMargins((current) => ({ ...current, [product._id]: current[product._id] || Math.min(100, Number(product.resellerPricing?.maximumMargin || 0)) }));
    setAddStep(2);
    setViewState("add");
    navigatePortalPath(`/reseller/margin/product/${encodeURIComponent(product._id)}`);
  };
  const backToMarginProducts = () => {
    setSelectedProduct(null);
    setAddStep(1);
    navigatePortalPath("/reseller/margin");
  };
  const title = view === "dashboard" ? "Reseller Dashboard" : view === "add" ? (addStep === 1 ? "Select a Product" : addStep === 2 ? "Set Your Margin" : "Preview & Share") : navItems.find(([key]) => key === view)?.[1] || "Reseller Dashboard";
  return <main className="resellerWorkspace">
    <MobileBottomNav label="Reseller" active={view} items={[
      { id: "dashboard", label: "Home", icon: "home" },
      { id: "orders", label: "Orders", icon: "orders", badge: orderActivity.pendingCount },
      { id: "products", label: "Products", icon: "products" },
      { id: "payouts", label: "Wallet", icon: "payouts" },
      { id: "more", label: "More", icon: "more", current: menuOpen || !["dashboard", "orders", "products", "payouts"].includes(view) }
    ]} onSelect={(id) => { if (id === "more") setMenuOpen(true); else { setView(id); setMenuOpen(false); } }} />
    {menuOpen && <button className="resellerMenuBackdrop" aria-label="Close navigation" onClick={() => setMenuOpen(false)} />}
    <ResellerSidebar pendingOrderCount={orderActivity.pendingCount} menuOpen={menuOpen} setMenuOpen={setMenuOpen} branding={branding} navItems={navItems} view={view} openAddFlow={openAddFlow} setView={setView} orders={orders} onBack={onBack} logout={logout} />
    <section className="resellerWorkspaceBody" inert={menuOpen ? true : undefined}>
      <ResellerTopbar branding={branding} openAddFlow={openAddFlow} menuOpen={menuOpen} setMenuOpen={setMenuOpen} view={view} account={account} title={announcementContent ? "Announcements" : title} setView={setView} logout={logout} />
      <div className="resellerWorkspaceContent">
        {status && <p className="resellerWorkspaceNotice" role="status">{status}</p>}
        {announcementContent || <>
        {view === "dashboard" && <NewOrderNotice activity={orderActivity} onOpen={() => setView("orders")} />}{view === "dashboard" && <DashboardAnnouncements announcements={branding.announcements} audience="reseller" show="text" />}{view === "dashboard" && <DashboardOverview account={account} dashboard={dashboard} orders={orders} wallet={wallet} withdrawals={withdrawals} products={products} links={links} navigate={(next) => next === "add" ? openAddFlow() : setView(next)} />}{view === "dashboard" && <DashboardAnnouncements announcements={branding.announcements} audience="reseller" show="media" />}
        {view === "products" && <ResellerCatalog openAddFlow={openAddFlow} catalogLinks={catalogLinks} products={products} setSelectedProduct={setSelectedProduct} setMargins={setMargins} margins={margins} setAddStep={setAddStep} setView={setView} setCreatedLink={setCreatedLink} />}
        {view === "add" && <ResellerMarginFlow title={title} addStep={addStep} products={products} selectMarginProduct={selectMarginProduct} selectedProduct={selectedProduct} chosenBase={chosenBase} setMargins={setMargins} margins={margins} chosenMargin={chosenMargin} onBackToProducts={backToMarginProducts} generate={generate} createdLink={createdLink} sellingUrl={sellingUrl} copy={copy} setStatus={setStatus} setView={setView} />}
        {view === "links" && <ResellerLinks openAddFlow={openAddFlow} links={links} copy={copy} />}
        {["orders", "returns"].includes(view) && <ResellerOrders key={view} orders={orders} returnsOnly={view === "returns"} onSupport={() => setView("support")} />}
        {["performance", "reports"].includes(view) && <ResellerInsights orders={orders} links={links} reports={view === "reports"} />}
        {view === "password" && <ChangePasswordForm onSave={api.changeResellerPassword} />}
        {view === "support" && <ResellerSupport />}
        {["referrals", "offers", "wishlist", "notifications", "settings", "marketing"].includes(view) && <ResellerExtras key={`${account._id}-${view}`} view={view} account={account} products={products} orders={orders} withdrawals={withdrawals} links={links} navigate={setView} onSelect={selectMarginProduct} copy={copy} />}
        {view === "earnings" && <>
          <ResellerEarningsPage wallet={wallet} orders={orders} />
          {legacyWalletReturn && <SellerWalletRepayment role="reseller" wallet={wallet} onPaid={load} hideTrigger />}
        </>}
        {view === "payouts" && <ResellerPayoutPage wallet={wallet} withdrawals={withdrawals} onChanged={load} setStatus={setStatus} onProfile={() => setView("profile")} />}
        {view === "profile" && <ProfileSettings role="reseller"><ResellerBankProfile account={account} onSaved={(updated) => { setAccount(updated); load(); }} setStatus={setStatus} /></ProfileSettings>}
        {view === "kyc" && <ResellerKyc account={account} onSaved={(updated) => { setAccount(updated); load(); }} setStatus={setStatus} />}
        </>}
      </div>
    </section>
  </main>;
}
