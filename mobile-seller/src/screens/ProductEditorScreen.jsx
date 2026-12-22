import { Ionicons } from "@expo/vector-icons";
import ProductProfitCalculator from "@/components/ProductProfitCalculator";
import ProductVariants, { valuesForOption } from "@/components/ProductVariants";
import { useEffect, useState } from "react";
import { Image, Keyboard, StyleSheet, View } from "react-native";
import { Text } from "@/components/Typography";
import { Button, DataRow, Field, Notice, SelectChips } from "@/components/Ui";
import { api, formatMoney, productThumbnail, publicUrl } from "@/lib/api";
import { colors, portalPanel } from "@/theme";
import { calculateRequiredSellingPrice } from "@/lib/profitCalculator.mjs";
import { productPayload } from "@/lib/business.mjs";

const green = { color: "#087454", backgroundColor: "#dcf8eb" };
const blue = { color: "#1d55b3", backgroundColor: "#e3efff" };
const violet = { color: "#6735ba", backgroundColor: "#efe7ff" };
const amber = { color: "#984809", backgroundColor: "#fff0d5" };
const rose = { color: "#b02350", backgroundColor: "#ffe6ef" };
const teal = { color: "#07697b", backgroundColor: "#d9f6fa" };
const palette = [green, blue, violet, amber, teal, rose];

function ProductChoices({ options, ...props }) {
  const optionColors = Object.fromEntries(options.map(([key], index) => [
    key, typeof key === "boolean" ? (key ? green : rose) : palette[index % palette.length],
  ]));
  return <SelectChips {...props} options={options} optionColors={optionColors} />;
}

const initial = { name: "", sku: "", price: "", offerPrice: "", stock: "0", lowStockThreshold: "5", shortDescription: "", detailedDescription: "", category: "", taxCategory: "", mainImage: "", media: [], videoUrl: "", manufacturerBrand: "", countryOfOrigin: "India", warranty: "", hsnCode: "", actualWeight: "0.5", weightUnit: "kg", length: "10", breadth: "10", height: "10", dimensionUnit: "cm", shippingMode: "free_included", shippingCharge: "0", shippingCost: "0", codCharge: "0", codChargePaidBy: "seller", prepaidAvailable: true, codAvailable: false, rtoApplicable: true, isReturnable: true, returnDays: 7, priceIncludesTax: true, isStockManageable: true, backOrderAllowed: false, displayType: "Product", variants: [], variationOptions: [], tags: [], relatedProducts: [], seo: {} };
const validDate = value => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value || "")) return false;
  const date = new Date(value);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
};

const flags = [["prepaidAvailable", "Prepaid"], ["codAvailable", "Cash on delivery"], ["isStockManageable", "Manage stock"]];
const tabs = ["Basic Details", "Product Data", "Product Variations", "Stock Details", "Related Products", "Product Images"];

export default function ProductEditorScreen({ product, products = [], options, user, busy, withAction, onDone, scrollToTop, setCalculatorLauncher }) {
  const source = { ...product, ...(product?.pendingChanges || {}) };
  if (source.offerPrice == null && source.price != null) source.offerPrice = source.price;
  const [form, setForm] = useState(() => ({ ...initial, ...source, category: source.category?._id || source.category || "", taxCategory: source.taxCategory?._id || source.taxCategory || "" }));
  const [tab, setTab] = useState(tabs[0]);
  const selectTab = next => { setTab(next); scrollToTop?.(); };
  const [calculatorOpen, setCalculatorOpen] = useState(false);
  useEffect(() => {
    if (!setCalculatorLauncher) return;
    setCalculatorLauncher(() => () => {
      Keyboard.dismiss();
      setCalculatorOpen(true);
    });
    return () => setCalculatorLauncher(null);
  }, [setCalculatorLauncher]);
  const [error, setError] = useState("");
  const [relatedSearch, setRelatedSearch] = useState("");
  const [categorySearch, setCategorySearch] = useState("");
  const [mediaError, setMediaError] = useState("");
  const shippingMode = options.shippingMode || user?.shippingMode || "shiprocket";
  const gstEnabled = options.isGstRegistered !== false;
  const taxCategories = options.taxCategories || [];
  const gstRate = gstEnabled ? Number(taxCategories.find(tax => tax._id === form.taxCategory)?.rate) || 0 : 0;
  const enteredPrice = Math.max(0, Number(form.offerPrice === "" ? form.price : form.offerPrice) || 0);
  const customerPrice = Math.floor(form.priceIncludesTax ? enteredPrice : enteredPrice * (1 + gstRate / 100));
  const beforeGst = !gstRate ? customerPrice : form.priceIncludesTax ? customerPrice / (1 + gstRate / 100) : enteredPrice;
  const costs = form.sellerCosts || {};
  const platformRate = Number(options.sellerSettlement?.platformFeeRate ?? costs.platformFee ?? 0);
  const gatewayRate = Number(options.sellerSettlement?.paymentGatewayFeeRate ?? 2);
  const updateCost = (key, value) => setForm(current => ({ ...current, sellerCosts: { ...current.sellerCosts, [key]: value } }));
  const profit = calculateRequiredSellingPrice({
    productCost: costs.productCost,
    shippingInvoiceAmount: costs.shippingCharges,
    shippingAmountIncludesGst: costs.shippingAmountIncludesGst !== false,
    packaging: costs.packaging,
    returnRto: costs.returnRto,
    cod: costs.cod,
    otherExpenses: costs.otherCharges,
    marketing: costs.marketing,
    targetProfit: costs.targetProfit,
    desiredProfitRate: costs.desiredProfitRate,
    platformCommissionRate: platformRate,
    paymentGatewayRate: gatewayRate,
    productGstRate: gstRate,
  });
  const categories = options.categories || [];
  const categoryParent = category => String(category?.parent?._id || category?.parent || "");
  const selectedCategory = categories.find(category => String(category._id) === String(form.category));
  const parentId = categoryParent(selectedCategory) || String(form.category || "");
  const subcategories = categories.filter(category => categoryParent(category) && categoryParent(category) === parentId);
  const categoryQuery = categorySearch.trim().toLowerCase();
  const categoryMatches = categoryQuery
    ? categories.filter(category => category.name?.toLowerCase().includes(categoryQuery)).map(category => {
      const parent = categories.find(entry => String(entry._id) === categoryParent(category));
      return [String(category._id), parent ? `${parent.name} › ${category.name}` : category.name];
    })
    : [];
  const dimensionScale = form.dimensionUnit === "in" ? 2.54 : 1;
  const volumetricWeight = Number(form.length) * Number(form.breadth) * Number(form.height) * dimensionScale ** 3 / 5000;
  const update = (key, value) => setForm(current => ({ ...current, [key]: value }));
  const upload = async (kind, onUploaded) => {
    setMediaError("");
    try {
      await withAction(async () => {
        const result = await (kind === "videoUrl" ? api.uploadVideo() : api.uploadImage());
        if (!result) return;
        if (onUploaded) {
          onUploaded(result.url);
        } else if (kind === "mainImage") {
          setForm(current => ({
            ...current,
            mainImage: result.url,
            imageVariants: {},
            media: [{ type: "image", url: result.url, isMain: true }, ...(current.media || []).filter(entry => !entry.isMain && entry.url !== current.mainImage)],
          }));
        } else if (kind === "media") {
          setForm(current => ({
            ...current,
            media: [...(current.media || []), {type: "image", url: result.url}],
          }));
        } else update(kind, result.url);
      });
    } catch (error) {
      setMediaError(error.message);
    }
  };
  const save = async () => {
    setError("");
    try {
      const payload = productPayload(form);
      if (![payload.actualWeight, payload.length, payload.breadth, payload.height].every(value => value > 0) || !form.countryOfOrigin?.trim()) {
        selectTab("Product Data");
        throw new Error("Enter a positive weight and dimensions, and the country of origin.");
      }
      payload.volumetricWeight = Number(volumetricWeight.toFixed(3));
      payload.shippingCharge = form.shippingMode === "fixed_customer" ? payload.shippingCharge : 0;
      if (shippingMode === "self") payload.shippingCost = 0;
      payload.shippingIncludedInPrice = !["fixed_customer", "realtime_customer"].includes(form.shippingMode);
      payload.shippingPaidBy = payload.shippingIncludedInPrice ? "seller" : "customer";
      payload.codChargePaidBy = form.codAvailable ? form.codChargePaidBy : "seller";
      if (payload.codChargePaidBy !== "customer") payload.codCharge = 0;
      if (!form.isStockManageable) payload.stock = 0;
      payload.tags = (form.tags || []).map(tag => tag.trim()).filter(Boolean);
      Object.assign(payload.sellerCosts, {
        platformFee: platformRate,
        paymentGatewayFee: gatewayRate,
      });
      payload.relatedProducts = (form.relatedProducts || []).map(item => item?._id || item);
      for (const deal of Object.values(form.deals || {})) {
        if (deal?.enabled && (!validDate(deal.from) || !validDate(deal.to) || deal.to < deal.from)) {
          throw new Error("In Related Products, enter valid start and end dates for each enabled deal.");
        }
      }
      payload.variationOptions = form.variationOptions.map(option => {
        const name = option.name?.trim();
        const values = valuesForOption(option);
        return { ...option, name, values, valueStyles: (option.valueStyles || []).filter(style => values.includes(style.value)) };
      });
      const optionNames = new Set(payload.variationOptions.map(option => option.name));
      if (optionNames.size !== payload.variationOptions.length || payload.variationOptions.some(option => !option.name || !option.values.length)) {
        selectTab("Product Variations");
        throw new Error("Each attribute requires a unique name and at least one value.");
      }
      for (const option of payload.variationOptions.filter(option => option.type === "image")) {
        if (option.values.some(value => !option.valueStyles.some(style => style.value === value && style.image))) {
          selectTab("Product Variations");
          throw new Error(`Upload an image for every ${option.name} value.`);
        }
      }
      payload.variants = form.variants.map(variant => {
        if (!variant.sku?.trim() || String(variant.price ?? "").trim() === "" || !Number.isFinite(Number(variant.price)) || Number(variant.price) < 0 || !Number.isInteger(Number(variant.stock)) || Number(variant.stock) < 0) throw new Error("Each variant requires a SKU, valid price and whole stock quantity.");
        return { ...variant, sku: variant.sku.trim(), price: Number(variant.price), stock: Number(variant.stock) };
      });
      if (new Set(payload.variants.map(variant => variant.sku)).size !== payload.variants.length) {
        selectTab("Product Variations");
        throw new Error("Use a different SKU for each variant.");
      }
      if (gstEnabled && !payload.taxCategory) throw new Error("Select a GST slab.");
      await withAction(() => product ? api.updateProduct(product._id, payload) : api.createProduct(payload), "Product submitted for review.");
      onDone();
    } catch (e) { setError(e.message); }
  };
  const fields = (items, numeric = false) => items.map(([key, label]) => (
    <Field
      key={key}
      label={label}
      value={String(form[key] ?? "")}
      onChangeText={value => update(key, value)}
      keyboardType={numeric ? "decimal-pad" : "default"}
      multiline={key.includes("Description")}
    />
  ));
  const toggles = keys => flags.filter(([key]) => keys.includes(key)).map(([key, label]) => (
    <ProductChoices key={key} label={label} value={form[key]} options={[[true, "Yes"], [false, "No"]]} onChange={value => update(key, value)} />
  ));
  const relatedIds = (form.relatedProducts || []).map(item => item?._id || item);
  const query = relatedSearch.trim().toLowerCase();
  const matches = query ? products.filter(item =>
    item._id !== product?._id && !relatedIds.includes(item._id) &&
    `${item.name} ${item.sku || ""}`.toLowerCase().includes(query)
  ).slice(0, 8) : [];

  return (
    <View style={styles.editor}>
      <View style={styles.heading}>
        <Text accessibilityRole="header" style={styles.title}>{product ? "Edit Product" : "Add Product"}</Text>
        <Text style={styles.muted}>New listings and edits are submitted for approval.</Text>
      </View>
      {product && tab !== "Product Images" && <DataRow title={form.name || product.name} subtitle={form.sku}
        image={productThumbnail(form)} status={product.approvalStatus?.replaceAll("_", " ")} />}
      <ProductChoices label="Product sections" tabs options={tabs.map(title => [title, title])} value={tab} onChange={selectTab} />
      <Text accessibilityRole="header" style={styles.subheading}>{tab}</Text>
      {tab === "Basic Details" && <View style={styles.sectionBody}>
        {gstEnabled && options.gstDetails && (
          <View style={styles.gstStrip}>
            <View style={styles.gstIcon}><Ionicons name="shield-checkmark-outline" size={22} color="#147745" /></View>
            <View style={styles.gstIdentity}>
              <Text style={styles.gstNumber}>{options.gstDetails.gstNumber || "GST verified"}</Text>
              <Text style={styles.gstDetails}>{[options.gstDetails.legalName, options.gstDetails.state].filter(Boolean).join(" · ")}</Text>
            </View>
            {options.gstDetails.gstNumber && <Text style={styles.gstBadge}>GST verified</Text>}
          </View>
        )}
        {fields([["name", "Product name"]])}
        <Field label="SKU" placeholder="Leave blank to generate automatically" value={form.sku || ""} onChangeText={value => update("sku", value)} />
        {fields([["price", "Selling price (₹)"]], true)}
        {profit.requiredSellingPrice > 0 && <Text style={styles.muted}>Calculator suggestion {formatMoney(profit.requiredSellingPrice)}</Text>}
        <Field label="Offer price (₹)" placeholder="Defaults to selling price" value={String(form.offerPrice ?? "")} keyboardType="decimal-pad" onChangeText={value => update("offerPrice", value)} />
        <Field label="Search categories" accessibilityLabel="Search categories" placeholder="Search by category name"
          icon="search-outline" value={categorySearch} onChangeText={setCategorySearch} autoCorrect={false} />
        {categoryQuery ? (
          categoryMatches.length ? <ProductChoices label="Matching categories" wrap value={String(form.category)} options={categoryMatches}
            onChange={value => {
              update("category", value);
              setCategorySearch("");
              Keyboard.dismiss();
            }} /> : <Text style={styles.muted} accessibilityLiveRegion="polite">No matching categories.</Text>
        ) : <>
          <ProductChoices label="Category" value={parentId} options={categories.filter(category => !categoryParent(category)).map(category => [String(category._id), category.name])} onChange={value => update("category", value)} />
          {!!subcategories.length && <ProductChoices label="Subcategory" value={String(form.category)} options={[[parentId, "No subcategory"], ...subcategories.map(category => [String(category._id), category.name])]} onChange={value => update("category", value)} />}
        </>}
        {fields([["hsnCode", "HSN code"], ["manufacturerBrand", "Manufacturer / Brand"]])}
        {gstEnabled && <>
          <ProductChoices label="GST slab" value={form.taxCategory} options={taxCategories.map(tax => [tax._id, `${tax.name} (${tax.rate}%)`])} onChange={value => update("taxCategory", value)} />
          <ProductChoices label="Does the entered price include GST?" value={form.priceIncludesTax} options={[[true, "Yes, GST is included"], [false, "No, add GST to the price"]]} onChange={value => update("priceIncludesTax", value)} />
          <DataRow icon="cart-outline" tone={green} rightStyle={{ color: green.color }} title="Customer price including GST" right={formatMoney(customerPrice)} />
          <DataRow icon="pricetag-outline" tone={blue} rightStyle={{ color: blue.color }} title="Product value excluding GST" right={formatMoney(beforeGst)} />
          <DataRow icon="receipt-outline" tone={amber} rightStyle={{ color: amber.color }} title="GST collected" right={formatMoney(Math.max(0, customerPrice - beforeGst))} />
        </>}
        <Text style={styles.subheading}>Payment Options</Text>
        {toggles(["prepaidAvailable", "codAvailable"])}
        {form.codAvailable && <>
          <ProductChoices label="COD fee paid by" value={form.codChargePaidBy} options={[["seller", "Seller"], ["customer", "Customer"]]} onChange={value => update("codChargePaidBy", value)} />
          {form.codChargePaidBy === "customer" && fields([["codCharge", "Customer COD charge per unit (₹)"]], true)}
        </>}
        <ProductChoices label="Customer Shipping" value={["free_realtime", "estimated_seller"].includes(form.shippingMode) ? "free_included" : form.shippingMode} options={[["free_included", "Free Shipping"], ["fixed_customer", "Fixed Shipping by Customer"], ...(shippingMode === "self" ? [] : [["realtime_customer", "Real-time Shipping charged to Customer"]])]} onChange={value => update("shippingMode", value)} />
        {form.shippingMode === "fixed_customer" && fields([["shippingCharge", "Fixed shipping charge (₹)"]], true)}
        {shippingMode !== "self" && fields([["shippingCost", "Estimated shipping cost (₹)"]], true)}
        <ProductChoices label="Display type" value={form.displayType} options={[["Product", "Product"], ["Reel", "Reel"]]} onChange={v => update("displayType", v)} />
        {product && <ProductChoices label="Status" value={form.status || "draft"} options={[["draft", "Draft"], ["active", "Active"], ["archived", "Archived"]]} onChange={v => update("status", v)} />}
        {fields([["shortDescription", "Short description"], ["detailedDescription", "Detailed description"]])}
        <Field label="Tags (comma separated)" value={(form.tags || []).join(",")} onChangeText={v => update("tags", v.split(","))} />
      </View>}
      {tab === "Product Data" && <View style={styles.sectionBody}>
        {fields([["actualWeight", "Actual weight"]], true)}
        <ProductChoices label="Weight unit" value={form.weightUnit} options={[["kg", "kg"], ["g", "g"]]} onChange={v => update("weightUnit", v)} />
        <ProductChoices label="Dimension unit" value={form.dimensionUnit} options={[["cm", "Centimetres (cm)"], ["in", "Inches (in)"]]} onChange={v => update("dimensionUnit", v)} />
        {fields([["length", "Length"], ["breadth", "Width"], ["height", "Height"]], true)}
        {Number.isFinite(volumetricWeight) && <DataRow icon="scale-outline" tone={teal} rightStyle={{ color: teal.color }} title="Volumetric weight" right={`${volumetricWeight.toFixed(3)} kg`} />}
        {fields([["warranty", "Warranty"], ["countryOfOrigin", "Country of origin"]])}
        <ProductChoices
          label="Return policy"
          wrap
          value={form.isReturnable === false ? 0 : Number(form.returnDays) === 10 ? 10 : 7}
          options={[[7, "7 day return"], [10, "10 day return"], [0, "No return"]]}
          onChange={returnDays => setForm(current => ({ ...current, returnDays, isReturnable: returnDays > 0 }))}
        />
      </View>}
      {tab === "Product Variations" && <View style={styles.sectionBody}>
        <Notice message={mediaError} error />
        <ProductVariants variants={form.variants} options={form.variationOptions} sku={form.sku} price={form.offerPrice || form.price} busy={busy} onVariantsChange={v => update("variants", v)} onOptionsChange={v => update("variationOptions", v)} uploadImage={onUploaded => upload("optionImage", onUploaded)} />
      </View>}
      {tab === "Stock Details" && <View style={styles.sectionBody}>
        {toggles(["isStockManageable"])}
        {form.isStockManageable && fields([["stock", "Stock"], ["lowStockThreshold", "Low stock alert"]], true)}
      </View>}
      {tab === "Related Products" && <View style={styles.sectionBody}>
        <Text style={styles.subheading}>Scheduled deals</Text>
        {[["super", "Super Deals"], ["today", "Today's Deals"]].map(([key, label]) => {
          const deal = form.deals?.[key] || {};
          const updateDeal = patch => setForm(current => ({
            ...current,
            deals: {...current.deals, [key]: {...current.deals?.[key], ...patch}},
          }));
          return (
            <View key={key} style={styles.group}>
              <ProductChoices label={label} value={Boolean(deal.enabled)} options={[[true, "Enabled"], [false, "Disabled"]]} onChange={enabled => updateDeal({enabled})} />
              {deal.enabled && (
                <>
                  <Field label="Date from (YYYY-MM-DD)" value={deal.from || ""} onChangeText={from => updateDeal({from})} />
                  <Field label="Date to (YYYY-MM-DD)" value={deal.to || ""} onChangeText={to => updateDeal({to})} />
                </>
              )}
            </View>
          );
        })}
        <Text style={styles.subheading}>Related products</Text>
        <Field label="Search products" placeholder="Product name or SKU" value={relatedSearch} onChangeText={setRelatedSearch} />
        {query && matches.length === 0 && <Text style={styles.muted}>No matching products.</Text>}
        {matches.map(item => <DataRow key={item._id} image={productThumbnail(item)} title={item.name} right="Add" icon="add-outline" onPress={() => update("relatedProducts", [...relatedIds, item._id])} />)}
        {relatedIds.map(id => {
          const item = products.find(entry => entry._id === id) || form.relatedProducts.find(entry => entry?._id === id);
          return <DataRow key={id} image={productThumbnail(item)} title={item?.name || "Related product"} right="Remove" icon="close-outline" onPress={() => update("relatedProducts", relatedIds.filter(value => value !== id))} />;
        })}
      </View>}
      {tab === "Product Images" && <View style={styles.sectionBody}>
        <Notice message={mediaError} error />
        {!!form.mainImage && <Image source={{uri: publicUrl(form.mainImage)}} style={styles.mainImage} resizeMode="contain" />}
        {!!form.mainImage && <Button title="Remove main image" outline onPress={() => setForm(current => ({ ...current, mainImage: "", imageVariants: {}, media: current.media.filter(entry => !entry.isMain && entry.url !== current.mainImage) }))} />}
        <Button tone={blue} title="Upload main image" icon="image-outline" outline onPress={() => upload("mainImage")} loading={busy} />
        <Button tone={violet} title="Add gallery image" icon="images-outline" outline loading={busy} onPress={() => upload("media")} />
        {(form.media || []).map((media, index) => media.isMain || media.url === form.mainImage ? null : (
          <View key={`${media.url}-${index}`} style={styles.galleryItem}>
            {media.type === "image" && <Image source={{uri: publicUrl(media.url)}} style={styles.thumbnail} />}
            <View style={styles.galleryAction}>
              <Button title={`Remove gallery item ${index + 1}`} outline onPress={() => update("media", form.media.filter((_, i) => i !== index))} />
            </View>
          </View>
        ))}
        <Button tone={rose} title={form.videoUrl ? "Replace reel video" : "Upload reel video"} icon="videocam-outline" outline onPress={() => upload("videoUrl")} loading={busy} />
        {!!form.videoUrl && <Button title="Remove video" outline onPress={() => update("videoUrl", "")} />}
      </View>}
      {calculatorOpen && <ProductProfitCalculator costs={costs} updateCost={updateCost} profit={profit}
        platformRate={platformRate} gatewayRate={gatewayRate} gstRate={gstRate} gstEnabled={gstEnabled}
        onClose={() => setCalculatorOpen(false)} />}
      <Notice message={error} error />
      {tab !== tabs.at(-1) && <Button tone={blue} title="Next section" outline icon="arrow-forward-outline" onPress={() => selectTab(tabs[tabs.indexOf(tab) + 1])} />}
      <Button color={green.color} title="Submit for approval" icon="save-outline" onPress={save} loading={busy} />
      <Button tone={rose} title="Cancel" onPress={onDone} outline />
    </View>
  );
}

const styles = StyleSheet.create({
  editor: {gap: 12},
  heading: {gap: 5, marginBottom: 3},
  title: {fontSize: 23, fontWeight: "800", color: colors.ink},
  muted: {fontSize: 13, lineHeight: 19, color: colors.muted},
  gstStrip: {flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: 9, padding: 11, borderRadius: 12, borderWidth: 1, borderColor: "#bde7cc", backgroundColor: "#effbf3"},
  gstIcon: {width: 38, height: 38, borderRadius: 10, alignItems: "center", justifyContent: "center", backgroundColor: "#d9f5e3"},
  gstIdentity: {flexGrow: 1, flexShrink: 1, minWidth: 145, gap: 3},
  gstNumber: {fontWeight: "900", color: "#145233"},
  gstDetails: {fontSize: 12, color: "#2c6747"},
  gstBadge: {fontSize: 11, fontWeight: "800", color: "#147745", backgroundColor: "#d9f5e3", borderRadius: 10, paddingHorizontal: 8, paddingVertical: 4, overflow: "hidden"},
  sectionBody: { ...portalPanel, gap: 12, padding: 14 },
  mainImage: {height: 180, backgroundColor: colors.surface, borderRadius: 10},
  galleryItem: {flexDirection: "row", alignItems: "center", gap: 10},
  thumbnail: {width: 48, height: 48, borderRadius: 8},
  galleryAction: {flex: 1},
  group: {gap: 10},
  subheading: {fontSize: 14, fontWeight: "800", color: colors.ink},
});
