import { useEffect, useState } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { StyleSheet, View } from "react-native";
import { Text } from "@/components/Typography";
import { Button, DataRow, EmptyState, Field, Notice, SelectChips } from "@/components/Ui";
import { formatMoney, publicUrl, shareProductImage } from "@/lib/api";
import { portalPanel, resellerPalette } from "@/theme";

const wishlistTones = { true: resellerPalette.rose, false: resellerPalette.violet };

export default function WishlistScreen({ user, products = [], offers = false, onNavigate }) {
  const key = `reseller:${user._id || user.id}:wishlist`;
  const [saved, setSaved] = useState([]);
  const [ready, setReady] = useState(false);
  const [savedOnly, setSavedOnly] = useState(true);
  const [query, setQuery] = useState("");
  const [error, setError] = useState("");
  useEffect(() => { let active = true; AsyncStorage.getItem(key).then(value => { const parsed = JSON.parse(value || "[]"); if (active && Array.isArray(parsed)) setSaved(parsed); }).catch(e => setError(e.message)).finally(() => { if (active) setReady(true); }); return () => { active = false; }; }, [key]);
  const toggle = async id => { const next = saved.includes(id) ? saved.filter(v => v !== id) : [...saved, id]; try { await AsyncStorage.setItem(key, JSON.stringify(next)); setSaved(next); } catch (e) { setError(e.message); } };
  const search = query.trim().toLowerCase();
  const rows = products.filter(product =>
    (offers ? Number(product.resellerPricing?.maximumMargin) > 0 : !savedOnly || saved.includes(product._id)) &&
    `${product.name || ""} ${product.sku || ""}`.toLowerCase().includes(search));
  return <View style={styles.stack}>
    <Text accessibilityRole="header" style={styles.title}>{offers ? "Offers & promotions" : "Wishlist"}</Text>
    <Notice message={error} error />
    {!offers && <SelectChips label="Products" options={[[true, "Saved"], [false, "Browse"]]} value={savedOnly} onChange={setSavedOnly} optionColors={wishlistTones} />}
    <Field tone={resellerPalette.blue} label="Search products" icon="search-outline" placeholder="Product name or SKU" value={query} onChangeText={setQuery} />
    {rows.map(product => {
      const photo = shareProductImage(product);
      const isSaved = saved.includes(product._id);
      return <View key={product._id} style={styles.card}>
        <DataRow title={product.name} tone={resellerPalette.violet} icon="image-outline"
          image={photo && (/^data:/i.test(photo) ? photo : publicUrl(photo))}
          right={formatMoney(product.resellerPricing?.basePrice)} rightStyle={styles.price}>
          <Text style={styles.margin}>
            Maximum margin <Text style={styles.marginAmount}>{formatMoney(product.resellerPricing?.maximumMargin)}</Text>
          </Text>
        </DataRow>
        <View style={styles.actions}>
          <View style={styles.action}><Button title={isSaved ? "Remove from wishlist" : "Save product"}
            icon={isSaved ? "heart-dislike-outline" : "heart-outline"} tone={resellerPalette.blue}
            outline disabled={!ready} onPress={() => toggle(product._id)} /></View>
          <View style={styles.action}><Button title="Set margin" icon="pricetag-outline" color={resellerPalette.rose.color}
            onPress={() => onNavigate("add", { productId: product._id })} /></View>
        </View>
      </View>;
    })}
    {!rows.length && <EmptyState title={offers ? "No offers available" : "No matching saved products"} detail="Browse the catalogue to save products for later." />}
  </View>;
}

const styles = StyleSheet.create({
  stack: { gap: 13 },
  title: { color: resellerPalette.violet.color, fontSize: 22, fontWeight: "800" },
  card: { ...portalPanel, backgroundColor: resellerPalette.violet.backgroundColor, padding: 10, gap: 10 },
  price: { ...resellerPalette.violet, overflow: "hidden", borderRadius: 8, paddingHorizontal: 8, paddingVertical: 5 },
  margin: { ...resellerPalette.gold, alignSelf: "flex-start", overflow: "hidden", borderRadius: 8,
    paddingHorizontal: 8, paddingVertical: 5, fontSize: 12, fontWeight: "600" },
  marginAmount: { color: resellerPalette.gold.color, fontWeight: "800" },
  actions: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  action: { flexGrow: 1, flexBasis: 130 },
});
