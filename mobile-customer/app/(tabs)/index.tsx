import { ShopBenefits } from '@/components/ShopBenefits';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useIsFocused } from 'expo-router/react-navigation';
import { router } from 'expo-router';
import { Pressable, RefreshControl, ScrollView, StyleSheet, Text, View, useWindowDimensions, type LayoutChangeEvent, type ScrollViewInstance } from 'react-native';
import { Screen } from '@/components/Screen';
import { AcceptedPayments } from '@/components/AcceptedPayments';
import { Banner, HomeSection } from '@/components/HomeContent';
import { Button, Field } from '@/components/Ui';
import { useShop } from '@/context/ShopContext';
import { api, mediaUrl } from '@/lib/api';
import { openStoreLink } from '@/lib/navigation';
import { plainText } from '@/components/HomeContent';
import { colors } from '@/theme';
const HOME_GUTTER = 16;
const HERO_ASPECT_RATIO = 1800 / 1000;
const defaults=['new_arrivals','blog'].map((type,sortOrder)=>({type,sortOrder,isActive:true}));
export default function Home(){
 const {store,loading,initialLoading,error,reload}=useShop();const {width}=useWindowDimensions();const focused=useIsFocused();const [slide,setSlide]=useState(0);const [email,setEmail]=useState('');const [status,setStatus]=useState('');const [busy,setBusy]=useState(false);const heroRef=useRef<ScrollViewInstance>(null);
 const slides=store.heroItems.length?store.heroItems:store.banner?[store.banner]:[];
 const [measuredHeroWidth, setMeasuredHeroWidth] = useState(0);
 const heroWidth = measuredHeroWidth || Math.min(width, 1200) - HOME_GUTTER * 2;
 const [heroInViewport, setHeroInViewport] = useState(false);
 const heroBounds = useRef<{ top: number; bottom: number } | null>(null);
 const viewport = useRef({ top: 0, height: 0 });
 const updateHeroVisibility = () => {
  const bounds = heroBounds.current;
  const { top, height } = viewport.current;
  setHeroInViewport(!!bounds && height > 0 && bounds.top < top + height && bounds.bottom > top);
 };

 const measureHero = ({ nativeEvent: { layout } }: LayoutChangeEvent) => {
  setMeasuredHeroWidth(layout.width);
  // The carousel dots below the media do not count toward video visibility.
  heroBounds.current = { top: layout.y, bottom: layout.y + layout.width / HERO_ASPECT_RATIO };
  updateHeroVisibility();
 };
 const activeSlide = Math.min(slide, Math.max(0, slides.length - 1));
 const activeSlideRef = useRef(activeSlide);
 activeSlideRef.current = activeSlide;
 const [dragging, setDragging] = useState(false);
 const draggingRef = useRef(false);
 const [visibleSlide, setVisibleSlide] = useState<number | null>(0);
 const visibleSlideRef = useRef<number | null>(0);
 const updateVisibleSlide = useCallback((index: number | null) => {
  if (visibleSlideRef.current === index) return;
  visibleSlideRef.current = index;
  setVisibleSlide(index);
 }, []);
 const updateHeroOffset = (offset: number) => {
  const index = Math.round(offset / heroWidth);
  const aligned = Math.abs(offset - index * heroWidth) <= 2;
  updateVisibleSlide(aligned && index >= 0 && index < slides.length ? index : null);
 };
 const currentBanner = slides[activeSlide];
 const currentIsVideo = !currentBanner?.imageUrl && !!currentBanner?.videoUrl;

 const showSlide = useCallback((index: number) => {
  if (index !== activeSlideRef.current) updateVisibleSlide(null);
  activeSlideRef.current = index;
  setSlide(index);
  heroRef.current?.scrollTo({ x: index * heroWidth, animated: true });
 }, [heroWidth, updateVisibleSlide]);

 const advanceSlide = useCallback((index: number) => {
  if (focused && !draggingRef.current && index === activeSlideRef.current && index === visibleSlideRef.current && slides.length > 1) {
   showSlide((index + 1) % slides.length);
  }
 }, [focused, showSlide, slides.length]);

 const beginHeroScroll = () => {
  draggingRef.current = true;
  setDragging(true);
 };

 const finishHeroScroll = (offset: number) => {
  const index = Math.max(0, Math.min(slides.length - 1, Math.round(offset / heroWidth)));
  activeSlideRef.current = index;
  setSlide(index);
  draggingRef.current = false;
  setDragging(false);
 };

 useEffect(() => {
  heroRef.current?.scrollTo({ x: activeSlideRef.current * heroWidth, animated: false });
  updateVisibleSlide(activeSlideRef.current);
 }, [heroWidth, slides.length, updateVisibleSlide]);
 useEffect(() => {
  if (!focused || dragging || visibleSlide !== activeSlide || currentIsVideo || slides.length < 2) return;
  const timer = setTimeout(() => advanceSlide(activeSlide), 5000);
  return () => clearTimeout(timer);
 }, [focused, dragging, currentIsVideo, slides.length, advanceSlide, activeSlide, visibleSlide]);
 const sections=[...(store.settings.homeSections?.length?store.settings.homeSections:defaults)].filter(s=>s.isActive!==false&&!['browse_collections','seasonal_banner','custom_banner','promo_banner','custom_content'].includes(s.type)).sort((a,b)=>(a.sortOrder||0)-(b.sortOrder||0));
 const subscribe=async()=>{setBusy(true);try{setStatus((await api.newsletter(email.trim())).message);setEmail('')}catch(e:any){setStatus(e.message)}finally{setBusy(false)}};
 return <Screen loading={initialLoading}><ScrollView
  refreshControl={<RefreshControl refreshing={loading} onRefresh={reload}/>}
  contentContainerStyle={s.content}
  scrollEventThrottle={16}
  onLayout={event => {
   viewport.current.height = event.nativeEvent.layout.height;
   updateHeroVisibility();
  }}
  onScroll={event => {
   viewport.current.top = event.nativeEvent.contentOffset.y;
   updateHeroVisibility();
  }}
 >
 <Pressable onPress={()=>router.push('/search')} style={s.search}><Text style={{color:colors.muted}}>⌕  Search products, brands and categories</Text></Pressable>
 {!!error&&<View style={s.error}><Text style={{color:colors.danger}}>{error}</Text><Button title="Retry" onPress={reload}/></View>}
 <HomeSection section={{type:'browse_collections',title:'Shop by category'}}/>
 {slides.length > 0 && (
  <View style={s.hero} onLayout={measureHero}>
   <ScrollView
    ref={heroRef}
    horizontal
    pagingEnabled
    showsHorizontalScrollIndicator={false}
    scrollEventThrottle={16}
    onScroll={event => updateHeroOffset(event.nativeEvent.contentOffset.x)}
    onScrollBeginDrag={beginHeroScroll}
    onScrollEndDrag={event => {
     const { contentOffset, targetContentOffset } = event.nativeEvent;
     updateHeroOffset(contentOffset.x);
     finishHeroScroll(targetContentOffset?.x ?? contentOffset.x);
    }}
    onMomentumScrollBegin={beginHeroScroll}
    onMomentumScrollEnd={event => {
     const offset = event.nativeEvent.contentOffset.x;
     updateHeroOffset(offset);
     finishHeroScroll(offset);
    }}
   >
    {slides.map((item, index) => (
     <View key={item._id || index} style={{ width: heroWidth }}>
      <Banner
       item={item}
       active={focused && heroInViewport && !dragging && activeSlide === index && visibleSlide === index}
       height={heroWidth / HERO_ASPECT_RATIO}
       onVideoEnd={slides.length > 1 ? () => advanceSlide(index) : undefined}
      />
     </View>
    ))}
   </ScrollView>
   {slides.length > 1 && (
    <View style={s.dots}>
     {slides.map((item, index) => (
      <Pressable
       key={item._id || index}
       accessibilityRole="button"
       accessibilityLabel={`Show banner ${index + 1}`}
       accessibilityState={{ selected: activeSlide === index }}
       onPress={() => {
        draggingRef.current = false;
        setDragging(false);
        showSlide(index);
       }}
       style={s.dotButton}
      >
       <View style={[s.dot, activeSlide === index && s.activeDot]} />
      </Pressable>
     ))}
    </View>
   )}
  </View>
 )}
 <HomeSection section={sections.find(section=>section.type==='new_arrivals')||{type:'new_arrivals'}}/>
 <ShopBenefits />
 {sections.filter(section=>!['new_arrivals','shipping_info'].includes(section.type)).map((section,index)=><HomeSection key={section._id||`${section.type}-${index}`} section={section}/>)}
 <View style={s.news}><Text style={s.title}>Stay in the loop</Text><Text style={s.muted}>Subscribe for new arrivals and offers.</Text><Field value={email} onChangeText={setEmail} keyboardType="email-address" autoCapitalize="none" placeholder="Email address"/><Button title="Subscribe" loading={busy} onPress={subscribe}/>{status&&<Text style={s.muted}>{status}</Text>}</View>
 <View style={{gap:12}}>{(store.settings.footerColumns||[]).map((column:any,index:number)=><View key={column._id||index} style={{gap:10}}><Text style={s.title}>{column.title}</Text>{column.type==='text'&&<Text style={s.muted}>{plainText(column.text)}</Text>}{column.type==='links'&&(column.links||[]).map((link:any,i:number)=><Pressable key={i} onPress={()=>openStoreLink(link.url)}><Text style={s.link}>{link.label} ›</Text></Pressable>)}</View>)}{(store.settings.pages||[]).filter((p:any)=>p.isActive&&['footer','both'].includes(p.menu)).map((p:any)=><Pressable key={p.slug} onPress={()=>router.push({pathname:'/page/[slug]',params:{slug:p.slug}})}><Text style={s.link}>{p.title} ›</Text></Pressable>)}<Pressable onPress={()=>router.push('/contact')}><Text style={s.link}>Contact us ›</Text></Pressable><AcceptedPayments methods={store.paymentMethods} labels={store.settings.footerDesign?.paymentLabels}/><Text style={s.muted}>{store.settings.copyrightText}</Text></View>
 </ScrollView></Screen>;
}
const s=StyleSheet.create({content:{padding:HOME_GUTTER,gap:16,paddingBottom:35},search:{padding:16,backgroundColor:'white',borderRadius:14,borderWidth:1,borderColor:colors.line},error:{backgroundColor:'#fff0f0',padding:14,gap:10,borderRadius:14},hero:{alignSelf:'stretch'},dots:{flexDirection:'row',flexWrap:'wrap',justifyContent:'center'},dotButton:{minWidth:22,height:24,alignItems:'center',justifyContent:'center',paddingHorizontal:4},dot:{width:10,height:4,borderRadius:2,backgroundColor:colors.line},activeDot:{width:22,backgroundColor:colors.primaryDark},news:{padding:22,borderRadius:20,backgroundColor:colors.primarySoft,gap:12},title:{fontSize:23,fontWeight:'900',color:colors.primaryDark},muted:{color:colors.muted,lineHeight:22},link:{color:colors.primary,fontWeight:'700'}});
