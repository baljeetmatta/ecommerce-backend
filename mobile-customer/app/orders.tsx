import { Ionicons } from '@expo/vector-icons';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import { FlatList, Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { Screen } from '@/components/Screen';
import { Button, EmptyState } from '@/components/Ui';
import { useAuth } from '@/context/AuthContext';
import { api, mediaUrl } from '@/lib/api';
import { canCancelOrder, canReturn, canReview, itemStatus, orderCancelled, orderDateTime, orderMoney, orderProductImage, paymentMethod, returnDeadline, statusKey } from '@/lib/orderDetails';
import type { Order } from '@/types';

export default function Orders() {
 const { customer, ready } = useAuth();
 useFocusEffect(useCallback(() => {
  if (ready && !customer) router.replace({ pathname: '/login', params: { redirect: '/orders' } });
 }, [ready, customer]));
 if (!ready || !customer) return <Screen title="Order History" back loading>{null}</Screen>;
 return <OrderHistory key={customer.id || customer._id || customer.email} />;
}

function OrderHistory() {
 const [orders, setOrders] = useState<Order[]>([]);
 const [page, setPage] = useState(1);
 const [pages, setPages] = useState(1);
 const [loading, setLoading] = useState(true);
 const [error, setError] = useState('');
 const request = useRef(0);
 const currentPage = useRef(1);
 const list = useRef<FlatList<Order>>(null);
 const load = useCallback(async (target: number) => {
  const version = ++request.current;
  setLoading(true);
  setError('');
  try {
   const result = await api.orders(target);
   if (version !== request.current) return;
   setOrders(result.items || []);
   if (target !== currentPage.current) list.current?.scrollToOffset({ offset: 0, animated: false });
   currentPage.current = target;
   setPage(target);
   setPages(result.pagination?.pages || 1);
  } catch (failure) {
   if (version === request.current) setError(failure instanceof Error ? failure.message : 'Unable to load your orders.');
  } finally {
   if (version === request.current) setLoading(false);
  }
 }, []);

 useFocusEffect(useCallback(() => {
  void load(currentPage.current);
  return () => { request.current++; };
 }, [load]));

 return <Screen title="Order History" back style={s.screen} loading={loading && orders.length === 0}>
  <FlatList
   ref={list}
   data={orders}
   keyExtractor={order => order._id}
   refreshing={loading}
   onRefresh={() => void load(page)}
   contentContainerStyle={s.list}
   ListHeaderComponent={<View style={s.heading}>
    <Text style={s.eyebrow}>YOUR PURCHASES</Text>
    <Text accessibilityRole="header" style={s.title}>Order History</Text>
    {!!error && <><Text accessibilityRole="alert" style={s.error}>{error}</Text><Button title="Retry" onPress={() => void load(page)} /></>}
   </View>}
   ListEmptyComponent={error ? undefined : <EmptyState title="No orders yet" message="Your purchases will appear here." />}
   renderItem={({ item }) => <HistoryCard order={item} />}
   ListFooterComponent={pages > 1 ? <View style={s.pagination}>
    <Button title="Previous" variant="outline" disabled={page <= 1 || loading} onPress={() => void load(page - 1)} />
    <Text style={s.muted}>{page} / {pages}</Text>
    <Button title="Next" variant="outline" disabled={page >= pages || loading} onPress={() => void load(page + 1)} />
   </View> : undefined}
  />
 </Screen>;
}

const badgeColors = {
 red: { color: '#9b2727', backgroundColor: '#ffe6e6' },
 yellow: { color: '#765000', backgroundColor: '#fff1ca' },
 green: { color: '#166534', backgroundColor: '#dcfce7' },
 blue: { color: '#1e40af', backgroundColor: '#dbeafe' },
 purple: { color: '#6b21a8', backgroundColor: '#f3e8ff' },
 teal: { color: '#115e59', backgroundColor: '#ccfbf1' },
 orange: { color: '#9a3412', backgroundColor: '#ffedd5' },
 gray: { color: '#374151', backgroundColor: '#f3f4f6' },
};

const statusColors: Partial<Record<string, keyof typeof badgeColors>> = {
 placed: 'red',
 pending: 'yellow',
 confirmed: 'blue',
 accepted: 'blue',
 processing: 'blue',
 packed: 'purple',
 readytodispatch: 'purple',
 readytoship: 'purple',
 shipped: 'teal',
 intransit: 'teal',
 outfordelivery: 'teal',
 delivered: 'green',
 completed: 'green',
 returnrequested: 'orange',
 returnapproved: 'orange',
 returned: 'orange',
 returnrejected: 'red',
 cancelled: 'red',
 canceled: 'red',
 rto: 'red',
};

function Status({ value, prefix }: { value: string; prefix?: string }) {
 const color = statusColors[statusKey(value)] ?? 'gray';
 return <Text style={[s.badge, !prefix && s.headerBadge, badgeColors[color]]}>{prefix}{value}</Text>;
}

function HistoryCard({ order }: { order: Order }) {
 const open = (view?: 'tracking', action?: 'cancel' | 'return' | 'review', index?: number) => router.push({
  pathname: '/order/[id]',
  params: { id: order._id, number: order.orderNumber, view, action, ...(index === undefined ? {} : { item: String(index) }) },
 });
 const trackingId = order.shipping?.awbCode || order.fulfillment?.trackingNumber;

 return <View style={s.card}>
  <Pressable accessibilityRole="link" accessibilityLabel={`View details for ${order.orderNumber}`} onPress={() => open()} style={s.header}>
   <View style={s.flex}><Text style={s.strong}>{order.orderNumber}</Text><Text style={s.muted}>{orderDateTime(order.createdAt)}</Text></View>
   <Status value={order.items[0] ? itemStatus(order.items[0], order) : order.status || 'Pending'} />
  </Pressable>
  {order.items.map((item, index) => {
   const image = mediaUrl(orderProductImage(item));
   const deadline = returnDeadline(item, order);
   const returnDate = deadline ? new Date(deadline).toLocaleDateString('en-GB') : '';
   return <View key={item._id || `${item.sku}-${index}`} style={s.item}>
    <Pressable accessibilityRole="link" accessibilityLabel={`View order details for ${item.name}`} onPress={() => open()} style={s.itemLink}>
     {image ? <Image source={{ uri: image }} style={s.image} /> : <View style={[s.image, s.placeholder]}><Ionicons name="cube-outline" size={24} color="#596763" /></View>}
     <View style={s.flex}>
      <Text style={s.strong}>{item.name}</Text>
      <Text style={s.metadata}>{[item.sku, `Qty ${item.quantity}`].filter(Boolean).join(' · ')}</Text>
      <Status value={itemStatus(item, order)} prefix="Item status: " />
      {item.returnApplicable && Number(item.returnDays) > 0 && !!returnDate && <Text style={s.muted}>Return window: until {returnDate}</Text>}
      {!!trackingId && <Text style={s.muted}>Tracking ID: {trackingId}</Text>}
      {!!item.returnRequest?.status && <Text style={s.muted}>Return: {item.returnRequest.status}{item.returnRequest.reviewNote ? ` · ${item.returnRequest.reviewNote}` : ''}</Text>}
      {!!item.returnRequest?.reason && <Text style={s.muted}>Return reason: {item.returnRequest.reason}</Text>}
      {!item.returnApplicable && <Text style={s.muted}>Not returnable</Text>}
      <Text style={[s.strong, s.itemPrice]}>{orderMoney(Number(item.price) * item.quantity)}</Text>
     </View>
    </Pressable>
    {canReturn(item, order) && <Button title={`Return item by ${returnDate}`} variant="outline" onPress={() => open(undefined, 'return', index)} />}
    {canReview(item, order) && <Button title="Rate product & store" variant="outline" onPress={() => open(undefined, 'review', index)} />}
   </View>;
  })}
  <View style={s.footer}>
   <Text style={[s.muted, s.flex]}>Payment: {order.payment?.methodName || order.paymentStatus || paymentMethod(order)}</Text>
   {canCancelOrder(order) && <HistoryAction icon="close-circle-outline" label="Cancel order" onPress={() => open(undefined, 'cancel')} />}
   {!orderCancelled(order) && <HistoryAction icon="location-outline" label="Track package" onPress={() => open('tracking')} />}
   <HistoryAction icon="receipt-outline" label="Order details" onPress={() => open()} />
   <Text style={s.strong}>Total {orderMoney(order.grandTotal)}</Text>
  </View>
 </View>;
}

function HistoryAction({ icon, label, onPress }: { icon: keyof typeof Ionicons.glyphMap; label: string; onPress: () => void }) {
 return <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} style={s.action}>
  <Ionicons name={icon} color={icon === 'receipt-outline' ? '#16754d' : '#873d24'} size={19} />
 </Pressable>;
}

const s = StyleSheet.create({
 screen: { backgroundColor: '#fdfefd' },
 list: { width: '100%', maxWidth: 780, alignSelf: 'center', padding: 12, paddingTop: 20, paddingBottom: 40, gap: 14 },
 heading: { gap: 5, marginBottom: 8 },
 eyebrow: { color: '#873d24', fontWeight: '700', letterSpacing: 1.2, fontSize: 12 },
 title: { fontSize: 28, fontWeight: '700', color: '#202423' },
 card: { borderRadius: 10, borderWidth: 1, borderColor: '#e4e6e5', backgroundColor: 'white', overflow: 'hidden' },
 header: { flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: '#f6f7f6', padding: 14 },
 footer: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8, backgroundColor: '#f6f7f6', padding: 12 },
 item: { padding: 14, gap: 10, borderBottomWidth: StyleSheet.hairlineWidth, borderColor: '#e4e6e5' },
 itemLink: { flexDirection: 'row', gap: 12, alignItems: 'center' },
 flex: { flex: 1, gap: 3 },
 image: { width: 49, height: 49, borderRadius: 8, backgroundColor: '#f1f3f2' },
 placeholder: { justifyContent: 'center', alignItems: 'center' },
 strong: { color: '#202423', fontSize: 15, fontWeight: '700' },
 muted: { color: '#68736e', fontSize: 12 },
 metadata: { color: '#68736e', fontSize: 14 },
 badge: { alignSelf: 'flex-start', maxWidth: '100%', borderRadius: 20, paddingHorizontal: 8, paddingVertical: 4, fontSize: 12, fontWeight: '700', flexShrink: 1 },
 headerBadge: { maxWidth: '52%', alignSelf: 'center' },
 itemPrice: { marginTop: 8 },
 action: { width: 38, minHeight: 44, borderWidth: 1, borderColor: '#d9dcd9', borderRadius: 10, backgroundColor: 'white', alignItems: 'center', justifyContent: 'center' },
 pagination: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
 error: { color: '#ad2e2e' },
});
