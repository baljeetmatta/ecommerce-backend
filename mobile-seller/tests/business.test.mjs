import test from 'node:test';
import assert from 'node:assert/strict';
import { csv, earning, filterOrders, groupPendingItems, isReturn, orderPaymentMode, productPayload, validateMargin } from '../src/lib/business.mjs';
test('reseller margin cannot exceed the configured allowance', () => {
  assert.equal(validateMargin('50', 100), 50);
  for (const value of [-1, 101, 'no', Infinity]) assert.throws(() => validateMargin(value, 100));
  assert.throws(() => validateMargin(1, undefined));
});
test('final earnings including zero override provisional earnings', () => {
  assert.equal(earning({ resellerAttribution: { finalEarning: 0, earning: 100 } }), 0);
  assert.equal(earning({ resellerAttribution: { earning: 50 } }), 50);
});
test('return view includes RTO orders and customer return requests', () => {
  const rows = [{ orderNumber: 'A', status: 'RTO', createdAt: '2026-11-15' }, { orderNumber: 'B', items: [{ name: 'Shoes', returnRequest: { status: 'Requested' } }], createdAt: '2026-11-16' }, { orderNumber: 'C', status: 'Delivered', createdAt: '2026-11-17' }];
  assert.equal(isReturn(rows[0]), true);
  assert.equal(filterOrders(rows, { returnsOnly: true }).length, 2);
  assert.deepEqual(filterOrders(rows, { query: 'shoes', from: '2026-11-16', to: '2026-11-16' }), [rows[1]]);
});
test('CSV escapes quotes, newlines and spreadsheet formulas', () => {
  const result = csv([['=HYPERLINK("x")', 'a,b', 'line\nbreak', '"quoted"']]);
  assert.equal(result, '\uFEFF"\'=HYPERLINK(""x"")","a,b","line\nbreak","""quoted"""');
});
const product = { name: 'Test', sku: 'T1', category: 'c1', price: '100', offerPrice: '90', stock: '3', prepaidAvailable: true, codAvailable: false };
test('product editor converts numeric inputs and preserves zero stock', () => {
  const result = productPayload({ ...product, stock: '0' });
  assert.equal(result.stock, 0); assert.equal(result.price, 100); assert.equal(result.offerPrice, 90);
});
test('seller return policies send the matching eligibility and window', () => {
  for (const [isReturnable, returnDays, expectedDays] of [[true, 7, 7], [true, "10", 10], [false, 10, 0]]) {
    const result = productPayload({ ...product, isReturnable, returnDays });
    assert.equal(result.isReturnable, isReturnable);
    assert.equal(result.returnDays, expectedDays);
  }
});
test('product validation prevents invalid prices and missing checkout methods', () => {
  assert.throws(() => productPayload({ ...product, price: 'oops' }));
  assert.throws(() => productPayload({ ...product, offerPrice: '101' }));
  assert.throws(() => productPayload({ ...product, category: '' }));
  assert.throws(() => productPayload({ ...product, prepaidAvailable: false }));
  assert.throws(() => productPayload({ ...product, shippingMode: 'fixed_customer', shippingCharge: '0' }));
});

test('blank offer price defaults to selling price for a new listing', () => {
  const result = productPayload({ ...product, sku: '', offerPrice: '' });
  assert.equal(result.offerPrice, 100);
  assert.equal(result.sku, '');
});

test('seller order search uses SKU and guest customer details', () => {
  const order = { orderNumber: 'A', address: { email: 'guest@example.test' }, items: [{ sku: 'SKU-A' }] };
  assert.deepEqual(filterOrders([order], { query: 'sku-a' }), [order]);
  assert.deepEqual(filterOrders([order], { query: 'guest@example.test' }), [order]);
});

test('pending item grouping sums SKU quantities without repeating order references', () => {
  const item = (sku, quantity, sellerStatus) => ({ name: "Shirt", sku, quantity, sellerStatus });
  const groups = groupPendingItems([
    { orderNumber: "A", items: [item("BLUE", 1, "Packed"), item("BLUE", 2, "Pending"), item("RED", 4, "Completed")] },
    { orderNumber: "B", items: [item("BLUE", 4, "Ready to Dispatch"), item("RED", 9, "Cancelled")] },
  ]);
  assert.equal(groups.length, 1);
  assert.equal(groups[0].quantity, 7);
  assert.deepEqual([...groups[0].orders], ["A", "B"]);
});

test('order payment labels distinguish COD and online orders across payment fields', () => {
  assert.equal(orderPaymentMode({ payment: { provider: 'cod' } }), 'COD');
  assert.equal(orderPaymentMode({ payment: { methodCode: 'COD' } }), 'COD');
  assert.equal(orderPaymentMode({ paymentMethod: 'Cash on delivery' }), 'COD');
  assert.equal(orderPaymentMode({ payment: { provider: 'razorpay' }, paymentStatus: 'Pending' }), 'Online');
});

test('grouped items retain the first available product thumbnail for each SKU', () => {
  const [group] = groupPendingItems([{items: [
    {sku: 'A', quantity: 1},
    {sku: 'A', quantity: 1, productDetails: {}, product: {media: [{type: 'image', url: '/shirt.jpg'}]}},
    {sku: 'A', quantity: 1, productDetails: { mainImage: '/other.jpg' }},
  ]}]);
  assert.equal(group.thumbnail, '/shirt.jpg');
});
