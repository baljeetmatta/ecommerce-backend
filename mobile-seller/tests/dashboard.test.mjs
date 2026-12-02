import test from 'node:test';
import assert from 'node:assert/strict';
import { resellerSalesSeries, resellerSetup, resellerTopProducts, sellerSetup } from '../src/lib/dashboard.mjs';

test('seller setup reflects the saved shipping, bank and PAN states', () => {
  const seller = { companyName:'Shop', registeredAt:'2026-11-20', shippingMode:'self', kyc:{pan:{status:'approved'}} };
  assert.deepEqual(sellerSetup(seller).map(([, done, route]) => [done, route]), [
    [true, 'profile'], [true, 'profile'], [false, 'bank'], [true, 'kyc'],
  ]);
});

test('GST reseller setup requires the GST certificate in addition to standard KYC', () => {
  const account = { gstStatus:'gst', kyc:Object.fromEntries(['pan','addressProof','aadharFront','aadharBack','cancelledCheque'].map(type => [type,{status:'approved'}])) };
  assert.equal(resellerSetup(account).at(-1)[1], false);
  assert.equal(resellerSetup({...account, gstStatus:'non-gst'}).at(-1)[1], true);
});

test('reseller sales and top products exclude cancelled, returned and RTO orders', () => {
  const now = new Date(2026, 10, 21, 12);
  const orders = ['Delivered','Pending','Cancelled','Returned','RTO'].map(status => ({
    status, createdAt:now.toISOString(), grandTotal:100, items:[{name:'Mixer',quantity:2}],
  }));
  assert.deepEqual(resellerSalesSeries(orders, 2, now), [
    {date:'2026-11-20', sales:0, orders:0}, {date:'2026-11-21', sales:200, orders:2},
  ]);
  assert.deepEqual(resellerTopProducts(orders), [{name:'Mixer',units:4}]);
});
