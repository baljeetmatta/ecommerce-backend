import { Ionicons } from '@expo/vector-icons';
import { Link } from 'expo-router';
import { Pressable, StyleSheet, Text } from 'react-native';
import { HOUSE_STOREFRONT_ID, productSeller, productSellerId } from '@/lib/commerce';
import { colors } from '@/theme';
import type { Product } from '@/types';

export function SellerShopLink({ product, iconOnly = false }: { product: Product; iconOnly?: boolean }) {
 const seller = productSeller(product);
 const id = productSellerId(product) || (!seller ? HOUSE_STOREFRONT_ID : undefined);
 const name = seller?.businessName || seller?.companyName || seller?.name || (seller ? undefined : 'HRS Basket');
 if (!id) return null;

 const tint = iconOnly ? '#fff' : colors.primaryDark;
 return <Link href={{ pathname: '/seller/[id]', params: { id } }} asChild>
  <Pressable accessibilityRole="link" accessibilityLabel={name ? `View seller shop, ${name}` : 'View seller shop'} style={StyleSheet.flatten([s.link, iconOnly && s.iconLink])}>
   <Ionicons name="storefront-outline" size={iconOnly ? 22 : 18} color={tint} />
   {!iconOnly && <>
    <Text numberOfLines={2} style={[s.label, { color: tint }]}>{name ? `View shop · ${name}` : 'View seller shop'}</Text>
    <Ionicons name="chevron-forward" size={16} color={tint} />
   </>}
  </Pressable>
 </Link>;
}

const s = StyleSheet.create({
 link: { flexDirection: 'row', alignItems: 'center', alignSelf: 'flex-start', minHeight: 44, gap: 8, paddingHorizontal: 12, paddingVertical: 6, borderRadius: 10, backgroundColor: colors.primarySoft },
 iconLink: { width: 44, height: 44, justifyContent: 'center', paddingHorizontal: 0, paddingVertical: 0, borderRadius: 22, backgroundColor: 'rgba(0,0,0,.65)' },
 label: { flexShrink: 1, fontSize: 13, fontWeight: '700' },
});
