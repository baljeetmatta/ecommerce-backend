import { Ionicons } from "@expo/vector-icons";
import { useState } from "react";
import { StyleSheet, View } from "react-native";
import { Text } from "@/components/Typography";
import ShareLinkCard, { LinkHero } from "@/components/ShareLinkCard";
import { Button, DataRow, EmptyState, Field } from "@/components/Ui";
import { formatMoney, linkUrl, publicUrl, shareProductImage } from "@/lib/api";
import { taskTones, colors, portalPanel, resellerPalette } from "@/theme";


export function SellingLinkCard({ link, product = link.product }) {
  const title = product?.name || "Shared product";
  const url = linkUrl(link);
  const price = formatMoney(link.customerPrice);
  return (
    <ShareLinkCard
      title={title} image={shareProductImage(product)} url={url} selling
      message={`${title} · ${price}\n${url}`}
      stats={[["Customer price", price, "gold"], ["Link visits", link.clicks ?? 0, "blue"]]}
    />
  );
}

function SellerLinks({ user, products, onNavigate }) {
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState(null);
  const sellerId = user?._id || user?.id || user?.sellerNumber;
  const published = products.filter(product => product.status === "active" && product.sellerEnabled !== false &&
    ["approved", "pending_update", "rejected_update"].includes(product.approvalStatus));
  const matches = published.filter(product => `${product.name} ${product.sku || ""}`.toLowerCase().includes(query.trim().toLowerCase()));
  const product = published.find(entry => entry._id === selected);
  const storeUrl = sellerId ? publicUrl(`/sellers/${encodeURIComponent(sellerId)}`) : null;

  return (
    <View style={styles.stack}>
      <LinkHero role="seller" title="Seller links" icon="storefront-outline" description="Share your storefront or send customers straight to a product." />
      {storeUrl && <View style={styles.storefront}>
        <ShareLinkCard title={user.companyName || "My storefront"} description="Public storefront" headingTone={taskTones.teal} icon="storefront-outline" url={storeUrl} whatsapp />
      </View>}
      <View style={styles.panel}>
        <View style={styles.sectionHeading}>
          <Ionicons name="cube-outline" size={22} color={taskTones.violet.color} />
          <Text accessibilityRole="header" style={styles.heading}>Product links</Text>
        </View>
        {product ? (
          <>
            <ShareLinkCard
              title={product.name} image={shareProductImage(product)} icon="cube-outline"
              url={publicUrl(`/#/product/${encodeURIComponent(product._id)}`)}
              stats={[["Price", formatMoney(product.offerPrice ?? product.price)]]}
            />
            <Button title="Choose another product" icon="swap-horizontal-outline" outline onPress={() => setSelected(null)} />
          </>
        ) : (
          <>
            {!!published.length && <Field label="Find a published product" icon="search-outline" value={query} onChangeText={setQuery} />}
            {matches.map(entry => {
              const image = shareProductImage(entry);
              return <DataRow key={entry._id} title={entry.name} subtitle={entry.sku}
                image={image && (/^data:/i.test(image) ? image : publicUrl(image))}
                right={formatMoney(entry.offerPrice ?? entry.price)} onPress={() => setSelected(entry._id)} />;
            })}
            {!matches.length && <EmptyState title={published.length ? "No matching products" : "No published products yet"} detail={published.length ? "Try another product name or SKU." : "Published and enabled products will appear here."} />}
          </>
        )}
      </View>
      <DataRow title="Seller referral link" icon="people-outline" tone={taskTones.blue} onPress={() => onNavigate("referrals")} />
    </View>
  );
}

export default function LinksScreen({ role, user, products = [], links = [], onNavigate }) {
  if (role === "seller") return <SellerLinks {...{ user, products, onNavigate }} />;

  return (
    <View style={styles.stack}>
      <LinkHero palette={resellerPalette.hero} title="Share & earn" description="Set your margin and create a selling link to share with customers." icon="share-social-outline" />
      <Button title="Create selling link" icon="add-circle-outline" onPress={() => onNavigate("add")} />
      <Text accessibilityRole="header" style={styles.heading}>Your selling links ({links.length})</Text>
      {links.map(link => <SellingLinkCard key={link._id} link={link} />)}
      {!links.length && <EmptyState title="No selling links yet" detail="Choose a catalogue product to create your first link." icon="link-outline" />}
    </View>
  );
}

const styles = StyleSheet.create({
  storefront: { backgroundColor: taskTones.teal.backgroundColor, padding: 5, borderRadius: 16 },
  sectionHeading: { flexDirection: "row", alignItems: "center", gap: 8 },
  stack: { gap: 14 },
  panel: { ...portalPanel, padding: 14, gap: 10 },
  heading: { color: colors.ink, fontSize: 18, fontWeight: "900" },
});
