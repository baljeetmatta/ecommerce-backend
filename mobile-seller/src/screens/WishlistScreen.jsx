import { useEffect, useState } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { View } from "react-native";
import { Text } from "@/components/Typography";
import { Button, DataRow, EmptyState, Field, Notice, SelectChips } from "@/components/Ui";
import { formatMoney } from "@/lib/api";
export default function WishlistScreen({ user, products = [], offers = false, onNavigate }) {
  const key = `reseller:${user._id || user.id}:wishlist`;
  const [saved, setSaved] = useState([]);
  const [ready, setReady] = useState(false);
  const [savedOnly, setSavedOnly] = useState(true);
  const [query, setQuery] = useState("");
  const [error, setError] = useState("");
  useEffect(() => { let active = true; AsyncStorage.getItem(key).then(value => { const parsed = JSON.parse(value || "[]"); if (active && Array.isArray(parsed)) setSaved(parsed); }).catch(e => setError(e.message)).finally(() => { if (active) setReady(true); }); return () => { active = false; }; }, [key]);
  const toggle = async id => { const next = saved.includes(id) ? saved.filter(v => v !== id) : [...saved, id]; try { await AsyncStorage.setItem(key, JSON.stringify(next)); setSaved(next); } catch (e) { setError(e.message); } };
  const rows = products.filter(p => (offers ? Number(p.resellerPricing?.maximumMargin) > 0 : !savedOnly || saved.includes(p._id)) && p.name?.toLowerCase().includes(query.toLowerCase()));
  return <View style={{ gap: 13 }}><Text style={{ fontSize: 22, fontWeight: "800" }}>{offers ? "Offers & promotions" : "Wishlist"}</Text><Notice message={error} error />
    {!offers && <SelectChips label="Products" options={[[true, "Saved"], [false, "Browse"]]} value={savedOnly} onChange={setSavedOnly} />}<Field label="Search" value={query} onChangeText={setQuery} />
    {rows.map(p => <View key={p._id} style={{ gap: 8 }}><DataRow title={p.name} subtitle={`Maximum margin ${formatMoney(p.resellerPricing?.maximumMargin)}`} right={formatMoney(p.resellerPricing?.basePrice)} /><Button title={saved.includes(p._id) ? "Remove from wishlist" : "Save product"} outline disabled={!ready} onPress={() => toggle(p._id)} /><Button title="Set margin" onPress={() => onNavigate("add")} /></View>)}
    {!rows.length && <EmptyState title={offers ? "No offers available" : "No matching saved products"} detail="Browse the catalogue to save products for later." />}
  </View>;
}
