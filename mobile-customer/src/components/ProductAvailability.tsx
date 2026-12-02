import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { money, productPrice, productSeller, productSellerId } from '@/lib/commerce';
import { colors } from '@/theme';
import type { Product, Variant } from '@/types';

export function ProductAvailability({product,variant}:{product:Product;variant?:Variant}) {
 const seller=productSeller(product);const sellerId=productSellerId(product);
 const managed=product.isStockManageable!==false;
 const rawStock=Number(variant?.stock??product.stock??0);
 const backorder=managed&&rawStock<=0&&Boolean(variant?.backOrderAllowed??product.backOrderAllowed);
 const unavailable=managed&&rawStock<=0&&!backorder;
 const price=productPrice(product,variant);const original=variant?price:product.price;const saving=Math.max(0,original-price);
 const stockLabel=unavailable?'Out of stock':backorder?'Available on backorder':managed?`In stock (${rawStock} left)`:'In stock';
 return <View style={s.summary} accessibilityLabel="Price and availability">
  <View style={s.inventory}>{!!(variant?.sku||product.sku)&&<Text style={s.sku}>SKU: {variant?.sku||product.sku}</Text>}<Text style={[s.stock,unavailable&&s.unavailable,backorder&&s.backorder]}>●  {stockLabel}</Text></View>
  <View style={s.prices}><Text style={s.current}>{money(price)}</Text>{saving>0&&<><Text style={s.original}>{money(original)}</Text><Text style={s.discount}>{Math.round(saving/original*100)}% OFF</Text><Text style={s.saving}>Save {money(saving)}</Text></>}</View>
  <View style={s.seller}><Text style={s.sellerLabel}>Sold by</Text>{sellerId?<Pressable accessibilityRole="link" onPress={()=>router.push({pathname:'/seller/[id]',params:{id:sellerId}})}><Text style={s.sellerName}>{seller?.companyName||seller?.businessName||seller?.name||'Seller'}</Text></Pressable>:<Text style={s.sellerName}>{seller?'Seller':'HRSBasket'}</Text>}{seller?.approvalStatus==='approved'&&<View style={s.verified}><Ionicons name="checkmark-circle-outline" size={14} color="#8040bd"/><Text style={s.verifiedText}>VERIFIED</Text></View>}</View>
 </View>;
}
const s=StyleSheet.create({summary:{gap:18,paddingTop:12,paddingBottom:20,borderBottomWidth:1,borderBottomColor:'#eeeef2'},inventory:{flexDirection:'row',flexWrap:'wrap',alignItems:'center',gap:12},sku:{fontSize:13,color:'#858890',flexShrink:1},stock:{fontSize:13,color:'#31985d',fontWeight:'600'},unavailable:{color:'#bf3849'},backorder:{color:'#987019'},prices:{flexDirection:'row',flexWrap:'wrap',alignItems:'center',columnGap:12,rowGap:9},current:{fontSize:33,lineHeight:40,letterSpacing:-1,color:'#171724',fontWeight:'800'},original:{fontSize:19,fontWeight:'700',color:colors.primaryDark,textDecorationLine:'line-through'},discount:{paddingVertical:5,paddingHorizontal:12,borderRadius:20,backgroundColor:'#fff2c3',color:'#b37b13',fontSize:14,fontWeight:'700'},saving:{color:'#2f9557',fontSize:15,fontWeight:'600'},seller:{flexDirection:'row',flexWrap:'wrap',alignItems:'center',gap:10},sellerLabel:{color:'#85858f',fontSize:15},sellerName:{color:'#8040bd',fontSize:15,fontWeight:'600'},verified:{flexDirection:'row',alignItems:'center',gap:4,paddingVertical:7,paddingHorizontal:10,borderRadius:20,backgroundColor:'#efe7fb'},verifiedText:{color:'#8040bd',fontSize:11,fontWeight:'700'}});
