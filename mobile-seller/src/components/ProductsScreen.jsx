import { Ionicons } from "@expo/vector-icons";
import { useEffect, useState } from "react";
import { Image, Linking, Pressable, StyleSheet, View, useWindowDimensions } from "react-native";
import { Text } from "@/components/Typography";
import { Button, DataRow, EmptyState, Field, Notice, SelectMenu } from "@/components/Ui";
import { formatMoney, productThumbnail, publicUrl, shareProductImage } from "@/lib/api";
import { colors, portalPanel, resellerPalette, taskTones } from "@/theme";
import ProductEditorScreen from "@/screens/ProductEditorScreen";

const filters = [["all", "All products"], ["approved", "Approved"], ["active", "Active"], ["low-stock", "Low stock"], ["out-of-stock", "Out of stock"]];
const productFilterIcons = { all: "layers-outline", approved: "shield-checkmark-outline", active: "eye-outline", "low-stock": "warning-outline", "out-of-stock": "close-circle-outline" };
const productFilterTones = { all: taskTones.violet, approved: taskTones.emerald, active: taskTones.blue, "low-stock": taskTones.amber, "out-of-stock": taskTones.red };
const stockValue = product => Number(product.stock || 0);
const matchesFilter = (product, filter) => {
  if (filter === "approved") return product.approvalStatus === "approved";
  if (filter === "active") return product.status === "active" && product.sellerEnabled !== false;
  if (filter === "low-stock") return product.isStockManageable && stockValue(product) > 0 && stockValue(product) <= Number(product.lowStockThreshold || 5);
  if (filter === "out-of-stock") return product.isStockManageable && stockValue(product) <= 0;
  return true;
};

const approvalLabel = product => String(product.approvalStatus || "Pending").replaceAll("_", " ");
const categoriesLabel = (product, categories) => {
  const category = product.category?._id ? product.category : categories.find(item => String(item._id) === String(product.category));
  const parent = category?.parent?.name || category?.parent?.title || categories.find(item => String(item._id) === String(category?.parent?._id || category?.parent))?.name;
  return [parent, category?.name].filter(Boolean).join(" / ") || "—";
};

function ProductImage({ source, style }) {
  const [failed, setFailed] = useState(false);
  return source && !failed
    ? <Image source={{ uri: /^data:/i.test(source) ? source : publicUrl(source) }} style={style} resizeMode="contain" onError={() => setFailed(true)} />
    : <View style={[style, styles.imageFallback]}><Ionicons name="image-outline" size={23} color={colors.navIcon} /><Text style={styles.small}>No image</Text></View>;
}

function Approval({ product }) {
  const rejected = String(product.approvalStatus).startsWith("rejected");
  const tone = product.approvalStatus === "approved" ? styles.approved : rejected ? styles.rejected : styles.pending;
  return <Text style={[styles.badge, tone]}>{approvalLabel(product)}</Text>;
}

function ListingAction({ label, onPress, disabled, accessibilityLabel, visibility }) {
  return <Pressable accessibilityRole="button" accessibilityLabel={accessibilityLabel || label} accessibilityState={{ disabled }} disabled={disabled} onPress={onPress} style={[styles.listAction, visibility === true && styles.active, visibility === false && styles.inactive, disabled && styles.disabled]}>
    <Text style={[styles.actionText, visibility === true && styles.approvedText]}>{label}</Text>
  </Pressable>;
}

function ProductFact({ label, icon, tone, children }) {
  return <View style={[styles.fact, styles.listingFact, { backgroundColor: tone.backgroundColor }]}>
    <View style={styles.factLabel}>
      <Ionicons name={icon} size={15} color={tone.color} />
      <Text style={[styles.small, { color: tone.color }]}>{label}</Text>
    </View>
    {children}
  </View>;
}

const stockAppearance = product => matchesFilter(product, "out-of-stock") ? taskTones.red
    : matchesFilter(product, "low-stock") ? taskTones.amber : taskTones.blue;

function SellerProductCard({ product, categories, busy, onView, onEdit, onToggle }) {
  const enabled = product.sellerEnabled !== false;
  const stockTone = stockAppearance(product);
  return <View style={styles.product}>
    <View style={styles.productTop}>
      <ProductImage key={product.mainImage} source={shareProductImage(product)} style={styles.thumbnail} />
      <View style={styles.flex}>
        <Text style={styles.productName}>{product.name}</Text>
        <Text style={styles.small}>SKU {product.sku || "—"}</Text>
        <Text style={styles.small}>{categoriesLabel(product, categories)}</Text>
      </View>
    </View>
    <View style={styles.facts}>
      <ProductFact label="Stock" icon="cube-outline" tone={stockTone}>
        <Text style={[styles.strong, { color: stockTone.color }]}>{product.isStockManageable ? product.stock ?? 0 : "Not managed"}</Text>
      </ProductFact>
      <ProductFact label="Price" icon="pricetag-outline" tone={taskTones.emerald}>
        <Text style={[styles.price, { color: taskTones.emerald.color }]}>{formatMoney(product.offerPrice || product.price)}</Text>
      </ProductFact>
      <ProductFact label="Approval" icon="shield-checkmark-outline" tone={taskTones.violet}>
        <Approval product={product} />
      </ProductFact>
    </View>
    {!!product.approvalNote && <Text style={styles.approvalNote}>{product.approvalNote}</Text>}
    <View style={styles.actions}>
      <ListingAction label={enabled ? "Active" : "Inactive"} accessibilityLabel={`Store visibility, ${enabled ? "active. Pause listing" : "inactive. Enable listing"}`} visibility={enabled} onPress={() => onToggle(product._id, !enabled)} disabled={busy} />
      <View style={styles.actions}>
        <ListingAction label="View" accessibilityLabel={`View ${product.name}`} onPress={onView} />
        <ListingAction label="Edit" accessibilityLabel={`Edit ${product.name}`} onPress={onEdit} disabled={busy} />
      </View>
    </View>
  </View>;
}

const columns = [
  ["Image", 65], ["Product / SKU", 1.7], ["Category / Subcategory", 1.3],
  ["Stock", 0.7], ["Price", 0.85], ["Approval", 1], ["Visibility", 86], ["Action", 139],
];
const cellWidth = width => width < 2 ? { flex: width, minWidth: 0 } : { width };

function SellerProductTable({ products, categories, busy, onView, onEdit, onToggle }) {
  return <View style={styles.table}>
    <View style={[styles.tableRow, styles.tableHeader]}>
      {columns.map(([label, width]) => <Text key={label} style={[styles.strong, cellWidth(width)]}>{label}</Text>)}
    </View>
    {products.map(product => {
      const enabled = product.sellerEnabled !== false;
      return <View key={product._id} style={styles.tableRow}>
        <View style={cellWidth(65)}><ProductImage key={product.mainImage} source={shareProductImage(product)} style={styles.thumbnail} /></View>
        <View style={cellWidth(1.7)}><Text style={styles.productName}>{product.name}</Text><Text style={styles.small}>SKU {product.sku || "—"}</Text></View>
        <Text style={[styles.small, cellWidth(1.3)]}>{categoriesLabel(product, categories)}</Text>
        <Text style={[styles.strong, cellWidth(0.7), { color: stockAppearance(product).color }]}>{product.isStockManageable ? product.stock ?? 0 : "Not managed"}</Text>
        <Text style={[styles.price, cellWidth(0.85)]}>{formatMoney(product.offerPrice || product.price)}</Text>
        <View style={cellWidth(1)}><Approval product={product} />{!!product.approvalNote && <Text style={styles.approvalNote}>{product.approvalNote}</Text>}</View>
        <View style={cellWidth(86)}><ListingAction label={enabled ? "Active" : "Inactive"} visibility={enabled} accessibilityLabel={`Store visibility for ${product.name}, ${enabled ? "active. Pause listing" : "inactive. Enable listing"}`} onPress={() => onToggle(product._id, !enabled)} disabled={busy} /></View>
        <View style={[styles.actions, cellWidth(139)]}>
          <ListingAction label="View" accessibilityLabel={`View ${product.name}`} onPress={() => onView(product._id)} />
          <ListingAction label="Edit" accessibilityLabel={`Edit ${product.name}`} onPress={() => onEdit(product._id)} disabled={busy} />
        </View>
      </View>;
    })}
  </View>;
}

function SellerProductDetails({ product, categories, busy, onBack, onEdit, onEngagement }) {
  const [reelError, setReelError] = useState("");
  const images = [...new Set((product.media || []).filter(item => item.type === "image" && item.url).map(item => item.url))];
  const dimensions = [["Length", product.length], ["Width", product.breadth], ["Height", product.height]];
  const details = [
    ["SKU", product.sku], ["Category", categoriesLabel(product, categories)],
    ["HSN code", product.hsnCode], ["Brand / Manufacturer", product.manufacturerBrand],
    ["Price", formatMoney(product.price)], ["Offer price", formatMoney(product.offerPrice || product.price)],
    ["Tax", product.taxCategory?.name ? `${product.taxCategory.name} (${product.taxCategory.rate}%)` : "None"],
    ["Stock", product.isStockManageable ? product.stock ?? 0 : "Not managed", stockAppearance(product)],
    ["Actual weight", product.actualWeight && `${product.actualWeight} ${product.weightUnit || "kg"}`],
    ["Volumetric weight", product.volumetricWeight && `${product.volumetricWeight} kg`],
    ...dimensions.map(([label, value]) => [label, value && `${value} ${product.dimensionUnit || "cm"}`]),
    ["Warranty", product.warranty], ["Approval", approvalLabel(product)],
    ["Store visibility", product.sellerEnabled !== false ? "Enabled" : "Disabled", product.sellerEnabled !== false ? taskTones.emerald : taskTones.red],
  ].filter(([, value]) => value != null && value !== "");
  return <View style={styles.stack}>
    <View style={styles.actions}>
      <ListingAction label="← Back to products" onPress={onBack} />
      <ListingAction label="Edit product" onPress={onEdit} disabled={busy} />
      <ListingAction label="Engagement" onPress={onEngagement} />
    </View>
    <View style={styles.panel}>
      <Text style={styles.small}>Product details</Text>
      <Text accessibilityRole="header" style={styles.title}>{product.name}</Text>
      {!!product.shortDescription && <Text style={styles.muted}>{product.shortDescription}</Text>}
      {!!shareProductImage(product) && <ProductImage key={shareProductImage(product)} source={shareProductImage(product)} style={styles.image} />}
      <View style={styles.detailGrid}>
        {details.map(([label, value, tone]) => <View key={label} style={styles.detailFact}><Text style={styles.small}>{label}</Text>{label === "Approval" ? <Approval product={product} /> : <Text style={[styles.strong, tone && { color: tone.color }]}>{value}</Text>}</View>)}
      </View>
      <Text style={styles.productName}>Detailed description</Text>
      <Text style={styles.muted}>{product.detailedDescription || "No detailed description added."}</Text>
      {!!product.variationOptions?.length && <View style={styles.stack}>
        <Text style={styles.productName}>Variations</Text>
        {product.variationOptions.map(option => <View key={option.name} style={styles.detailFact}>
          <Text style={styles.strong}>{option.name}</Text><Text style={styles.small}>{option.values?.join(", ")}</Text>
        </View>)}
      </View>}
      {!!product.variants?.length && product.variants.map((variant, index) => <DataRow key={variant._id || index} image={productThumbnail(variant) || productThumbnail(product)} title={variant.sku} subtitle={`Stock ${variant.stock ?? "—"}`} right={formatMoney(variant.price)} />)}
      {!!images.length && <View style={styles.stack}>
        <Text style={styles.productName}>Product images</Text>
        <View style={styles.gallery}>{images.map(url => <ProductImage key={url} source={url} style={styles.galleryImage} />)}</View>
      </View>}
      {!!product.videoUrl && <Button title="View product reel" icon="play-outline" outline onPress={() => Linking.openURL(publicUrl(product.videoUrl)).catch(error => setReelError(error.message))} />}
      <Notice message={reelError} error />
      {!!product.approvalNote && <Notice message={`Admin note: ${product.approvalNote}`} warning={String(product.approvalStatus).startsWith("rejected")} />}
    </View>
  </View>;
}

export default function ProductsScreen({ role, products = [], links = [], options = {}, user, withAction, onToggle, busy, onNavigate, onDetailChange, scrollToTop, setCalculatorLauncher, initialMode = "list", initialFilter = "all" }) {
  const { width, fontScale } = useWindowDimensions();
  const availableWidth = width / Math.max(fontScale, 1);
  const wide = availableWidth >= 800;
  const categories = options.categories || [];
  const [mode, setMode] = useState(initialMode);
  const [selected, setSelected] = useState(null);
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState(initialFilter);
  const product = products.find(entry => entry._id === selected);
  const open = (next, id = null) => {
    setMode(next);
    setSelected(id);
    onDetailChange?.(next === "list" ? null : () => open("list"), next === "detail");
    scrollToTop?.();
  };

  useEffect(() => {
    if (initialMode === "create") onDetailChange?.(() => open("list"), false);
  }, [initialMode]);

  if (role === "seller" && (mode === "create" || (mode === "edit" && product))) {
    return <ProductEditorScreen product={product} products={products} options={options} user={user} busy={busy} withAction={withAction} scrollToTop={scrollToTop} setCalculatorLauncher={setCalculatorLauncher} onDone={() => open("list")} />;
  }
  if (role === "seller" && mode === "detail" && product) {
    return <SellerProductDetails product={product} categories={categories} busy={busy} onBack={() => open("list")} onEdit={() => open("edit", product._id)} onEngagement={() => onNavigate("engagement", { productId: product._id })} />;
  }

  const search = query.trim().toLowerCase();
  const rows = products.filter(entry =>
    `${entry.name} ${entry.sku || ""}`.toLowerCase().includes(search) && matchesFilter(entry, filter));
  if (role === "seller") return <View style={styles.stack}>
    <View style={styles.panel}>
      <Text accessibilityRole="header" style={styles.title}>Your products</Text>
      <Text style={styles.muted}>Search inventory and manage approved or active listings.</Text>
      <View style={wide ? styles.toolbarWide : styles.stack}>
        <View style={wide && styles.flex}><Field label="Search products" placeholder="Search product name or SKU" icon="search-outline" value={query} onChangeText={setQuery} /></View>
        <View style={wide && styles.filterWide}><SelectMenu label="Product filter" options={filters} value={filter} onChange={setFilter} icon="filter-outline" optionColors={productFilterTones} optionIcons={productFilterIcons} /></View>
        <View style={wide && styles.addWide}><Button title="Add product" icon="add-outline" onPress={() => open("create")} /></View>
      </View>
    </View>
    {availableWidth >= 1000 && rows.length > 0
      ? <SellerProductTable products={rows} categories={categories} busy={busy} onView={id => open("detail", id)} onEdit={id => open("edit", id)} onToggle={onToggle} />
      : rows.map(entry => <SellerProductCard key={entry._id} product={entry} categories={categories} busy={busy}
        onView={() => open("detail", entry._id)} onEdit={() => open("edit", entry._id)} onToggle={onToggle} />)}
    {!rows.length && <View style={styles.panel}><EmptyState title="No products match this search" icon="cube-outline" /></View>}
  </View>;

  return <ResellerCatalog products={products} links={links} query={query} setQuery={setQuery}
    availableWidth={availableWidth} onNavigate={onNavigate} />;
}

function ResellerCatalog({ products, links, query, setQuery, availableWidth, onNavigate }) {
  const byId = new Map(products.map(product => [String(product._id), product]));
  const catalog = new Map();
  for (const link of links) {
    const id = link.product?._id || link.product;
    if (id && !catalog.has(String(id))) catalog.set(String(id), link);
  }

  const search = query.trim().toLowerCase();
  const matches = Array.from(catalog, ([id, link]) => {
    const available = byId.get(id);
    return { id, link, available, product: available || link.product };
  }).filter(({ product }) => `${product?.name || "Product"} ${product?.sku || ""}`.toLowerCase().includes(search));
  const cardWidth = availableWidth >= 1050 ? "32%" : availableWidth >= 700 ? "49%" : "100%";
  const addProduct = () => onNavigate("add");
  return (
    <View style={styles.stack}>
      <View style={styles.catalogLead}>
        <View style={styles.catalogIntro}>
          <Text accessibilityRole="header" style={styles.title}>My Products</Text>
          <Text style={styles.muted}>Products you have added to your reseller catalog.</Text>
        </View>
        <Button title="Add Product" icon="add-outline" onPress={addProduct} />
      </View>
      {catalog.size ? <>
        <Field label="Search products" placeholder="Product name or SKU" icon="search-outline" value={query} onChangeText={setQuery} />
        <View style={styles.catalogGrid}>
          {matches.map(({ id, link, available, product }) => {
            const name = product?.name || "Product";
            const photo = shareProductImage(product);
            const base = product?.resellerPricing?.basePrice ?? (Number(link.customerPrice) - Number(link.margin));
            return (
              <View key={id} style={[styles.catalogCard, { width: cardWidth }]}>
                <ProductImage key={photo} source={photo} style={styles.catalogImage} />
                <View style={styles.catalogCardBody}>
                  <Text style={styles.catalogLabel}>IN YOUR CATALOG</Text>
                  <Text style={styles.catalogTitle}>{name}</Text>
                  <Text style={styles.muted}>Base price {formatMoney(base)}</Text>
                  <View style={styles.catalogPrices}>
                    {[["Your margin", link.margin, resellerPalette.blue], ["Customer price", link.customerPrice, resellerPalette.gold]].map(([label, value, tone]) => (
                      <View key={label} style={[styles.fact, styles.listingFact, { backgroundColor: tone.backgroundColor }]}>
                        <Text style={[styles.small, { color: tone.color }]}>{label}</Text>
                        <Text style={[styles.price, { color: tone.color }]}>{formatMoney(value)}</Text>
                      </View>
                    ))}
                  </View>
                  <View style={styles.catalogActions}>
                    <Button title="Product details" outline tone={resellerPalette.blue} disabled={!available}
                      onPress={() => onNavigate("add", { productId: id, linkId: link._id })} />
                    <Button title="Engagement" icon="stats-chart-outline" outline tone={resellerPalette.violet} disabled={!available}
                      onPress={() => onNavigate("engagement", { productId: id })} />
                    <Button title="Share" icon="share-social-outline"
                      onPress={() => onNavigate("add", { productId: id, linkId: link._id, share: true })} />
                  </View>
                </View>
              </View>
            );
          })}
        </View>
        {!matches.length && <EmptyState title="No matching products" icon="search-outline" />}
      </> : <View style={styles.catalogEmpty}>
        <EmptyState title="Your catalog is empty" detail="Select an HRS Basket product, set your margin, and create its share link." icon="bag-handle-outline" />
        <Button title="Add your first product" icon="add-outline" onPress={addProduct} />
      </View>}
    </View>
  );
}

const styles = StyleSheet.create({
  catalogLead: { flexDirection: "row", alignItems: "center", flexWrap: "wrap", justifyContent: "space-between", gap: 12 },
  catalogIntro: { flexGrow: 1, flexShrink: 1, minWidth: 160, gap: 4 },
  catalogGrid: { flexDirection: "row", flexWrap: "wrap", justifyContent: "space-between", rowGap: 14 },
  catalogCard: { ...portalPanel, borderRadius: 10, overflow: "hidden" },
  catalogImage: { width: "100%", height: 190, backgroundColor: "#fafbfc" },
  catalogCardBody: { padding: 16, gap: 8, flex: 1 },
  catalogLabel: { color: "#1263aa", fontSize: 10, letterSpacing: 0.6, fontWeight: "900" },
  catalogTitle: { color: resellerPalette.violet.color, fontSize: 16, fontWeight: "850" },
  catalogPrices: { flexDirection: "row", flexWrap: "wrap", columnGap: 12, rowGap: 6, paddingVertical: 6, flexGrow: 1 },
  catalogActions: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  catalogEmpty: { ...portalPanel, alignItems: "center", justifyContent: "center", padding: 20, borderStyle: "dashed" },
  stack: { gap: 13 },
  panel: { ...portalPanel, padding: 16, gap: 12 },
  title: { color: colors.ink, fontSize: 22, fontWeight: "800" },
  toolbarWide: { flexDirection: "row", alignItems: "flex-end", gap: 12 },
  filterWide: { width: 175 },
  addWide: { marginBottom: 1 },
  product: { ...portalPanel, padding: 13, gap: 12 },
  table: { ...portalPanel, overflow: "hidden" },
  tableRow: { flexDirection: "row", alignItems: "center", gap: 10, padding: 12, borderTopWidth: 1, borderColor: colors.line },
  tableHeader: { backgroundColor: colors.canvas, borderTopWidth: 0 },
  productTop: { flexDirection: "row", alignItems: "center", gap: 12 },
  flex: { flex: 1, minWidth: 0, gap: 3 },
  productName: { color: colors.ink, fontWeight: "800", fontSize: 15 },
  strong: { color: colors.ink, fontWeight: "700", fontSize: 13 },
  muted: { color: colors.muted, fontSize: 13, lineHeight: 19 },
  small: { color: colors.muted, fontSize: 12 },
  price: { color: colors.ink, fontSize: 14, fontWeight: "800" },
  facts: { flexDirection: "row", flexWrap: "wrap", gap: 12, borderTopWidth: 1, borderBottomWidth: 1, borderColor: colors.line, paddingVertical: 10 },
  fact: { flexGrow: 1, gap: 4 },
  listingFact: { padding: 8, borderRadius: 8 },
  factLabel: { flexDirection: "row", alignItems: "center", gap: 4 },
  thumbnail: { width: 60, height: 60, borderRadius: 8, backgroundColor: colors.imageSurface },
  image: { width: "100%", height: 200, borderRadius: 9, backgroundColor: colors.imageSurface },
  imageFallback: { justifyContent: "center", alignItems: "center", gap: 2 },
  badge: { alignSelf: "flex-start", paddingHorizontal: 7, paddingVertical: 4, borderRadius: 7, overflow: "hidden", fontSize: 11, fontWeight: "800", textTransform: "capitalize" },
  approved: { color: colors.success, backgroundColor: colors.successSoft },
  active: { backgroundColor: colors.successSoft },
  approvedText: { color: colors.success },
  rejected: { color: colors.danger, backgroundColor: colors.dangerSoft },
  pending: { color: colors.pending, backgroundColor: colors.pendingSoft },
  inactive: { backgroundColor: colors.canvas },
  approvalNote: { color: colors.danger, fontSize: 12 },
  actions: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: 8 },
  listAction: { minHeight: 44, justifyContent: "center", borderWidth: 1, borderColor: colors.fieldBorder, borderRadius: 7, paddingHorizontal: 12, backgroundColor: colors.surface },
  actionText: { color: colors.ink, fontSize: 13, fontWeight: "700" },
  disabled: { opacity: 0.55 },
  detailGrid: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  detailFact: { width: "47%", flexGrow: 1, gap: 4, borderRadius: 7, padding: 10, backgroundColor: colors.canvas },
  gallery: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  galleryImage: { width: 100, height: 100, borderRadius: 7, backgroundColor: colors.imageSurface },
});
