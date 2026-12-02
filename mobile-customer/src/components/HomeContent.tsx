import { gridCardWidth } from '@/lib/layout';
import { useEffect, useRef, useState } from 'react';
import { Ionicons } from '@expo/vector-icons';
import { AccessibilityInfo, Image, ImageBackground, Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions, type ScrollViewInstance } from 'react-native';
import { router } from 'expo-router';
import { useIsFocused } from 'expo-router/react-navigation';
import { useShop } from '@/context/ShopContext';
import { mediaUrl } from '@/lib/api';
import { openStoreLink } from '@/lib/navigation';
import { ProductCard } from './ProductCard';
import { SectionTitle } from './Ui';
import { Video } from './Video';
import { colors } from '@/theme';
import type { Category, Product } from '@/types';
export function Banner({item, active = false, height, onVideoEnd}: {item: any; active?: boolean; height?: number; onVideoEnd?: () => void}) {
 const isHero = height !== undefined;
 const [muted, setMuted] = useState(true);
 const showVideo = !item.imageUrl && !!item.videoUrl;
 const title = item.title || 'Shop this collection';
 const subtitle = item.subtitle || item.line1;
 const open = () => openStoreLink(item.linkUrl || '#/products');

 const copy = !item.hideText && (
  <View pointerEvents={isHero ? "none" : undefined} style={[s.bannerText, isHero && heroStyles.copy, isHero && showVideo && heroStyles.videoCopy]}>
   {!!item.title && <Text numberOfLines={isHero ? 2 : undefined} style={[s.bannerTitle, isHero && heroStyles.title]}>{item.title}</Text>}
   {!!subtitle && <Text numberOfLines={isHero ? 1 : undefined} style={s.bannerSubtitle}>{subtitle}</Text>}
   {!!item.line2 && <Text numberOfLines={isHero ? 1 : undefined} style={s.bannerSubtitle}>{item.line2}</Text>}
   {isHero ? (
    <Text style={heroStyles.action}>{item.linkLabel || 'Shop now'} →</Text>
   ) : (
    <Pressable accessibilityRole="link" onPress={open} style={s.bannerButton}>
     <Text style={s.buttonText}>{item.linkLabel || 'Shop now'} →</Text>
    </Pressable>
   )}
  </View>
 );
 const bannerLink = (isHero || (item.hideText && item.linkUrl)) && (
  <Pressable accessibilityRole="link" accessibilityLabel={title} onPress={open} style={StyleSheet.absoluteFill} />
 );

 return (
  <View style={[s.banner, isHero && {height, minHeight: 0, borderRadius: 14}]}>
   {item.imageUrl ? (
    <ImageBackground source={{uri: mediaUrl(item.imageUrl)}} style={s.bannerImage} resizeMode={isHero ? "contain" : "cover"} />
   ) : showVideo ? (
    <View style={StyleSheet.absoluteFill}>
     <Video key={item.videoUrl} url={item.videoUrl} active={active} height={height} banner={isHero} muted={muted} onEnd={onVideoEnd}>
      {isHero && <>{copy}{bannerLink}</>}
     </Video>
    </View>
   ) : null}
   {!(isHero && showVideo) && <>{copy}{bannerLink}</>}
   {isHero && showVideo && (
    <Pressable
     accessibilityRole="button"
     accessibilityLabel={muted ? 'Unmute hero video' : 'Mute hero video'}
     onPress={() => setMuted(value => !value)}
     style={heroStyles.sound}
    >
     <Ionicons name={muted ? 'volume-mute-outline' : 'volume-high-outline'} size={22} color="white" />
    </Pressable>
   )}
  </View>
 );
}

const heroStyles = StyleSheet.create({
 videoCopy: {...StyleSheet.absoluteFill, justifyContent: 'flex-end', backgroundColor: 'rgba(0,35,15,.25)'},
 sound: {position: 'absolute', top: 6, right: 6, zIndex: 2, width: 44, height: 44, alignItems: 'center', justifyContent: 'center', borderRadius: 22, backgroundColor: 'rgba(0,0,0,.7)'},
 copy: {flex: 1, minHeight: 0, paddingHorizontal: 14, paddingVertical: 8, gap: 4},
 title: {fontSize: 20},
 action: {color: 'white', fontWeight: '700'},
});
export function ContentSections({sections}:{sections:any[]}) {
 const {width}=useWindowDimensions();const tablet=width>=768;
 return <View style={{gap:24}}>{sections.map((section,index)=><View key={section._id||index} style={{gap:12}}>{section.title&&<Text style={s.title}>{section.title}</Text>}{section.subtitle&&<Text style={s.muted}>{section.subtitle}</Text>}<View style={s.grid}>{(section.items||[]).map((item:any,i:number)=><View key={item._id||i} style={[s.contentCard,{width:tablet?`${100/Math.min(4,section.columns||2)-2}%`:'100%'}]}>{item.imageUrl&&item.type!=='text'&&<Image source={{uri:mediaUrl(item.imageUrl)}} style={{width:'100%',aspectRatio:item.imageWidth&&item.imageHeight?item.imageWidth/item.imageHeight:1.8}} resizeMode="cover"/>}{item.type!=='image'&&<View style={{padding:16,gap:8}}>{item.title&&<Text style={s.title}>{item.title}</Text>}{item.text&&<Text style={s.muted}>{plainText(item.text)}</Text>}</View>}{item.linkUrl&&<Pressable onPress={()=>openStoreLink(item.linkUrl)} style={{padding:16}}><Text style={s.link}>{item.linkLabel||'Explore'} →</Text></Pressable>}</View>)}</View></View>)}</View>;
}
export const plainText=(html='')=>html.replace(/<\/(p|div|h[1-6]|li)>|<br\s*\/?\s*>/gi,'\n').replace(/<[^>]*>/g,'').replace(/&nbsp;/g,' ').replace(/&amp;/g,'&').replace(/&lt;/g,'<').replace(/&gt;/g,'>').replace(/&quot;/g,'"').replace(/&#39;/g,"'").trim();
export function ProductGrid({products,columns=2}:{products:Product[];columns?:number}) {
 const {width}=useWindowDimensions();const [container,setContainer]=useState(0);const count=width>=768?Math.min(5,Math.max(3,columns)):2;
 const cardWidth=gridCardWidth(container||Math.min(width,1200)-32,count);
 return <View onLayout={event=>setContainer(event.nativeEvent.layout.width)} style={[s.grid,{width:'100%'}]}>{products.map(p=><ProductCard key={p._id} product={p} width={cardWidth}/>)}</View>;
}
function CategoryCarousel({title, categories, products}: {title: string; categories: Category[]; products: Product[]}) {
  const {categoryCatalog} = useShop();
  const categoryGap = 8;
  const focused = useIsFocused();
  const [viewport, setViewport] = useState(0);
  const [reduceMotion, setReduceMotion] = useState(true);
  const scrollRef = useRef<ScrollViewInstance>(null);
  const offset = useRef(0);
  const touching = useRef(false);
  const resumeAfter = useRef(0);
  const categoryWidth = Math.max(1, (viewport - categoryGap * 3) / 4);
  const step = categoryWidth + categoryGap;
  const lastIndex = categories.length - 4;
  const pause = () => { resumeAfter.current = Date.now() + 3200; };

  useEffect(() => {
   let active = true;
   AccessibilityInfo.isReduceMotionEnabled().then(value => {
    if (active) setReduceMotion(value);
   }).catch(() => {});
   const subscription = AccessibilityInfo.addEventListener('reduceMotionChanged', setReduceMotion);
   return () => { active = false; subscription.remove(); };
  }, []);

  useEffect(() => {
   if (!focused || reduceMotion || !viewport || lastIndex <= 0) return;
   const timer = setInterval(() => {
    if (touching.current || Date.now() < resumeAfter.current) return;
    const current = Math.round(Math.max(0, offset.current) / step);
    const next = current >= lastIndex ? 0 : current + 1;
    scrollRef.current?.scrollTo({x: next * step, animated: next !== 0});
   }, 3200);
   return () => clearInterval(timer);
  }, [focused, reduceMotion, viewport, step, lastIndex]);
  return (
   <View onLayout={event => setViewport(event.nativeEvent.layout.width)}>
    <SectionTitle title={title} action="View all categories" onAction={() => router.push('/categories')} />
    <ScrollView
     ref={scrollRef}
     horizontal
     showsHorizontalScrollIndicator={false}
     contentContainerStyle={{gap: categoryGap}}
     scrollEventThrottle={32}
     onScroll={event => { offset.current = event.nativeEvent.contentOffset.x; }}
     onTouchStart={() => { touching.current = true; pause(); }}
     onTouchEnd={() => { touching.current = false; pause(); }}
     onTouchCancel={() => { touching.current = false; pause(); }}
     onScrollEndDrag={pause}
    >
     {categories.map(category => {
      const image = category.imageUrl || products.find(product => categoryCatalog.rootFor(product.category)?._id === category._id)?.mainImage;
      return (
       <Pressable
        key={category._id}
        accessibilityRole="link"
        onPress={() => router.push({pathname: '/(tabs)/shop', params: {category: category._id}})}
        style={[s.category, {width: categoryWidth}]}
       >
        <View style={s.categoryIcon}>
         {image ? (
          <Image source={{uri: mediaUrl(image)}} style={s.categoryImage} />
         ) : <Ionicons name="grid-outline" size={20} color={colors.muted} />}
        </View>
        <Text numberOfLines={2} style={s.categoryLabel}>{category.name}</Text>
       </Pressable>
      );
     })}
    </ScrollView>
   </View>
  );
}
export function HomeSection({section}:{section:any}) {
 const {store,categoryCatalog}=useShop();const {width}=useWindowDimensions();const products=store.products.filter(p=>p.displayType!=='Reel');const settings=store.settings;
 if(section.type==='browse_collections'){
  const ids = new Set((section.categories || []).map((category: Category | string) => categoryCatalog.rootFor(category)?._id));
  const productRoots = new Set(products.map(product => categoryCatalog.rootFor(product.category)?._id));
  const categories = categoryCatalog.roots.filter(category => (!ids.size || ids.has(category._id)) && productRoots.has(category._id));
  return <CategoryCarousel title={section.title || 'Browse collections'} categories={categories} products={products} />;
 }
 if(section.type==='seasonal_banner')return <ContentSections sections={(store.contentSections||[]).filter(s=>s.locations?.includes('home_before_new_arrivals')&&s.items?.some((i:any)=>i.imageUrl))}/>;
 if(section.type==='new_arrivals')return <View style={{gap:24}}><View><SectionTitle title={section.title||'New arrivals'} action="View all" onAction={()=>router.push('/(tabs)/shop')}/>{section.subtitle&&<Text style={s.muted}>{section.subtitle}</Text>}<ProductGrid products={products.slice(0,Math.max(6,(section.columns||3)*2))} columns={width>=768?(section.columns||3):(settings.mobileProductGridSize||2)}/></View>{!!store.featuredProducts.length&&<View><SectionTitle title="Featured products" action="View all" onAction={()=>router.push({pathname:'/(tabs)/shop',params:{featured:'true'}})}/><ProductGrid products={store.featuredProducts} columns={2}/></View>}</View>;
 if (section.type === 'category_products') {
  const configured = section.categories?.length ? section.categories : [section.category];
  const categories = new Map<string, Category>();
  for (const entry of configured) {
   const category = categoryCatalog.rootFor(entry);
   if (category) categories.set(category._id, category);
  }
  if (!categories.size) return null;
  return <View style={{gap:24}}>{[...categories.values()].map(category => {
   const list = products.filter(product => categoryCatalog.rootFor(product.category)?._id === category._id).slice(0, section.productLimit || 6);
   if (!list.length) return null;
   return <View key={category._id}>
    <SectionTitle title={category.name} action="View all" onAction={() => router.push({pathname:'/(tabs)/shop',params:{category:category._id}})} />
    {section.subtitle && <Text style={s.muted}>{section.subtitle}</Text>}
    <ProductGrid products={list} columns={width>=768?(section.columns||3):(section.mobileColumns||2)} />
   </View>;
  })}</View>;
 }
 if(section.type==='promo_banner')return settings.promoBanner?.isActive===false?null:<Banner item={settings.promoBanner||{}}/>;
 if(section.type==='custom_content')return <ContentSections sections={[section]}/>;
 if(section.type==='custom_banner')return <View style={{gap:12}}>{(section.items?.some((i:any)=>i.imageUrl)?section.items:[section.banner]).filter((i:any)=>i?.imageUrl).map((i:any,index:number)=><Pressable key={index} onPress={()=>i.linkUrl&&openStoreLink(i.linkUrl)}><Image source={{uri:mediaUrl(i.imageUrl)}} style={{width:'100%',aspectRatio:i.imageWidth&&i.imageHeight?i.imageWidth/i.imageHeight:width<768?1.5:2.3,borderRadius:18}} resizeMode={width<768?'cover':'contain'}/></Pressable>)}</View>;
 if(section.type==='blog')return <View><SectionTitle title={section.title||'From the journal'}/>{section.subtitle&&<Text style={s.muted}>{section.subtitle}</Text>}<ScrollView horizontal contentContainerStyle={{gap:14}} showsHorizontalScrollIndicator={false}>{(store.blogPosts||[]).map(post=><Pressable key={post._id||post.slug} style={s.blog} onPress={()=>router.push({pathname:'/blog/[slug]',params:{slug:post.slug}})}><Image source={{uri:mediaUrl(post.coverImage||post.imageUrl||post.featuredImage)}} style={{height:150,width:'100%'}}/><View style={{padding:14,gap:8}}><Text style={s.benefitTitle}>{post.title}</Text><Text numberOfLines={3} style={s.muted}>{plainText(post.excerpt||post.summary)}</Text></View></Pressable>)}</ScrollView></View>;
 if(section.type==='instagram')return <View style={{gap:14}}><Text style={s.title}>Follow on Instagram</Text><Text style={s.link}>@commerceops.store</Text><ScrollView horizontal contentContainerStyle={{gap:12}}>{[1,2,3,4,5,6].map(i=><Pressable key={i} onPress={()=>router.push('/contact')}><Image source={{uri:mediaUrl(`/images/e-commerce/home/insta${i}.jpg`)}} style={{width:150,height:150,borderRadius:14}}/></Pressable>)}</ScrollView></View>;
 return null;
}
const s=StyleSheet.create({grid:{flexDirection:'row',flexWrap:'wrap',gap:12},categories:{flexDirection:'row',flexWrap:'wrap',gap:12},title:{fontSize:21,fontWeight:'800',color:colors.ink},muted:{color:colors.muted,lineHeight:22,marginBottom:8},link:{color:colors.primary,fontWeight:'800'},contentCard:{backgroundColor:'white',borderRadius:16,overflow:'hidden'},banner:{minHeight:260,borderRadius:22,overflow:'hidden',backgroundColor:colors.primaryDark},bannerImage:{...StyleSheet.absoluteFill},bannerText:{padding:24,backgroundColor:'rgba(0,35,15,.5)',gap:8,minHeight:260,justifyContent:'center'},bannerTitle:{color:'white',fontSize:30,fontWeight:'900',maxWidth:520},bannerSubtitle:{color:'white',fontSize:15,lineHeight:22,maxWidth:520},bannerButton:{backgroundColor:'white',borderRadius:12,padding:13,alignSelf:'flex-start',marginTop:8},buttonText:{color:colors.primary,fontWeight:'800'},benefit:{backgroundColor:'white',padding:16,borderRadius:14,gap:6,flexGrow:1},benefitTitle:{fontWeight:'800',color:colors.ink,fontSize:15,textAlign:'center'},category:{gap:5,alignItems:'center'},categoryIcon:{width:40,height:40,borderRadius:12,overflow:'hidden',backgroundColor:colors.primarySoft,alignItems:'center',justifyContent:'center'},categoryImage:{width:'100%',height:'100%'},categoryLabel:{fontSize:12,fontWeight:'400',color:colors.muted,textAlign:'center'},blog:{width:260,borderRadius:16,backgroundColor:'white',overflow:'hidden'}});
