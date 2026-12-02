import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import { Image, Pressable, StyleSheet, Text, View } from "react-native";
import { useShop } from "@/context/ShopContext";
import { mediaUrl } from "@/lib/api";
import { availableStock, productPrice } from "@/lib/commerce";
import { colors } from "@/theme";
import type { Product } from "@/types";

const money = (value: number) => `₹${value.toLocaleString("en-IN")}`;

export function ProductCard({ product, width = 174 }: { product: Product; width?: number }) {
  const { categoryCatalog, addToCart } = useShop();
  const price = productPrice(product);
  const savings = product.price - price;
  const onSale = savings > 0;
  const discount = onSale ? Math.round((savings / product.price) * 100) : 0;
  const subtitle = categoryCatalog.rootFor(product.category)?.name || product.manufacturerBrand;
  const rating = Number(product.averageRating || product.rating || 0);
  const outOfStock = availableStock(product) === 0;
  const freeDelivery = product.shippingMode === "free_included" || product.shippingMode === "free_realtime";

  const viewProduct = () => router.push(`/product/${product._id}`);
  const addProduct = () => {
    if (product.variants?.length || product.variationOptions?.length) {
      viewProduct();
    } else if (addToCart(product)) {
      router.push("/(tabs)/cart");
    }
  };

  return (
    <View style={[s.card, { width }]}>
      <Pressable
        accessibilityRole="link"
        onPress={viewProduct}
        style={({ pressed }) => [s.body, pressed && s.pressed]}
      >
        <View style={s.imageWrap}>
          <Image
            source={{ uri: mediaUrl(product.imageVariants?.storefront || product.mainImage || product.media?.find(item => item.type === "image")?.url) }}
            style={s.image}
          />
          {discount > 0 && (
            <View style={[s.badge, s.discountBadge]}>
              <Text style={s.badgeText}>−{discount}%</Text>
            </View>
          )}
          {onSale && (
            <View style={[s.badge, s.dealBadge]}>
              <Text style={s.badgeText}>Deal</Text>
            </View>
          )}
        </View>
        <View style={s.info}>
          <Text numberOfLines={2} style={s.name}>{product.name}</Text>
          {!!subtitle && <Text numberOfLines={1} style={s.subtitle}>{subtitle}</Text>}
          {rating > 0 && (
            <View style={[s.badge, s.ratingBadge]} accessibilityLabel={`${rating.toFixed(1)} out of 5 stars`}>
              <Text style={s.badgeText}>{rating.toFixed(1)} ★</Text>
            </View>
          )}
          <View style={s.priceRow}>
            <Text style={s.price}>{money(price)}</Text>
            {outOfStock && <View accessible accessibilityLabel="Out of stock" style={s.stockDot} />}
            {onSale && <Text style={s.oldPrice}>{money(product.price)}</Text>}
          </View>
          {onSale && (
            <View style={s.savingsRow}>
              {discount > 0 && <Text style={s.percentOff}>{discount}% off</Text>}
              <Text style={s.savings}>Save {money(savings)}</Text>
            </View>
          )}
          {freeDelivery && <Text style={s.delivery}>Free Delivery</Text>}
        </View>
      </Pressable>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={outOfStock ? "Add to cart, out of stock" : `Add ${product.name} to cart`}
        accessibilityState={{ disabled: outOfStock }}
        disabled={outOfStock}
        onPress={addProduct}
        style={({ pressed }) => [s.cartButton, (pressed || outOfStock) && s.disabled]}
      >
        <Ionicons name="bag-add-outline" size={16} color={colors.primary} />
        <Text style={s.cartText}>Add to Cart</Text>
      </Pressable>
    </View>
  );
}

const s = StyleSheet.create({
  card: { backgroundColor: "white", borderRadius: 12, overflow: "hidden", borderWidth: 1, borderColor: colors.line },
  pressed: { opacity: 0.78 },
  imageWrap: { aspectRatio: 1.18, backgroundColor: "#f1f5f2" },
  image: { width: "100%", height: "100%", resizeMode: "cover" },
  badge: { borderRadius: 6, paddingHorizontal: 7, paddingVertical: 3 },
  discountBadge: { position: "absolute", left: 7, top: 7, backgroundColor: "#00864a" },
  dealBadge: { position: "absolute", left: 7, bottom: 7, backgroundColor: "#c5222d" },
  body: { flexGrow: 1 },
  stockDot: { width: 8, height: 8, borderRadius: 4, alignSelf: "center", backgroundColor: "#c5222d" },
  cartButton: { marginHorizontal: 10, marginBottom: 10, minHeight: 44, borderRadius: 9, borderWidth: 1, borderColor: colors.line, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 5 },
  cartText: { color: colors.primary, fontSize: 12, fontWeight: "800" },
  disabled: { opacity: 0.55 },
  ratingBadge: { alignSelf: "flex-start", backgroundColor: "#00864a" },
  badgeText: { color: "white", fontSize: 11, fontWeight: "800" },
  info: { padding: 10, gap: 7 },
  name: { fontSize: 14, fontWeight: "700", color: colors.ink, minHeight: 36, lineHeight: 18 },
  subtitle: { fontSize: 12, color: colors.muted },
  priceRow: { flexDirection: "row", flexWrap: "wrap", alignItems: "baseline", columnGap: 6, marginTop: 2 },
  price: { fontSize: 18, fontWeight: "900", color: colors.ink },
  oldPrice: { fontSize: 12, color: colors.muted, textDecorationLine: "line-through" },
  savingsRow: { flexDirection: "row", flexWrap: "wrap", columnGap: 7, rowGap: 2 },
  percentOff: { fontSize: 11, fontWeight: "800", color: "#bb2330" },
  savings: { fontSize: 11, fontWeight: "700", color: "#08746b" },
  delivery: { fontSize: 12, fontWeight: "700", color: "#00864a" },
});
