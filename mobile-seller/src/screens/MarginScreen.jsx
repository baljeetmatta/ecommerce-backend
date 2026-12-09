import { useState } from "react";
import { StyleSheet, View } from "react-native";
import { Text } from "@/components/Typography";
import { LinkHero } from "@/components/ShareLinkCard";
import { Button, DataRow, EmptyState, Field, Notice } from "@/components/Ui";
import { api, formatMoney, publicUrl, shareProductImage } from "@/lib/api";
import { validateMargin } from "@/lib/business.mjs";
import { colors, portalPanel } from "@/theme";
import { SellingLinkCard } from "./LinksScreen";

const defaultMargin = product => String(Math.min(100, Number(product?.resellerPricing?.maximumMargin || 0)));
const catalogueBlue = "#2451a0";

export default function MarginScreen({ products = [], links = [], initialProductId, initialLinkId, shareExisting, withAction, busy, onNavigate, scrollToTop }) {
  const [selectedId, setSelectedId] = useState(initialProductId);
  const selected = products.find(product => String(product._id) === String(selectedId));
  const existingLink = initialLinkId ? links.find(link => link._id === initialLinkId) : null;
  const [margin, setMargin] = useState(() => String(existingLink?.margin ?? defaultMargin(selected)));
  const [query, setQuery] = useState("");
  const [created, setCreated] = useState(() => shareExisting && existingLink
    ? { link: existingLink, product: selected || existingLink.product }
    : null);
  const [error, setError] = useState("");
  const base = Number(selected?.resellerPricing?.basePrice ?? 0);
  const maximum = Number(selected?.resellerPricing?.maximumMargin ?? 0);
  const enteredMargin = Number(margin);
  const search = query.trim().toLowerCase();
  const matches = products.filter(product => `${product.name} ${product.sku || ""}`.toLowerCase().includes(search));

  const select = product => {
    setSelectedId(product?._id);
    setMargin(defaultMargin(product));
    setCreated(null);
    setError("");
    scrollToTop?.();
  };

  const generate = async () => {
    setError("");
    try {
      const value = validateMargin(margin, maximum);
      const result = await withAction(() => api.createResellerLink({ productId: selected._id, margin: value }));
      setCreated({ link: result, product: selected });
      scrollToTop?.();
    } catch (failure) {
      setError(failure.message);
    }
  };

  return (
    <View style={styles.stack}>
      <LinkHero role="reseller" title={created ? "Your link is ready" : selected ? "Set your margin" : "Create a selling link"}
        description={created ? "Copy your product link or share it with a customer." : selected ? "Review what the customer will pay before creating your link." : "Choose the product you want to share."}
        icon={created ? "checkmark-circle-outline" : "pricetag-outline"} />
      <Notice message={error} error />
      {created ? (
        <>
          <SellingLinkCard {...created} />
          <Button title="View my selling links" icon="link-outline" onPress={() => onNavigate("links")} />
          <Button title="Choose another product" outline onPress={() => select(null)} />
        </>
      ) : selected ? (
        <View style={styles.panel}>
          <Text style={styles.productName}>{selected.name}</Text>
          <View style={styles.priceDetails}>
            <Text style={[styles.detail, styles.basePrice]}>Base price {formatMoney(base)}</Text>
            <Text style={[styles.detail, styles.maximumMargin]}>Maximum margin {formatMoney(maximum)}</Text>
          </View>
          <Field label="Your margin (₹)" value={margin} onChangeText={setMargin} keyboardType="decimal-pad" editable={!busy} style={styles.marginField} />
          <View style={styles.priceBox}>
            <Text style={[styles.detail, styles.priceLabel]}>Customer pays</Text>
            <Text style={styles.price}>{Number.isFinite(enteredMargin) ? formatMoney(base + enteredMargin) : "—"}</Text>
          </View>
          <Button title="Generate selling link" icon="link-outline" color={colors.button} loading={busy} onPress={generate} />
          <Button title="Back to catalogue" color={catalogueBlue} outline disabled={busy} onPress={() => select(null)} />
        </View>
      ) : (
        <View style={styles.panel}>
          <Field label="Search catalogue" placeholder="Product name or SKU" icon="search-outline" value={query} onChangeText={setQuery} />
          {matches.map(product => <DataRow key={product._id} title={product.name} subtitle={`Margin up to ${formatMoney(product.resellerPricing?.maximumMargin)}`}
            image={shareProductImage(product) ? publicUrl(shareProductImage(product)) : undefined} right={formatMoney(product.resellerPricing?.basePrice)} onPress={() => select(product)} />)}
          {!matches.length && <EmptyState title={products.length ? "No matching products" : "No products available"} />}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  stack: { gap: 14 },
  panel: { ...portalPanel, padding: 16, gap: 12 },
  productName: { color: colors.ink, fontSize: 18, fontWeight: "900" },
  priceDetails: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  detail: { fontSize: 13, fontWeight: "700" },
  basePrice: { color: catalogueBlue, backgroundColor: "#eaf2ff", borderRadius: 10, paddingHorizontal: 10, paddingVertical: 7 },
  maximumMargin: { color: colors.primaryDark, backgroundColor: colors.primarySoft, borderRadius: 10, paddingHorizontal: 10, paddingVertical: 7 },
  marginField: { backgroundColor: "#f7f4ff", borderRadius: 12, padding: 12 },
  priceBox: { padding: 13, borderRadius: 12, backgroundColor: colors.pendingSoft, gap: 4 },
  priceLabel: { color: colors.pending },
  price: { color: "#653b09", fontSize: 24, fontWeight: "900" },
});
