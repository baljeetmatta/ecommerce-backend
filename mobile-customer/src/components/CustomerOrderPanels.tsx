import { useState, type ReactNode } from 'react';
import { Ionicons } from '@expo/vector-icons';
import { Image, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Button } from '@/components/Ui';
import { CustomerOrderInvoice } from '@/components/CustomerOrderInvoice';
import { mediaUrl } from '@/lib/api';
import { canCancelOrder, canReturn, canReview, itemStatus, orderCancelled, orderDate, orderDateTime, orderMoney, orderProductImage, orderProductId, paymentMethod, trackingDetails } from '@/lib/orderDetails';
import { colors } from '@/theme';
import type { Order, OrderItem, OrderTracking } from '@/types';

type ItemAction = 'return' | 'review';
type Props = {
 order: Order;
 logo?: string;
 onProduct: (id: string) => void;
 onLink: (url: string) => void;
};

function Amount({ label, value, total = false, positive = false }: { label: string; value: string; total?: boolean; positive?: boolean }) {
 return <View style={[styles.amount, total && styles.total]}><Text style={total ? styles.strong : styles.body}>{label}</Text><Text style={total ? styles.strong : positive ? styles.greenText : styles.body}>{value}</Text></View>;
}

export function OrderSummary({ order, logo, onLink, onProduct, showItems, showInvoice = !showItems }: Props & { showItems: boolean; showInvoice?: boolean }) {
 const subtotal = order.subtotal ?? order.items.reduce((sum, item) => sum + Number(item.price || 0) * Number(item.quantity || 0), 0);
 const shipping = order.shipping?.amount ?? order.shippingTotal ?? 0;
 const discount = Number(order.discountTotal ?? order.discount ?? 0);
 const tax = Number(order.taxTotal || 0);
 const fee = Number(order.marketplaceFee || 0);
 const cod = order.codChargePaidBy === 'customer' ? Number(order.codCharge || 0) : 0;
 const address = order.address || {};
 const buyer = typeof order.customer === 'object' ? order.customer : undefined;
 const addressText = [address.shippingAddress || address.billingAddress || address.line1, address.city, address.state, address.postalCode, address.country].filter(Boolean).join(', ');
 return <>
  <View style={showItems ? styles.card : styles.plain}>
   <Text accessibilityRole="header" style={styles.heading}>{showItems ? 'Order Summary' : 'Order summary'}</Text>
   {!showItems && <>
    <Text style={styles.body}>Order placed {orderDate(order.createdAt)}</Text>
    <Text style={styles.body}>Order number {order.orderNumber}</Text>
   </>}
   {showItems && order.items.map((item, index) => <ProductLine key={item._id || `${item.sku}-${index}`} item={item} onProduct={onProduct} />)}
   <View style={styles.totals}>
    <Amount label={showItems ? 'Subtotal' : 'Item(s) Subtotal'} value={orderMoney(subtotal)} />
    {!orderCancelled(order) && <Amount label="Shipping" value={showItems && !shipping ? 'FREE' : orderMoney(shipping)} positive={showItems && !shipping} />}
    {fee > 0 && <Amount label="Marketplace fee" value={orderMoney(fee)} />}
    {tax > 0 && <Amount label={showItems ? 'GST' : 'Tax'} value={orderMoney(tax)} />}
    {cod > 0 && <Amount label="COD charges" value={orderMoney(cod)} />}
    {discount > 0 && <Amount label="Discount" value={`− ${orderMoney(discount)}`} />}
    <Amount label="Total" value={orderMoney(order.grandTotal)} total={showItems} />
    {!showItems && <>
     <Amount label="Grand Total" value={orderMoney(order.grandTotal)} total />
    </>}
   </View>
   {showInvoice && <CustomerOrderInvoice order={order} logo={logo} />}
   {showItems && <View style={[styles.amount, styles.total]}>
    <Ionicons name="card-outline" size={21} color="#202423" />
    <Text style={[styles.strong, styles.flex]}>Payment Method</Text>
    <Text style={styles.muted}>{paymentMethod(order)}</Text>
   </View>}
  </View>
  {!showItems && <View style={styles.plain}>
   <Text accessibilityRole="header" style={styles.heading}>Payment method</Text>
   <Text style={styles.body}>{paymentMethod(order)}</Text>
  </View>}
  <View style={showItems ? styles.card : styles.plain}>
   <View style={styles.row}>
    {showItems && <Ionicons name="location-outline" size={20} color="#202423" />}
    <Text accessibilityRole="header" style={[styles.heading, styles.flex]}>{showItems ? 'Delivery Address' : 'Delivery address'}</Text>
    {showItems && !!addressText && <Pressable accessibilityRole="link" style={styles.mapButton} onPress={() => onLink(`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(addressText)}`)}>
     <Text style={styles.lightText}>View on Map</Text>
    </Pressable>}
   </View>
   <Text style={styles.strong}>{address.name || buyer?.name || 'Customer'}</Text>
   <Text style={styles.muted}>{addressText || 'Address unavailable'}</Text>
   {!!(address.phone || buyer?.phone) && <Text style={styles.muted}>Mobile: {address.phone || buyer?.phone}</Text>}
  </View>
 </>;
}

function OrderThumbnail({ item, size }: { item: OrderItem; size: number }) {
 const image = mediaUrl(orderProductImage(item));
 const dimensions = { width: size, height: size };
 return image ? <Image source={{ uri: image }} style={[styles.image, dimensions]} /> :
  <View style={[styles.image, styles.imagePlaceholder, dimensions]}><Ionicons name="cube-outline" size={23} color="#202423" /></View>;
}

function ProductLine({ item, onProduct, sellerName }: { item: OrderItem; onProduct: Props['onProduct']; sellerName?: string }) {
 const id = orderProductId(item);
 return <Pressable disabled={!id} accessibilityRole={id ? 'link' : undefined} onPress={() => id && onProduct(id)} style={styles.product}>
  <OrderThumbnail size={sellerName ? 66 : 58} item={item} />
  <View style={styles.flex}>
   <Text numberOfLines={sellerName ? 1 : undefined} style={styles.strong}>{item.name}</Text>
   {sellerName ? <>
    <Text style={styles.body}>Sold by: {sellerName}</Text>
    <Text style={styles.body}>{orderMoney(item.price)} <Text style={styles.muted}>· Qty {item.quantity}</Text></Text>
   </> : <>
    <Text style={styles.muted}>{[item.sku, `Qty ${item.quantity}`].filter(Boolean).join(' · ')}</Text>
    <Text style={styles.strong}>{orderMoney(Number(item.price) * Number(item.quantity))}</Text>
   </>}
  </View>
 </Pressable>;
}

function PackageAction({ title, onPress, disabled = false, destructive = false }: { title: string; disabled?: boolean; destructive?: boolean; onPress: () => void }) {
 const showDestructive = destructive && !disabled;
 return <Pressable accessibilityRole="button" accessibilityState={{ disabled }} disabled={disabled} onPress={onPress} style={[styles.packageButton, disabled && styles.packageButtonDisabled, showDestructive && styles.packageButtonDestructive]}>
  <Text style={[styles.link, disabled && styles.muted, showDestructive && styles.packageButtonDestructiveText]}>{title}</Text>
 </Pressable>;
}

export function OrderPackages({ order, onProduct, onTrack, onCancel, onItemAction }: Props & { onTrack: () => void; onCancel: () => void; onItemAction: (kind: ItemAction, index: number) => void }) {
 const [collapsed, setCollapsed] = useState<Record<string, boolean>>({});
 const cancelled = orderCancelled(order);
 const cancellable = canCancelOrder(order);

 return <>
  {order.items.map((item, index) => {
   const key = item._id || `${item.sku}-${index}`;
   const open = !collapsed[key];
   const status = itemStatus(item, order);
   const delivered = ['Delivered', 'Completed'].includes(status);
   const heading = delivered ? `Delivered${item.deliveredAt ? ` ${orderDate(item.deliveredAt)}` : ''}`
    : /cancel|return|rto/i.test(status) || !order.shipping?.estimatedDelivery ? status : `Arriving ${orderDate(order.shipping.estimatedDelivery)}`;
   const id = orderProductId(item);
   const seller = item.seller;
   const sellerName = seller?.companyName || seller?.businessName || order.invoiceStore?.shopName || 'HRS Basket';
   return <View key={key} style={styles.package}>
    <View style={styles.packageSection}>
     <Text accessibilityRole="header" style={[styles.heading, styles.flex]}>{heading}</Text>
     <OrderThumbnail item={item} size={60} />
    </View>
    <Pressable accessibilityRole="button" accessibilityState={{ expanded: open }} onPress={() => setCollapsed(previous => ({ ...previous, [key]: open }))} style={styles.packageToggle}>
     <Text style={styles.strong}>See details</Text>
     <Ionicons name={open ? 'chevron-up' : 'chevron-down'} size={18} color={colors.primary} />
    </Pressable>
    {open && <View style={styles.packageBody}>
     <ProductLine item={item} onProduct={onProduct} sellerName={sellerName} />
     {!!item.returnRequest?.status && <Text style={styles.muted}>Return: {item.returnRequest.status}</Text>}
     <View style={styles.buttons}>
      {!cancelled && <PackageAction title="Track package" onPress={onTrack} />}
      <PackageAction title="Cancel order" disabled={!cancellable} destructive onPress={onCancel} />
      <PackageAction title="Write a product review" disabled={!canReview(item, order) || !id} onPress={() => onItemAction('review', index)} />
      <PackageAction title="Buy It Again" disabled={!id} onPress={() => id && onProduct(id)} />
     </View>
     {!cancellable && <Text style={styles.muted}>For cancellation, contact customer support.</Text>}
    </View>}
   </View>;
  })}
 </>;
}

export function OrderTrackingPanel({ order, tracking, loading, error, onRefresh, onLink, onProduct, children }: Props & { children: ReactNode; tracking?: OrderTracking; loading: boolean; error: string; onRefresh: () => void }) {
 const { milestones, estimate } = trackingDetails(order, tracking);
 const courier = order.shipping?.courierName || order.fulfillment?.carrier;
 const trackingId = order.shipping?.awbCode || order.fulfillment?.trackingNumber || tracking?.awb;
 const trackingUrl = order.shipping?.trackingUrl;
 const cancelled = orderCancelled(order);

 return <>
  <View style={[styles.card, styles.trackingHeader]}>
   <Text accessibilityRole="header" style={styles.heading}>Order Tracking</Text>
   <Text style={styles.muted}>Order ID: <Text style={styles.strong}>{order.orderNumber}</Text></Text>
   <Text style={styles.muted}>Placed on: {orderDateTime(order.createdAt)}</Text>
  </View>
  <View style={styles.card}>
   <Text style={styles.body}>Estimated Delivery</Text>
   <Text style={[styles.estimate, cancelled && styles.error]}>{estimate}</Text>
   <Text style={styles.muted}>{cancelled ? 'This order was cancelled' : 'Track updates below'}</Text>
   <ScrollView horizontal contentContainerStyle={styles.stages} style={styles.stageScroll}>
    {milestones.map(stage => <View key={stage.label} style={styles.stage}>
     <View style={[styles.marker, styles.stageMarker, stage.complete && styles.markerDone]}>
      <Ionicons name={stage.icon} size={21} color={stage.complete ? 'white' : '#68736e'} />
     </View>
     <Text style={[styles.strong, stage.complete && styles.greenText]}>{stage.label}</Text>
     <Text style={styles.stageDate}>{stage.date ? orderDateTime(stage.date) : '—'}</Text>
    </View>)}
   </ScrollView>
   {!cancelled && !!(courier || trackingId || trackingUrl) && <View style={styles.courier}>
    <View style={styles.row}>
     <View style={styles.courierIcon}><Ionicons name="bus-outline" size={21} color="#6824cc" /></View>
     <View style={styles.flex}>
      <Text style={styles.muted}>Delivery partner</Text>
      <Text style={styles.strong}>{courier || 'Courier partner'}</Text>
     </View>
    </View>
    <Text style={styles.muted}>Tracking ID</Text>
    <Text style={styles.strong}>{trackingId || 'Awaiting assignment'}</Text>
    {!!trackingUrl && <Pressable accessibilityRole="link" onPress={() => onLink(trackingUrl)} style={styles.shipmentButton}>
     <Text style={styles.lightText}>Track shipment</Text><Ionicons name="open-outline" size={18} color="white" />
    </Pressable>}
   </View>}
   {loading && <Text accessibilityLiveRegion="polite" style={styles.muted}>Fetching latest tracking status…</Text>}
   {!!error && <><Text accessibilityRole="alert" style={styles.error}>{error}</Text><Button title="Retry tracking" variant="outline" onPress={onRefresh} /></>}
  </View>
  <View style={styles.card}>
   <Text accessibilityRole="header" style={styles.heading}>Tracking Details</Text>
   {order.items.map((item, index) => {
    const id = orderProductId(item);
    return <Pressable key={item._id || `${item.sku}-${index}`} disabled={!id} accessibilityRole={id ? 'link' : undefined} onPress={() => id && onProduct(id)} style={styles.trackingItem}>
     <Ionicons name="cube-outline" size={21} color="#169548" />
     <View style={styles.flex}>
      <Text style={styles.strong}>{item.name}</Text>
      <Text style={styles.muted}>{[item.sku, `Qty ${item.quantity}`].filter(Boolean).join(' · ')}</Text>
     </View>
     <Text style={styles.itemStatus}>{itemStatus(item, order)}</Text>
    </Pressable>;
   })}
   <View style={styles.timeline}>
    {milestones.map((stage, index) => <View key={stage.label} style={styles.timelineRow}>
     <View style={styles.timelineRail}>
      {index < milestones.length - 1 && <View style={styles.timelineLine} />}
      <View style={[styles.marker, stage.complete && styles.markerDone]}>
       <Ionicons name={stage.icon} size={17} color={stage.complete ? 'white' : '#68736e'} />
      </View>
     </View>
     <View style={styles.timelineText}>
      <Text style={styles.strong}>{stage.label}</Text>
      <Text style={styles.muted}>{stage.date ? orderDateTime(stage.date) : stage.complete ? 'Completed' : 'Pending'}</Text>
      {stage.complete && <Text style={styles.body}>{stage.comment || `${stage.label} stage completed.`}</Text>}
     </View>
    </View>)}
   </View>
  </View>
  {children}
 </>;
}

export function OrderReturns({ order, onLink, onReturn }: Props & { onReturn: (index: number) => void }) {
 const entries = order.items.map((item, index) => ({ item, index })).filter(({ item }) => item.returnApplicable || item.returnRequest?.status);
 return <View style={styles.card}>
  <View style={styles.row}><Ionicons name="sync-outline" size={22} color="#202423" /><Text accessibilityRole="header" style={styles.heading}>Return / Refund</Text></View>
  {!entries.length && <Text style={styles.muted}>No items in this order are returnable.</Text>}
  {entries.map(({ item, index }) => <View key={item._id || `${item.sku}-${index}`} style={styles.item}>
   <Text style={styles.strong}>{item.name}</Text>
   <Text style={styles.muted}>{item.returnRequest?.status ? `Status: ${item.returnRequest.status}` : `Return within ${item.returnDays} days of delivery`}</Text>
   {!!item.returnRequest?.reason && <Text style={styles.muted}>Reason: {item.returnRequest.reason}</Text>}
   {!!item.returnRequest?.reviewNote && <Text style={styles.muted}>{item.returnRequest.reviewNote}</Text>}
   {item.returnRequest?.evidence?.map((entry, position) => <Button key={`${entry.url}-${position}`} title={entry.category || 'View evidence'} variant="outline" onPress={() => onLink(mediaUrl(entry.url))} />)}
   {canReturn(item, order) && !!orderProductId(item) && <Button title="Request return" variant="outline" onPress={() => onReturn(index)} />}
  </View>)}
 </View>;
}

const styles = StyleSheet.create({
 card: { backgroundColor: 'white', borderRadius: 14, borderWidth: 1, borderColor: '#e9ecea', padding: 16, gap: 12 },
 heading: { fontSize: 21, fontWeight: '700', color: '#202423' },
 strong: { color: '#202423', fontSize: 15, fontWeight: '700' },
 body: { color: '#202423', fontSize: 15, lineHeight: 21 },
 muted: { color: '#65716c', fontSize: 13, lineHeight: 18 },
 packageButtonDestructive: { backgroundColor: colors.danger, borderColor: colors.danger },
 packageButtonDestructiveText: { color: colors.surface },
 error: { color: colors.danger },
 plain: { gap: 9, paddingVertical: 4 },
 totals: { gap: 8, paddingTop: 7 },
 amount: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
 total: { paddingTop: 13, borderTopWidth: 1, borderColor: '#e9ecea' },
 item: { gap: 6, paddingTop: 10, borderTopWidth: 1, borderColor: '#e9ecea' },
 product: { flexDirection: 'row', alignItems: 'center', gap: 12 },
 flex: { flex: 1, gap: 4 },
 image: { borderRadius: 8, backgroundColor: '#f2f3f2' },
 imagePlaceholder: { alignItems: 'center', justifyContent: 'center' },
 row: { flexDirection: 'row', alignItems: 'center', gap: 8 },
 package: { borderWidth: 1, borderColor: '#dedfdf', borderRadius: 10, backgroundColor: 'white', overflow: 'hidden' },
 packageSection: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 15 },
 packageToggle: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', minHeight: 48, paddingHorizontal: 15, borderTopWidth: 1, borderColor: '#e9ecea' },
 packageBody: { padding: 15, gap: 12, borderTopWidth: 1, borderColor: '#e9ecea' },
 buttons: { flexDirection: 'row', flexWrap: 'wrap', gap: 7 },
 packageButton: { borderRadius: 25, borderWidth: 1, borderColor: '#873d24', minHeight: 44, paddingHorizontal: 12, alignItems: 'center', justifyContent: 'center' },
 packageButtonDisabled: { borderColor: '#d8dad9' },
 link: { color: '#873d24', fontSize: 14 },
 trackingHeader: { gap: 3 },
 estimate: { color: '#169548', fontSize: 24, fontWeight: '800' },
 greenText: { color: '#12813c' },
 stageScroll: { borderTopWidth: 1, borderColor: '#e9ecea' },
 stages: { gap: 12, paddingVertical: 14 },
 stage: { width: 94, alignItems: 'center', gap: 7 },
 stageDate: { fontSize: 11, color: '#65716c', textAlign: 'center' },
 marker: { width: 32, height: 32, borderRadius: 24, backgroundColor: 'white', borderWidth: 1, borderColor: '#dce3df', justifyContent: 'center', alignItems: 'center' },
 stageMarker: { width: 46, height: 46 },
 markerDone: { backgroundColor: '#169548', borderColor: '#169548' },
 courier: { padding: 14, gap: 8, borderRadius: 14, borderWidth: 1, borderColor: '#eae4f4', backgroundColor: '#f8f6fb' },
 courierIcon: { backgroundColor: '#ece3fa', width: 42, height: 42, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
 shipmentButton: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, minHeight: 44, marginTop: 6, backgroundColor: '#6824cc', borderRadius: 9 },
 lightText: { color: 'white', fontSize: 13, fontWeight: '700' },
 mapButton: { backgroundColor: '#13743b', borderRadius: 8, minHeight: 44, paddingHorizontal: 10, justifyContent: 'center' },
 trackingItem: { flexDirection: 'row', alignItems: 'center', gap: 9, padding: 12, borderRadius: 10, borderWidth: 1, borderColor: '#e9ecea' },
 itemStatus: { maxWidth: '36%', textAlign: 'right', fontWeight: '700', color: '#202423' },
 timeline: { paddingTop: 8 },
 timelineRow: { flexDirection: 'row', gap: 10 },
 timelineRail: { width: 32, alignItems: 'center' },
 timelineLine: { position: 'absolute', top: 31, bottom: 0, width: 1.5, backgroundColor: '#169548' },
 timelineText: { flex: 1, minHeight: 64, gap: 3, paddingBottom: 14 },
});
