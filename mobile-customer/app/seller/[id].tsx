import { Ionicons } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { Alert, Image, Linking, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Screen } from '@/components/Screen';
import { ProductGrid } from '@/components/HomeContent';
import { Button, EmptyState } from '@/components/Ui';
import { api, mediaUrl } from '@/lib/api';
import { HOUSE_STOREFRONT_ID, productSeller } from '@/lib/commerce';
import { useShop } from '@/context/ShopContext';
import { colors } from '@/theme';
import type { SellerStore } from '@/types';

export default function Seller() {
 const { id } = useLocalSearchParams<{ id: string }>();
 return <SellerStorefront key={id} id={id} />;
}

function SellerStorefront({ id }: { id?: string }) {
 const { store, initialLoading, error: catalogError, reload } = useShop();
 const [seller, setSeller] = useState<SellerStore>();
 const [error, setError] = useState('');
 const [attempt, setAttempt] = useState(0);
 const houseStore = id === HOUSE_STOREFRONT_ID;

 useEffect(() => {
  if (!id || houseStore) return;
  let current = true;
  api.seller(id).then(profile => {
   if (current) setSeller(profile);
  }).catch(failure => {
   if (current) setError(failure instanceof Error ? failure.message : 'Unable to load this seller.');
  });
  return () => { current = false; };
 }, [id, houseStore, attempt]);

 const shopName = store.settings.shopName || 'HRS Basket';
 const shopContact = store.settings.contactDetails;
 const name = houseStore ? shopName : seller?.businessName || seller?.companyName || seller?.name || 'Seller store';
 const avatar = mediaUrl(houseStore ? store.settings.logoUrl : seller?.profileImage);
 const location = (houseStore
  ? [shopContact?.address || store.settings.address, shopContact?.city, shopContact?.state]
  : [seller?.city, seller?.state]).filter(Boolean).join(', ');
 const email = houseStore ? shopContact?.email || store.settings.email : undefined;
 const joined = seller?.createdAt ? new Date(seller.createdAt) : undefined;
 const identifiers = new Set([id, seller?._id, seller?.id, seller?.sellerNumber].filter(Boolean).map(value => value!.toLowerCase()));
 const sellerItems = store.products.filter(product => {
  const owner = productSeller(product);
  if (houseStore) return !owner;
  return [owner?._id, owner?.id, owner?.sellerNumber].some(value => value && identifiers.has(value.toLowerCase()));
 });
 const products = sellerItems.filter(product => product.displayType !== 'Reel');
 const reels = sellerItems.filter(product => product.displayType === 'Reel' && (product.videoUrl || product.media?.some(media => media.type === 'video')));
 const contactPhone = houseStore ? shopContact?.mobile || shopContact?.phone || store.settings.phone : seller?.mobile;
 const phone = contactPhone?.replace(/[^\d+]/g, '');

 return <Screen title={name} back loading={!!id && !error && ((!houseStore && !seller) || initialLoading)}>
  <ScrollView contentContainerStyle={s.content}>
   {!id || error ? <View style={s.feedback}>
    <Text accessibilityRole="alert" style={s.error}>{error || 'Seller store was not found.'}</Text>
    {!!id && <Button title="Retry" onPress={() => { setError(''); setAttempt(value => value + 1); }} />}
   </View> : <>
    <View style={s.profile}>
     <View style={s.avatar}>
      {avatar ? <Image source={{ uri: avatar }} style={s.avatarImage} resizeMode="contain" /> : <Ionicons name="storefront-outline" color={colors.primary} size={28} />}
     </View>
     <View style={s.profileText}>
      <Text accessibilityRole="header" style={s.name}>{name}</Text>
      {!!location && <Text style={s.detail}>{location}</Text>}
      {!!email && <Text style={s.detail}>{email}</Text>}
      {!!seller?.sellerNumber && <Text style={s.detail}>Seller ID: {seller.sellerNumber}</Text>}
      {joined && Number.isFinite(joined.getTime()) && <Text style={s.detail}>Selling since {joined.toLocaleDateString('en-IN', { month: 'long', year: 'numeric' })}</Text>}
      {!!seller?.reviewCount && <Text style={s.detail}>★ {seller.averageRating} · {seller.reviewCount} {seller.reviewCount === 1 ? 'review' : 'reviews'}</Text>}
     </View>
    </View>
    {!!phone && <Button title="Call seller" onPress={() => {
     void Linking.openURL(`tel:${phone}`).catch(() => Alert.alert('Unable to open the dialer', phone));
    }} />}
    {!catalogError && <>
     <Text accessibilityRole="header" style={s.heading}>Reels ({reels.length})</Text>
     {reels.length ? <Button title="Watch seller reels" onPress={() => router.push({
      pathname: '/reels', params: { sellerId: seller?._id || id, sellerNumber: seller?.sellerNumber },
     })} />
      : <Text style={s.detail}>No active reels from this seller yet.</Text>}
    </>}
    <Text accessibilityRole="header" style={s.heading}>{catalogError ? 'Products' : `Products (${products.length})`}</Text>
    {catalogError ? <View style={s.feedback}><Text accessibilityRole="alert" style={s.error}>{catalogError}</Text><Button title="Retry products" onPress={() => void reload()} /></View>
     : products.length ? <ProductGrid products={products} />
     : <EmptyState title="No products available" message="This seller has no visible products right now." />}
   </>}
  </ScrollView>
 </Screen>;
}

const s = StyleSheet.create({
 content: { padding: 16, gap: 16, paddingBottom: 40 },
 profile: { flexDirection: 'row', alignItems: 'flex-start', padding: 16, gap: 14, borderWidth: 1, borderColor: colors.line, borderRadius: 16, backgroundColor: colors.surface },
 avatar: { width: 62, height: 62, borderRadius: 14, backgroundColor: colors.primarySoft, overflow: 'hidden', justifyContent: 'center', alignItems: 'center' },
 avatarImage: { width: '100%', height: '100%' },
 profileText: { flex: 1, gap: 5 },
 name: { fontSize: 23, fontWeight: '800', color: colors.ink },
 detail: { color: colors.muted, fontSize: 14 },
 heading: { fontSize: 21, fontWeight: '800', color: colors.ink },
 feedback: { gap: 12 },
 error: { color: colors.danger },
});
