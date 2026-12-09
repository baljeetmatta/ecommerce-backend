import { useProductImpressions } from '@/lib/productEngagement';
import { gridCardWidth } from '@/lib/layout';
import { useLocalSearchParams } from 'expo-router';
import { useMemo,useState } from 'react';
import { FlatList,View,useWindowDimensions } from 'react-native';
import { ProductCard } from '@/components/ProductCard';
import { Screen } from '@/components/Screen';
import { EmptyState,Field } from '@/components/Ui';
import { useShop } from '@/context/ShopContext';
export default function Search(){const impressionProps=useProductImpressions();const params=useLocalSearchParams<{q?:string}>();const {store,initialLoading}=useShop();const [q,setQ]=useState(params.q||'');const {width}=useWindowDimensions();const columns=width>=1000?4:width>=768?3:2;const [listWidth,setListWidth]=useState(0);const cardWidth=gridCardWidth((listWidth||Math.min(width,1200))-28,columns);const results=useMemo(()=>q.trim()?store.products.filter(p=>p.displayType!=='Reel'&&`${p.name} ${p.shortDescription||''} ${p.manufacturerBrand||''} ${typeof p.category==='object'?p.category.name:''}`.toLowerCase().includes(q.toLowerCase())):[],[q,store.products]);return <Screen title="Search" back loading={initialLoading}><View style={{padding:16}}><Field autoFocus value={q} onChangeText={setQ} placeholder="Search products, category or brand"/></View><FlatList {...impressionProps} onLayout={event=>setListWidth(event.nativeEvent.layout.width)} key={columns} data={results} numColumns={columns} columnWrapperStyle={{gap:12}} contentContainerStyle={{padding:14,gap:12}} renderItem={({item})=><ProductCard product={item} width={cardWidth}/>} keyExtractor={p=>p._id} ListEmptyComponent={<EmptyState icon="search-outline" title={q?'No matches':'Find your favourites'} message={q?'Check the spelling or try a broader term.':'Search by product, category or brand.'}/>}/></Screen>}
