import { useEffect, useState } from "react";
import { api } from "@/lib/api";
import { View } from "react-native";
import { Text } from "@/components/Typography";
import { DataRow, EmptyState, MetricCard, Notice } from "@/components/Ui";
export default function ReviewsScreen({ dashboard = {}, products = [], user }) {
  const [reviews, setReviews] = useState([]);
  const [error, setError] = useState("");
  useEffect(() => { api.sellerReviews(user.id || user._id).then(r => setReviews(r.items || [])).catch(e => setError(e.message)); }, [user.id, user._id]);
  const rated = products.filter(p => Number(p.numReviews || p.ratingCount || 0) > 0);
  return <View style={{ gap: 13 }}><Text style={{ fontSize: 22, fontWeight: "800" }}>Seller reviews</Text><Notice message={error} error />{reviews.map(r => <DataRow key={r._id} title={`${r.name} · ${r.productName || ""}`} subtitle={r.comment} right={`${r.rating} ★`} />)}<MetricCard label="Average rating" value={dashboard.averageRating || "—"} /><MetricCard label="Total ratings" value={dashboard.totalRatings || 0} />{rated.map(p => <DataRow key={p._id} title={p.name} subtitle={`${p.numReviews || p.ratingCount} reviews`} right={String(p.rating || p.averageRating || "—")} />)}{!rated.length && !reviews.length && <EmptyState title="No product ratings yet" />}</View>;
}
