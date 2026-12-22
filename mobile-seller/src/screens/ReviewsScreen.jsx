import { useEffect, useState } from "react";
import { api, productThumbnail } from "@/lib/api";
import { StyleSheet, View } from "react-native";
import { Text } from "@/components/Typography";
import { DataRow, EmptyState, MetricCard, Notice } from "@/components/Ui";

const averageTone = {
  ink: "#854708",
  surface: "#ffdf8c",
  card: { backgroundColor: "#fff5d9", borderColor: "#f2d58c" },
  value: { color: "#854708" },
};

const totalTone = {
  ink: "#155e55",
  surface: "#a8e8da",
  card: { backgroundColor: "#e3f8f2", borderColor: "#b2e1d5" },
  value: { color: "#155e55" },
};

export default function ReviewsScreen({ dashboard = {}, products = [], user, onNavigate }) {
  const [reviews, setReviews] = useState([]);
  const [error, setError] = useState("");
  useEffect(() => { api.sellerReviews(user.id || user._id).then(r => setReviews(r.items || [])).catch(e => setError(e.message)); }, [user.id, user._id]);
  const byId = new Map(products.map(product => [product._id, product]));
  const productProps = (productId, image) => ({
    image: productThumbnail(byId.get(productId)) || productThumbnail({ mainImage: image }),
    onPress: productId ? () => onNavigate("engagement", { productId }) : undefined,
  });
  const rated = products.filter(p => Number(p.numReviews || p.ratingCount || 0) > 0);
  return (
    <View style={styles.stack}>
      <Text style={styles.heading} accessibilityRole="header">Seller reviews</Text>
      <Notice message={error} error />
      {reviews.map(r => <DataRow {...productProps(r.productId, r.productImage)} key={r._id} title={`${r.name} · ${r.productName || ""}`} subtitle={r.comment} right={`${r.rating} ★`} />)}
      <View style={styles.metrics}>
        <MetricCard label="Average rating" value={dashboard.averageRating || "—"} icon="star-outline" tone={averageTone} />
        <MetricCard label="Total ratings" value={dashboard.totalRatings || 0} icon="stats-chart-outline" tone={totalTone} />
      </View>
      {rated.map(p => <DataRow {...productProps(p._id)} key={p._id} title={p.name} subtitle={`${p.numReviews || p.ratingCount} reviews`} right={String(p.rating || p.averageRating || "—")} />)}
      {!rated.length && !reviews.length && <EmptyState title="No product ratings yet" />}
    </View>
  );
}

const styles = StyleSheet.create({
  stack: { gap: 13 },
  heading: { fontSize: 22, fontWeight: "800" },
  metrics: { flexDirection: "row", justifyContent: "space-between" },
});
