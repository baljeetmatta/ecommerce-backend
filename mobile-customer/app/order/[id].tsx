import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState, Linking, Modal, Platform, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import * as DocumentPicker from 'expo-document-picker';
import { OrderPackages, OrderReturns, OrderSummary, OrderTrackingPanel } from '@/components/CustomerOrderPanels';
import { Screen } from '@/components/Screen';
import { Button, Chip, Field } from '@/components/Ui';
import { useAuth } from '@/context/AuthContext';
import { useShop } from '@/context/ShopContext';
import { api } from '@/lib/api';
import { canCancelOrder, canReturn, canReview, mergeTrackingOrder, orderProductId, paymentMode } from '@/lib/orderDetails';
import type { Order, OrderTracking, ReturnEvidence } from '@/types';
import { colors } from '@/theme';

const reasons = ['Damaged product', 'Wrong item received', 'Product not as described', 'Quality issue', 'Other'];
const evidenceTypes = ['Unboxing Photo', 'Unboxing Video', 'Product Damage Video', 'Product Label Photo'];
const errorText = (error: unknown) => error instanceof Error ? error.message : 'Something went wrong. Please try again.';
type OrderAction = { kind: 'cancel' } | { kind: 'return' | 'review'; index: number };

export default function OrderDetail() {
 const { id, number, view, action, item } = useLocalSearchParams<{ id: string; number?: string; view?: string; action?: string; item?: string }>();
 const { ready, customer } = useAuth();
 useFocusEffect(useCallback(() => {
  if (ready && !customer) router.replace('/login');
 }, [ready, customer]));
 if (!ready || !customer) return <Screen title="Order details" back loading>{null}</Screen>;
 if (!id) return <Screen title="Order details" back><Text style={styles.error}>Order ID is missing.</Text></Screen>;
 return <CustomerOrder key={`${customer.id || customer._id}:${id}:${view || 'details'}`} id={id} number={number} isTracking={view === 'tracking'} requestedAction={action} requestedItem={item} />;
}

function CustomerOrder({ id, number, isTracking, requestedAction, requestedItem }: { id: string; number?: string; isTracking: boolean; requestedAction?: string; requestedItem?: string }) {
 const { store } = useShop();
 const [order, setOrder] = useState<Order>();
 const [tracking, setTracking] = useState<OrderTracking>();
 const [detailError, setDetailError] = useState('');
 const [trackingError, setTrackingError] = useState('');
 const [linkError, setLinkError] = useState('');
 const [loading, setLoading] = useState(false);
 const [message, setMessage] = useState('');
 const [action, setAction] = useState<OrderAction>();
 const orderRef = useRef<Order | undefined>(undefined);
 const request = useRef({ active: false, pending: false, revision: 0 });
 const openedRequestedAction = useRef(false);

 const refresh = useCallback(async (force = false) => {
  if (!request.current.active || (request.current.pending && !force)) return;
  const revision = ++request.current.revision;
  const current = () => request.current.active && revision === request.current.revision;
  request.current.pending = true;
  setLoading(true);
  setDetailError('');
  setTrackingError('');

  // Render the order as soon as the authenticated detail request is ready.
  const detail = api.order(id).then(result => {
   if (!current()) return;
   orderRef.current = result.order;
   setOrder(result.order);
  }).catch(error => { if (current()) setDetailError(errorText(error)); });
  const history = api.tracking(id).then(async result => {
   await detail;
   if (!current()) return;
   setTracking(result);
   if (!result.order) return;
   const snapshot = mergeTrackingOrder(orderRef.current, result.order);
   orderRef.current = snapshot;
   setOrder(snapshot);
   setDetailError('');
  }).catch(error => { if (current()) setTrackingError(errorText(error)); });
  await Promise.all([detail, history]);
  if (current()) {
   request.current.pending = false;
   setLoading(false);
  }
 }, [id]);

 useFocusEffect(useCallback(() => {
  request.current.active = true;
  void refresh();
  const timer = setInterval(() => {
   if (AppState.currentState === 'active') void refresh();
  }, 30000);
  const subscription = AppState.addEventListener('change', state => { if (state === 'active') void refresh(); });
  const refreshWeb = () => { if (!document.hidden) void refresh(); };
  if (Platform.OS === 'web') document.addEventListener('visibilitychange', refreshWeb);
  return () => {
   request.current.active = false;
   request.current.pending = false;
   request.current.revision++;
   clearInterval(timer);
   subscription.remove();
   if (Platform.OS === 'web') document.removeEventListener('visibilitychange', refreshWeb);
  };
 }, [refresh]));

 useEffect(() => {
  if (!order || !requestedAction || openedRequestedAction.current) return;
  openedRequestedAction.current = true;
  if (requestedAction === 'cancel' && canCancelOrder(order)) {
   setAction({ kind: 'cancel' });
   return;
  }
  const index = Number(requestedItem);
  const item = Number.isSafeInteger(index) ? order.items[index] : undefined;
  if (item && requestedAction === 'return' && canReturn(item, order)) setAction({ kind: 'return', index });
  if (item && requestedAction === 'review' && canReview(item, order)) setAction({ kind: 'review', index });
 }, [order, requestedAction, requestedItem]);

 const openTracking = () => router.push({ pathname: '/order/[id]', params: { id, number: order?.orderNumber || number, view: 'tracking' } });
 const openProduct = (productId: string) => router.push({ pathname: '/product/[id]', params: { id: productId } });
 const openLink = async (url: string) => {
  setLinkError('');
  try {
   if (!/^https?:\/\//i.test(url)) throw new Error('This link is unavailable.');
   await Linking.openURL(url);
  } catch (error) { setLinkError(errorText(error)); }
 };
 const completeAction = (notice: string, updated?: Order) => {
  setAction(undefined);
  setMessage(notice);
  if (updated && orderRef.current) {
   const snapshot = mergeTrackingOrder(orderRef.current, updated);
   orderRef.current = snapshot;
   setOrder(snapshot);
   setTracking({ activities: snapshot.timeline });
  }
  void refresh(true);
 };
 const panel = order && { order, logo: store.settings.logoUrl || store.settings.footerLogoUrl, onProduct: openProduct, onLink: openLink };

 const summary = panel && <>
  <OrderSummary {...panel} showItems={isTracking} />
  <OrderReturns {...panel} onReturn={index => setAction({ kind: 'return', index })} />
 </>;

 return <Screen title={isTracking ? 'Order Tracking' : 'Order details'} back style={styles.screen} loading={!order && !detailError}>
  <ScrollView refreshControl={<RefreshControl refreshing={loading} onRefresh={() => void refresh()} />} contentContainerStyle={styles.content}>
   {!!detailError && <View style={styles.card}><Text accessibilityRole="alert" style={styles.error}>{detailError}</Text><Button title="Retry" variant="outline" onPress={() => void refresh(true)} /></View>}
   {!!message && <Text accessibilityLiveRegion="polite" style={styles.notice}>{message}</Text>}
   {!!linkError && <Text accessibilityRole="alert" style={styles.error}>{linkError}</Text>}
   {panel && (isTracking
    ? <OrderTrackingPanel {...panel} tracking={tracking} loading={loading} error={trackingError} onRefresh={() => void refresh(true)}>
      {summary}
      <Text style={styles.mode}>Payment mode: <Text style={styles.tabText}>{paymentMode(panel.order)}</Text></Text>
     </OrderTrackingPanel>
    : <>
      <OrderPackages {...panel} onTrack={openTracking} onCancel={() => setAction({ kind: 'cancel' })} onItemAction={(kind, index) => setAction({ kind, index })} />
      {summary}
     </>)}
  </ScrollView>
  {action && order && <OrderActionDialog action={action} order={order} onClose={() => setAction(undefined)} onComplete={completeAction} />}
 </Screen>;
}

function OrderActionDialog({ action, order, onClose, onComplete }: { action: OrderAction; order: Order; onClose: () => void; onComplete: (message: string, order?: Order) => void }) {
 const item = 'index' in action ? order.items[action.index] : undefined;
 const [reason, setReason] = useState(action.kind === 'return' ? reasons[0] : '');
 const [category, setCategory] = useState(evidenceTypes[0]);
 const [comments, setComments] = useState('');
 const [evidence, setEvidence] = useState<ReturnEvidence[]>([]);
 const [challenge, setChallenge] = useState('');
 const [otp, setOtp] = useState('');
 const [rating, setRating] = useState(5);
 const [sellerRating, setSellerRating] = useState(5);
 const [busy, setBusy] = useState(false);
 const [error, setError] = useState('');
 const [notice, setNotice] = useState('');
 const run = async (operation: () => Promise<void>) => {
  setBusy(true);
  setError('');
  try { await operation(); }
  catch (failure) { setError(errorText(failure)); }
  finally { setBusy(false); }
 };
 const upload = () => run(async () => {
  const video = category.includes('Video');
  const picked = await DocumentPicker.getDocumentAsync({ type: video ? 'video/*' : 'image/*', copyToCacheDirectory: true });
  if (picked.canceled || !picked.assets[0]) return;
  const result = await api.upload(picked.assets[0], video);
  setEvidence(previous => [...previous, { category, url: result.url }]);
 });
 const submit = () => run(async () => {
  if (action.kind === 'cancel') {
   if (!challenge) {
    const result = await api.cancelOrderOtp(order._id);
    setChallenge(result.challengeId);
    setNotice(result.message || 'Enter the code sent to your email.');
    return;
   }
   const result = await api.cancelOrder(order._id, { reason: reason.trim(), otpChallengeId: challenge, otp });
   onComplete(result.message || 'Order cancelled.', result.order);
   return;
  }
  const productId = item && orderProductId(item);
  if (!productId) throw new Error('Product unavailable.');
  if (action.kind === 'return') {
   await api.returnItem(order._id, productId, { reason, comments: comments.trim(), evidence });
   onComplete('Return request submitted.');
  } else {
   const result = await api.createReview(productId, { rating, sellerRating, comment: comments.trim() });
   onComplete(result.message || 'Review submitted for approval.');
  }
 });
 const review = action.kind === 'review';
 const cancel = action.kind === 'cancel';
 const title = cancel ? 'Cancel order' : review ? 'Write a product review' : 'Request return';
 return <Modal visible animationType="slide" onRequestClose={() => { if (!busy) onClose(); }}>
  <SafeAreaView edges={['top', 'bottom']} style={styles.modal}>
   <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.content}>
    <Text accessibilityRole="header" style={styles.title}>{title}</Text>
    <Text style={styles.tabText}>{item?.name || order.orderNumber}</Text>
    {!!error && <Text accessibilityRole="alert" style={styles.error}>{error}</Text>}
    {!!notice && <Text accessibilityLiveRegion="polite" style={styles.notice}>{notice}</Text>}
    {cancel ? <>
     <Field label="Cancellation reason" value={reason} onChangeText={setReason} maxLength={500} multiline editable={!busy} />
     {!!challenge && <Field label="Email verification code" value={otp} onChangeText={value => setOtp(value.replace(/\D/g, '').slice(0, 6))} keyboardType="number-pad" textContentType="oneTimeCode" maxLength={6} />}
     {!!challenge && <Button title="Request a new code" variant="outline" disabled={busy} onPress={() => run(async () => {
      const result = await api.cancelOrderOtp(order._id);
      setChallenge(result.challengeId);
      setOtp('');
      setNotice(result.message || 'A new code was sent to your email.');
    })} />}
    <Button title={challenge ? 'Confirm cancellation' : 'Send verification code'} loading={busy} disabled={reason.trim().length < 3 || (!!challenge && otp.length !== 6)} onPress={submit} />
    </> : review ? <>
     <Text>Product rating</Text>
     <View style={styles.chips}>{[1, 2, 3, 4, 5].map(value => <Chip key={value} label={`${value} ★`} selected={rating === value} onPress={() => setRating(value)} />)}</View>
     <Text>Seller rating</Text>
     <View style={styles.chips}>{[1, 2, 3, 4, 5].map(value => <Chip key={value} label={`${value} ★`} selected={sellerRating === value} onPress={() => setSellerRating(value)} />)}</View>
     <Field label="Review" value={comments} onChangeText={setComments} maxLength={2000} multiline />
     <Button title="Submit ratings" loading={busy} disabled={!comments.trim()} onPress={submit} />
    </> : <>
     <Text>Return reason</Text>
     <View style={styles.chips}>{reasons.map(value => <Chip key={value} label={value} selected={reason === value} onPress={() => setReason(value)} />)}</View>
     <Field label="Additional comments" value={comments} onChangeText={setComments} multiline />
     <Text>Evidence category</Text>
     <View style={styles.chips}>{evidenceTypes.map(value => <Chip key={value} label={value} selected={category === value} onPress={() => setCategory(value)} />)}</View>
     <Button title="Upload evidence" variant="outline" loading={busy} disabled={evidence.length >= 10} onPress={upload} />
     {evidence.map((entry, index) => <View key={`${entry.url}-${index}`} style={styles.card}><Text>{entry.category}</Text><Button title="Remove file" variant="outline" disabled={busy} onPress={() => setEvidence(previous => previous.filter((_, position) => position !== index))} /></View>)}
     <Button title="Submit return request" loading={busy} disabled={!evidence.length} onPress={submit} />
    </>}
    <Button title="Close" variant="outline" disabled={busy} onPress={onClose} />
   </ScrollView>
  </SafeAreaView>
 </Modal>;
}

const styles = StyleSheet.create({
 screen: { backgroundColor: '#fdfefd' },
 mode: { color: '#202423', fontSize: 15 },
 content: { padding: 16, paddingBottom: 40, gap: 14, maxWidth: 780, width: '100%', alignSelf: 'center' },
 title: { fontSize: 25, fontWeight: '900', color: colors.ink },
 card: { padding: 14, borderRadius: 12, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.surface, gap: 10 },
 tabText: { fontWeight: '800', color: colors.ink },
 error: { color: colors.danger },
 notice: { padding: 12, color: colors.primaryDark, backgroundColor: colors.primarySoft, borderRadius: 10 },
 modal: { flex: 1, backgroundColor: colors.canvas },
 chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
});
