import { useCallback, useEffect, useRef, useState } from 'react';
import { useIsFocused } from 'expo-router/react-navigation';
import { router, useLocalSearchParams } from 'expo-router';
import { Alert, FlatList, Modal, Platform, Pressable, Share, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import * as FileSystem from 'expo-file-system/legacy';
import * as MediaLibrary from 'expo-media-library';
import { SellerShopLink } from '@/components/SellerShopLink';
import { ScreenLoading } from '@/components/ScreenLoading';
import { Video } from '@/components/Video';
import { Button, EmptyState } from '@/components/Ui';
import { useShop } from '@/context/ShopContext';
import { useAuth } from '@/context/AuthContext';
import { api, mediaUrl } from '@/lib/api';
import { HOUSE_STOREFRONT_ID, availableStock, money, productPrice, productSeller } from '@/lib/commerce';
import { colors } from '@/theme';
import type { Product } from '@/types';

function Reel({ product, active, height, bottomInset, muted, toggleSound }: { product: Product; active: boolean; height: number; bottomInset: number; muted: boolean; toggleSound: () => void }) {
  const { customer } = useAuth();
  const [engagement, setEngagement] = useState<any>({});
  const [text, setText] = useState('');
  const [error, setError] = useState('');
  const [commentsOpen, setCommentsOpen] = useState(false);
  const [paused, setPaused] = useState(false);
  const impressionRecorded = useRef(false);
  const { addToCart } = useShop();
  const [downloadStatus, setDownloadStatus] = useState<'idle'|'downloading'|'saved'>('idle');
  const [downloadError, setDownloadError] = useState('');
  const sourceUrl = product.videoUrl || product.media?.find(media => media.type === 'video')?.url || '';
  const reelUrl = mediaUrl(sourceUrl);
  const variant = product.variants?.find(item => item.sku && availableStock(product, item) > 0);
  const price = productPrice(product, variant);
  const originalPrice = Number(product.price);
  const savings = variant?.price === undefined && Number.isFinite(originalPrice) ? Math.max(0, originalPrice - price) : 0;
  const percentOff = savings > 0 && originalPrice > 0 ? Math.round(savings / originalPrice * 100) : 0;

  const buyNow = () => {
    if ((product.variants?.length || product.variationOptions?.length) ? !variant : availableStock(product) === 0) {
      Alert.alert('Out of stock', 'This product is currently out of stock.');
      return;
    }
    if (addToCart(product, variant)) router.push('/checkout');
  };

  useEffect(() => {
    api.engagement(product._id).then(setEngagement).catch(() => {});
    if (active) api.reelView(product._id).then(setEngagement).catch(() => {});
  }, [product._id, active]);

  useEffect(() => {
    if (!active || impressionRecorded.current) return;
    impressionRecorded.current = true;
    api.recordProductEngagement('impressions', product._id).catch(() => {
      impressionRecorded.current = false;
    });
  }, [active, product._id]);

  const run = async (action: () => Promise<any>) => {
    if (!customer) {
      router.push('/login');
      return;
    }
    try {
      setEngagement(await action());
      setText('');
      setError('');
    } catch (e: any) {
      setError(e.message);
    }
  };

  const downloadReel = async () => {
    if (!sourceUrl || downloadStatus === 'downloading') return;
    setDownloadStatus('downloading');
    setDownloadError('');
    const extension = sourceUrl.match(/\.(mp4|mov|webm|m4v)(?:[?#]|$)/i)?.[1]?.toLowerCase() || 'mp4';
    const filename = `reel-${product._id}.${extension}`;
    try {
      if (Platform.OS === 'web') {
        const response = await fetch(reelUrl);
        if (!response.ok) throw new Error('Reel download failed.');
        const blob = await response.blob();
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = filename;
        link.rel = 'noopener';
        document.body.appendChild(link);
        link.click();
        link.remove();
        setTimeout(() => URL.revokeObjectURL(url), 60000);
      } else {
        const permission = await MediaLibrary.requestPermissionsAsync(true, ['video']);
        if (!permission.granted) throw new Error('Allow video access to save this reel.');
        const directory = FileSystem.cacheDirectory || FileSystem.documentDirectory;
        if (!directory) throw new Error('Device storage is unavailable.');
        const temporaryFile = `${directory}${Date.now()}-${filename}`;
        try {
          const result = await FileSystem.downloadAsync(reelUrl, temporaryFile);
          if (result.status < 200 || result.status >= 300) throw new Error('Reel download failed.');
          await MediaLibrary.Asset.create(result.uri);
        } finally {
          await FileSystem.deleteAsync(temporaryFile, { idempotent: true }).catch(() => {});
        }
      }
      setDownloadStatus('saved');
    } catch (e: any) {
      setDownloadStatus('idle');
      setDownloadError(e.message || 'Unable to download reel.');
    }
  };

  return <View style={[s.reel, { height }]}>
    <View style={StyleSheet.absoluteFill}>
      <Video url={sourceUrl} active={active && !paused} height={height} fullScreen muted={muted} />
    </View>
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={paused ? 'Resume reel' : 'Pause reel'}
      disabled={!active}
      onPress={() => setPaused(value => !value)}
      style={s.playbackControl}
    >
      {active && paused && <View pointerEvents="none" style={s.resumeIcon}>
        <Ionicons name="play" size={30} color="white" />
      </View>}
    </Pressable>
    <View pointerEvents="box-none" style={[s.overlay, { paddingBottom: Math.max(bottomInset, 16) }]}>
      <View pointerEvents="box-none" style={[s.rightActions, { bottom: Math.max(bottomInset, 16) + 36 }]}>
        <Pressable accessibilityLabel={engagement.liked ? 'Unlike reel' : 'Like reel'} onPress={() => run(() => api.reelLike(product._id))} style={s.action}>
          <Ionicons name={engagement.liked ? 'heart' : 'heart-outline'} size={30} color={engagement.liked ? '#ff5268' : 'white'} />
          <Text style={s.actionLabel}>{engagement.likeCount || 'Like'}</Text>
        </Pressable>
        <Pressable accessibilityLabel="View comments" onPress={() => setCommentsOpen(true)} style={s.action}>
          <Ionicons name="chatbubble-ellipses-outline" size={27} color="white" />
          <Text style={s.actionLabel}>{engagement.commentCount ?? engagement.comments?.length ?? 'Comment'}</Text>
        </Pressable>
        <View style={s.action}>
          <Ionicons name="eye-outline" size={27} color="white" />
          <Text style={s.actionLabel}>{engagement.viewCount || 0}</Text>
        </View>
        <Pressable accessibilityLabel={muted ? 'Unmute reel' : 'Mute reel'} onPress={toggleSound} style={s.action}>
          <Ionicons name={muted ? 'volume-mute-outline' : 'volume-high-outline'} size={27} color="white" />
          <Text style={s.actionLabel}>{muted ? 'Sound off' : 'Sound on'}</Text>
        </Pressable>
        <Pressable accessibilityLabel="Share reel" onPress={() => Share.share({ message: `${product.name} · ${money(price)}\n${reelUrl}`, url: reelUrl })} style={s.action}>
          <Ionicons name="share-social-outline" size={26} color="white" />
          <Text style={s.actionLabel}>Share</Text>
        </Pressable>
        <Pressable accessibilityRole="button" accessibilityLabel="Download reel" disabled={downloadStatus === 'downloading'} onPress={downloadReel} style={s.action}>
          <Ionicons name={downloadStatus === 'saved' ? 'checkmark-circle-outline' : 'download-outline'} size={26} color="white" />
          <Text style={s.actionLabel}>{downloadStatus === 'downloading' ? 'Saving' : downloadStatus === 'saved' ? 'Saved' : 'Download'}</Text>
        </Pressable>
      </View>
      <View pointerEvents="box-none" style={s.productInfo}>
        <Pressable accessibilityRole="link" onPress={() => router.push({ pathname: '/product/[id]', params: { id: product._id, fromReels: '1' } })}>
          <Text numberOfLines={2} style={s.productName}>{product.name}</Text>
        </Pressable>
        <View style={s.priceRow} accessible accessibilityLabel={savings > 0 ? `Offer price ${money(price)}, original price ${money(originalPrice)}, save ${money(savings)}` : `Price ${money(price)}`}>
          <Text style={s.productPrice}>{money(price)}</Text>
          {savings > 0 && <>
            <Text style={s.originalPrice}>{money(originalPrice)}</Text>
            <Text style={s.offerBadge}>{percentOff > 0 ? `${percentOff}% OFF` : `Save ${money(savings)}`}</Text>
          </>}
        </View>
        {!!product.shortDescription && <Text numberOfLines={2} style={s.productDescription}>{product.shortDescription}</Text>}
        <Pressable accessibilityRole="button" onPress={buyNow} style={s.buyButton}>
          <Ionicons name="bag-handle-outline" size={18} color="white" />
          <Text style={s.buyText}>Buy Now</Text>
        </Pressable>
      </View>
      {!!error && <Text style={s.error}>{error}</Text>}
      {!!downloadError && <Text style={s.error}>{downloadError}</Text>}
    </View>
    <Modal visible={commentsOpen} transparent animationType="slide" onRequestClose={() => setCommentsOpen(false)}>
      <Pressable style={s.modalScrim} onPress={() => setCommentsOpen(false)} />
      <View style={[s.commentsSheet, { paddingBottom: Math.max(bottomInset, 16) }]}>
        <View style={s.commentsHeader}>
          <Text style={s.commentsTitle}>Comments</Text>
          <Pressable accessibilityLabel="Close comments" onPress={() => setCommentsOpen(false)}><Ionicons name="close" size={24} color="#17211d" /></Pressable>
        </View>
        <FlatList data={engagement.comments || []} keyExtractor={(comment: any, index) => comment._id || String(index)} ListEmptyComponent={<Text style={s.noComments}>Be the first to comment.</Text>} renderItem={({ item }: any) => <View style={s.commentItem}><Text style={s.commentAuthor}>{item.name || item.customer?.name || 'Customer'}</Text><Text style={s.commentText}>{item.text}</Text></View>} />
        <View style={s.commentComposer}>
          <TextInput value={text} onChangeText={setText} placeholder="Add a comment" maxLength={1000} style={s.commentInput} />
          <Pressable accessibilityLabel="Post comment" disabled={!text.trim()} onPress={() => run(() => api.reelComment(product._id, text))} style={s.sendButton}><Ionicons name="send" size={20} color={text.trim() ? '#176b43' : '#9aa39e'} /></Pressable>
        </View>
      </View>
    </Modal>
  </View>;
}

const viewabilityConfig = { itemVisiblePercentThreshold: 60 };

export default function Reels() {
  const { sellerId, sellerNumber } = useLocalSearchParams<{ sellerId?: string; sellerNumber?: string }>();
  const { store, loading, initialLoading, reload } = useShop();
  const focused = useIsFocused();
  const insets = useSafeAreaInsets();
  const list = useRef<FlatList<Product>>(null);
  const [height, setHeight] = useState(0);
  const [activeId, setActiveId] = useState<string | null>();
  const [muted, setMuted] = useState(true);
  const [searchOpen, setSearchOpen] = useState(false);
  const [query, setQuery] = useState('');
  const onViewableItemsChanged = useCallback(({ viewableItems }: { viewableItems: { item: Product }[] }) => {
    setActiveId(viewableItems[0]?.item._id ?? null);
  }, []);
  const sellerIdentifiers = [sellerId, sellerNumber].flatMap(id => id ? [id.toLowerCase()] : []);
  const reels = store.products.filter(product => {
    if (product.displayType !== 'Reel' || !(product.videoUrl || product.media?.some(media => media.type === 'video'))) return false;
    if (!sellerId) return true;
    if (sellerId === HOUSE_STOREFRONT_ID) return !productSeller(product);
    const seller = productSeller(product);
    return [seller?._id, seller?.id, seller?.sellerNumber].some(id => id && sellerIdentifiers.includes(id.toLowerCase()));
  });
  const term = query.trim().toLowerCase();
  const products = term ? reels.filter(product => {
    const category = typeof product.category === 'string' ? store.categories.find(item => item._id === product.category) : product.category;
    const parent = typeof category?.parent === 'string' ? store.categories.find(item => item._id === category.parent) : category?.parent;
    const seller = productSeller(product);
    return [product.name, product.sku, category?.name, parent?.name, seller?.companyName, seller?.businessName, seller?.name, seller?.sellerNumber, !seller && 'HRS Basket']
      .filter(Boolean).join(' ').toLowerCase().includes(term);
  }) : reels;
  const activeProduct = activeId === null ? undefined : products.find(product => product._id === activeId) || products[0];

  const changeQuery = (value: string) => {
    setQuery(value);
    if (value.trim().toLowerCase() !== term) {
      list.current?.scrollToOffset({ offset: 0, animated: false });
      setActiveId(undefined);
    }
  };

  if (initialLoading) return <ScreenLoading />;

  return <View style={s.screen} onLayout={event => setHeight(event.nativeEvent.layout.height)}>
    {height > 0 && <FlatList
      ref={list}
      data={products}
      keyExtractor={product => product._id}
      pagingEnabled
      keyboardShouldPersistTaps="handled"
      getItemLayout={(_, index) => ({ length: height, offset: height * index, index })}
      refreshing={loading}
      onRefresh={reload}
      onViewableItemsChanged={onViewableItemsChanged}
      viewabilityConfig={viewabilityConfig}
      renderItem={({ item }) => <Reel product={item} active={focused && !searchOpen && item._id === activeProduct?._id} height={height} bottomInset={insets.bottom} muted={muted} toggleSound={() => setMuted(value => !value)} />}
      ListEmptyComponent={<View style={[s.empty, { height, paddingTop: insets.top + 80 }]}><EmptyState title={term ? 'No matching reels' : 'No reels found'} message={term ? 'Try another category, seller, product name or SKU.' : 'Product videos uploaded by sellers will appear here.'} /><Button title={term ? 'Clear search' : 'Go to home'} onPress={() => term ? changeQuery('') : router.replace('/(tabs)')} /></View>}
    />}
    <View pointerEvents="box-none" style={[s.controls, { top: insets.top + 12, left: insets.left + 16, right: insets.right + 16 }]}>
      <Pressable accessibilityRole="button" accessibilityLabel={sellerId ? 'Back to seller shop' : 'Go to home'} onPress={() => {
        if (sellerId && router.canGoBack()) router.back();
        else if (sellerId) router.replace({ pathname: '/seller/[id]', params: { id: sellerId } });
        else router.replace('/(tabs)');
      }} style={s.homeButton}>
        <Ionicons name={sellerId ? 'arrow-back' : 'home-outline'} size={20} color="white" />
        <Text style={s.homeText}>{sellerId ? 'Seller shop' : 'Home'}</Text>
      </Pressable>
      <View style={s.rightControls}>
        <Pressable accessibilityRole="button" accessibilityLabel={searchOpen ? 'Close reel search' : 'Search reels'} onPress={() => setSearchOpen(value => !value)} style={s.homeButton}>
          <Ionicons name={searchOpen ? 'close' : 'search'} size={22} color="white" />
        </Pressable>
        {activeProduct && <SellerShopLink product={activeProduct} iconOnly />}
      </View>
    </View>
    {searchOpen && <View style={[s.searchBar, { top: insets.top + 64 }]}>
      <TextInput autoFocus value={query} onChangeText={changeQuery} onSubmitEditing={() => setSearchOpen(false)} accessibilityLabel="Search reels" placeholder="Search category, seller or product" placeholderTextColor="#686868" returnKeyType="search" style={s.searchInput} />
      {!!query && <Pressable accessibilityRole="button" onPress={() => changeQuery('')} style={s.clearButton}><Text>Clear</Text></Pressable>}
    </View>}
  </View>;
}

const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#000' },
  reel: { backgroundColor: '#000', justifyContent: 'flex-end' },
  playbackControl: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center' },
  resumeIcon: { width: 60, height: 60, borderRadius: 30, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(0,0,0,.72)' },
  overlay: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, justifyContent: 'flex-end', paddingHorizontal: 16 },
  productInfo: { marginRight: 50, gap: 5, padding: 14, borderRadius: 14, backgroundColor: 'rgba(0,0,0,.58)' },
  productName: { fontSize: 18, fontWeight: '900', color: 'white' },
  priceRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: 9, rowGap: 4 },
  productPrice: { fontSize: 24, fontWeight: '900', color: '#acffc7' },
  originalPrice: { fontSize: 14, fontWeight: '700', color: '#f4e8ee', textDecorationLine: 'line-through' },
  offerBadge: { fontSize: 11, fontWeight: '900', color: '#592b00', backgroundColor: '#ffcf69', paddingHorizontal: 8, paddingVertical: 4, borderRadius: 8, overflow: 'hidden' },
  productDescription: { color: 'white', fontSize: 12, marginTop: 2 },
  buyButton: { alignSelf: 'flex-start', flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 6, paddingHorizontal: 15, paddingVertical: 10, borderRadius: 22, backgroundColor: '#176b43' },
  buyText: { color: 'white', fontWeight: '800' },
  rightActions: { position: 'absolute', right: 4, alignItems: 'center', gap: 10 },
  action: { width: 58, minHeight: 44, alignItems: 'center', gap: 3 },
  actionLabel: { color: 'white', fontSize: 11, fontWeight: '800', textShadowColor: 'rgba(0,0,0,.8)', textShadowRadius: 5 },
  modalScrim: { flex: 1, backgroundColor: 'rgba(0,0,0,.5)' },
  commentsSheet: { maxHeight: '65%', paddingHorizontal: 18, paddingTop: 16, gap: 12, borderTopLeftRadius: 20, borderTopRightRadius: 20, backgroundColor: 'white' },
  commentsHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingBottom: 10, borderBottomWidth: 1, borderColor: '#e1e7e3' },
  commentsTitle: { fontSize: 18, fontWeight: '900', color: '#17211d' },
  noComments: { paddingVertical: 18, color: '#68746e', textAlign: 'center' },
  commentItem: { paddingVertical: 10, borderBottomWidth: 1, borderColor: '#edf0ee' },
  commentAuthor: { fontSize: 13, fontWeight: '800', color: '#17211d' },
  commentText: { paddingTop: 3, color: '#46514b' },
  commentComposer: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingTop: 10, borderTopWidth: 1, borderColor: '#e1e7e3' },
  commentInput: { flex: 1, height: 44, paddingHorizontal: 14, borderWidth: 1, borderColor: '#dfe7e2', borderRadius: 22, color: '#17211d' },
  sendButton: { width: 42, height: 42, alignItems: 'center', justifyContent: 'center' },
  error: { color: '#ffb5b5' },
  controls: { position: 'absolute', left: 16, right: 16, flexDirection: 'row', justifyContent: 'space-between' },
  rightControls: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  searchBar: { position: 'absolute', left: 16, right: 16, flexDirection: 'row', borderRadius: 12, backgroundColor: 'white' },
  searchInput: { flex: 1, minHeight: 48, paddingHorizontal: 12, color: '#17211d' },
  clearButton: { justifyContent: 'center', paddingHorizontal: 12 },
  homeButton: { minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 7, paddingHorizontal: 14, paddingVertical: 10, borderRadius: 22, backgroundColor: 'rgba(0,0,0,.65)' },
  homeText: { color: 'white', fontWeight: '800' },
  empty: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: 'white', gap: 16 },
});
