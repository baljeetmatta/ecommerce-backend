import test from 'node:test';
import assert from 'node:assert/strict';
import { invoiceHtml } from '../src/lib/invoiceDocument.mjs';
import { mergeTrackingOrder, trackingDetails } from '../src/lib/orderDetails.ts';

const order = {
 _id: '1', orderNumber: 'HRS-101', invoiceNumber: 'INV-101', createdAt: '2026-11-15T10:00:00Z',
 status: 'Confirmed', subtotal: 100, taxTotal: 18, grandTotal: 118,
 invoiceStore: { sellerState: 'Punjab', sellerName: 'Seller' }, address: { state: 'Punjab' },
 items: [{ product: { _id: 'product', mainImage: '/uploads/product.jpg' }, sku: 'SKU', name: 'Item <sample>', price: 118, quantity: 1, gstRate: 18, taxableValue: 100, gstAmount: 18, sellerStatus: 'Confirmed' }],
};

test('tracking snapshots preserve populated products and recovered invoice amounts', () => {
 const updated = mergeTrackingOrder(order, {
  ...order, status: 'Shipped', subtotal: 118, taxTotal: 0,
  items: [{ ...order.items[0], product: 'product', gstRate: 0, sellerStatus: 'Shipped' }],
  shipping: { awbCode: 'XYZ' },
 });
 assert.equal(updated.status, 'Shipped');
 assert.equal(updated.shipping.awbCode, 'XYZ');
 assert.equal(updated.items[0].sellerStatus, 'Shipped');
 assert.equal(updated.items[0].product.mainImage, '/uploads/product.jpg');
 assert.equal(updated.items[0].gstRate, 18);
 assert.equal(updated.taxTotal, 18);
});

test('tracking milestones retain order dates alongside courier events', () => {
 const confirmed = { status: 'Confirmed', createdAt: '2026-11-15T11:00:00Z' };
 const shipped = { activity: 'Shipped', date: '2026-11-16T13:00:00Z' };
 const result = trackingDetails({ ...order, timeline: [confirmed], shipping: { trackingEvents: [shipped] } }, { activities: [shipped] });
 assert.equal(result.activities.length, 2);
 assert.equal(result.milestones.find(stage => stage.label === 'Confirmed').date, confirmed.createdAt);
 assert.equal(result.milestones.find(stage => stage.label === 'Shipped').complete, true);
 assert.equal(result.milestones.find(stage => stage.label === 'Delivered').complete, false);
});

test('invoice escapes product names and uses the storefront GST split', () => {
 const sameState = invoiceHtml(order);
 assert.match(sameState, /Item &lt;sample&gt;/);
 assert.match(sameState, /CGST @ 9%/);
 assert.match(sameState, /SGST @ 9%/);
 assert.match(invoiceHtml({ ...order, address: { state: 'Delhi' } }), /IGST @ 18%/);
});
