import type { Order, OrderActivity, OrderItem, OrderTracking } from '@/types';

export const statusKey = (value?: string) => String(value || '').toLowerCase().replace(/[^a-z]/g, '');
export const timestamp = (value?: string) => value ? new Date(value).getTime() || 0 : 0;
export const activityDate = (entry: OrderActivity) => entry.createdAt || entry.date || entry.updatedAt;
export const activityStatus = (entry: OrderActivity) => entry.status || entry.title || entry.activity || entry['sr-status-label'] || 'Order update';
export const orderDate = (value?: string) => timestamp(value) ? new Date(value!).toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' }) : '—';
export const orderDateTime = (value?: string) => timestamp(value) ? new Date(value!).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' }) : '—';
export const itemStatus = (item: OrderItem, order: Order) => item.sellerStatus || order.status || 'Pending';
export const orderCancelled = (order: Order) => statusKey(order.status) === 'cancelled' || (order.items.length > 0 && order.items.every(item => statusKey(item.sellerStatus) === 'cancelled'));
export const paymentMode = (order: Order) => [order.payment?.provider, order.payment?.methodCode].some(value => value?.toLowerCase() === 'cod') ? 'COD' : 'Online';
export const paymentMethod = (order: Order) => order.payment?.methodName || order.payment?.provider || order.paymentStatus || paymentMode(order);
const currency = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR' });
export const orderMoney = (value: number) => currency.format(Number(value) || 0);
export const orderProduct = (item: OrderItem) => item.productDetails || (typeof item.product === 'object' ? item.product : null);
export function orderProductImage(item: OrderItem) {
 const product = orderProduct(item);
 return product?.imageVariants?.storefront || product?.mainImage || product?.media?.find(media => media.type === 'image')?.url || item.imageUrl;
}
export function mergeTrackingOrder(order: Order | undefined, update: Order): Order {
 if (!order) return update;
 return {
  ...order,
  status: update.status,
  updatedAt: update.updatedAt || order.updatedAt,
  shipping: { ...order.shipping, ...update.shipping },
  fulfillment: { ...order.fulfillment, ...update.fulfillment },
  timeline: update.timeline || order.timeline,
  items: order.items.map((item, index) => {
   const latest = update.items[index];
   if (!latest || orderProductId(item) !== orderProductId(latest) || item.sku !== latest.sku) return item;
   return {
    ...item,
    sellerStatus: latest.sellerStatus,
    deliveredAt: latest.deliveredAt,
    returnWindowClosesAt: latest.returnWindowClosesAt,
    returnApplicable: latest.returnApplicable,
    returnDays: latest.returnDays,
    returnRequest: latest.returnRequest,
   };
  }),
 };
}

export const orderProductId = (item: OrderItem) => orderProduct(item)?._id || (typeof item.product === 'string' ? item.product : undefined);

const stages = [
 { label: 'Placed', icon: 'clipboard-outline', statuses: ['placed', 'pending'] },
 { label: 'Confirmed', icon: 'checkmark-circle-outline', statuses: ['confirmed', 'processing', 'accepted'] },
 { label: 'Packed', icon: 'cube-outline', statuses: ['packed', 'readytodispatch', 'readytoship'] },
 { label: 'Shipped', icon: 'bus-outline', statuses: ['shipped', 'outfordelivery', 'intransit'] },
 { label: 'Delivered', icon: 'checkmark-done-outline', statuses: ['delivered', 'completed'] },
] as const;

const stageIndex = (status?: string) => {
 const normalized = statusKey(status);
 return stages.findIndex(stage => stage.statuses.some(candidate => candidate === normalized));
};

export function trackingDetails(order: Order, tracking?: OrderTracking) {
 const history = [...(tracking?.activities || []), ...(order.shipping?.trackingEvents || []), ...(order.timeline || [])]
  .sort((a, b) => timestamp(activityDate(b)) - timestamp(activityDate(a)));
 const seen = new Set<string>();
 const activities = history.filter(entry => {
  const key = JSON.stringify([statusKey(activityStatus(entry)), activityDate(entry), entry.comment, entry.details, entry.location]);
  if (seen.has(key)) return false;
  seen.add(key);
  return true;
 });
 const statuses = order.items.map(item => itemStatus(item, order));
 const furthest = Math.max(0, ...statuses.map(stageIndex), stageIndex(order.status), stageIndex(tracking?.currentStatus), ...activities.map(entry => stageIndex(activityStatus(entry))));
 const milestones = stages.map((stage, index) => {
  const activity = activities.find(entry => stageIndex(activityStatus(entry)) === index);
  return { ...stage, complete: index <= furthest, date: activityDate(activity || {}) || (index === 0 ? order.createdAt : undefined), comment: activity?.comment || activity?.details };
 });
 const estimate = orderCancelled(order) ? 'Cancelled'
  : (statuses.length ? statuses.every(status => stageIndex(status) === stages.length - 1) : stageIndex(order.status) === stages.length - 1) ? 'Delivered'
  : timestamp(order.shipping?.estimatedDelivery) ? new Date(order.shipping!.estimatedDelivery!).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' }) : 'On the way';
 return { activities, milestones, estimate };
}

const activeReturns = ['Requested', 'Approved', 'Pickup Arranged', 'Received', 'Closed'];
export function returnDeadline(item: OrderItem, order: Order) {
 if (item.returnWindowClosesAt) return timestamp(item.returnWindowClosesAt);
 const delivered = timestamp(item.deliveredAt || order.fulfillment?.deliveredAt || order.updatedAt);
 return delivered ? delivered + Number(item.returnDays || 0) * 86400000 : 0;
}

export function canReturn(item: OrderItem, order: Order) {
 return !!item.returnApplicable && Number(item.returnDays) > 0 &&
  ['Delivered', 'Return Rejected'].includes(itemStatus(item, order)) &&
  returnDeadline(item, order) >= Date.now() && !activeReturns.includes(item.returnRequest?.status || '');
}

export function canReview(item: OrderItem, order: Order) {
 const deadline = returnDeadline(item, order);
 return !!orderProductId(item) && ['Delivered', 'Completed', 'Return Rejected'].includes(itemStatus(item, order)) &&
  deadline > 0 && deadline <= Date.now() && !activeReturns.includes(item.returnRequest?.status || '');
}

const lockedStatuses = ['Ready to Dispatch', 'Shipped', 'Out for Delivery', 'Delivered', 'Completed', 'Return Requested', 'Returned', 'RTO', 'Cancelled'];
export const canCancelOrder = (order: Order) => !lockedStatuses.some(status => statusKey(status) === statusKey(order.status)) && !order.items.some(item => lockedStatuses.some(status => statusKey(status) === statusKey(itemStatus(item, order))));
