import assert from "node:assert/strict";
import test from "node:test";
import mongoose from "mongoose";
import Cart from "../src/models/Cart.js";
import Order from "../src/models/Order.js";
import Product from "../src/models/Product.js";
import ProductEngagement from "../src/models/ProductEngagement.js";
import { getDailyProductEngagement, getProductCartContacts, getProductEngagement, getProductOrders, getSelectedProductEngagement, recordProductEngagement } from "../src/controllers/productEngagementController.js";

function invoke(handler, request) {
  return new Promise((resolve, reject) => {
    const result = { status: 200 };
    handler(request, {
      set() {},
      status(code) { result.status = code; return this; },
      sendStatus(code) { resolve({ status: code }); },
      json(data) { resolve({ ...result, data }); }
    }, reject);
  });
}

const productId = new mongoose.Types.ObjectId();
const sellerId = new mongoose.Types.ObjectId();

test("engagement ingestion increments only products matched by the storefront query", async t => {
  const unknownId = new mongoose.Types.ObjectId();
  t.mock.method(Product, "find", filter => {
    assert.deepEqual(filter._id.$in, [String(productId), String(productId), String(unknownId)]);
    assert.equal(filter.status, "active");
    return { select: () => ({ lean: async () => [{ _id: productId }] }) };
  });
  const write = t.mock.method(ProductEngagement, "bulkWrite", async operations => {
    const day = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
    assert.deepEqual(operations, [{
      updateOne: { filter: { _id: productId }, update: { $inc: { impressions: 1, [`daily.${day}.impressions`]: 1 } }, upsert: true }
    }]);
  });
  const result = await invoke(recordProductEngagement, {
    body: { type: "impressions", productIds: [String(productId), String(productId), String(unknownId)] }
  });
  assert.equal(result.status, 204);
  assert.equal(write.mock.callCount(), 1);
});

test("cart contacts enforce seller ownership before querying customer data", async t => {
  t.mock.method(Product, "findOne", filter => {
    assert.deepEqual(filter, { _id: String(productId), seller: sellerId });
    return { select: () => ({ lean: async () => null }) };
  });
  const result = await invoke(getProductCartContacts, {
    seller: { _id: sellerId }, params: { productId: String(productId) }
  });
  assert.equal(result.status, 404);
});

test("cart contacts expose only contact fields for customers with a matching positive-quantity item", async t => {
  t.mock.method(Product, "findOne", () => ({ select: () => ({ lean: async () => ({ _id: productId }) }) }));
  const contact = { _id: new mongoose.Types.ObjectId(), name: "Customer", email: "cart@example.test" };
  t.mock.method(Cart, "aggregate", async pipeline => {
    assert.equal(pipeline[0].$match.status, "active");
    assert.deepEqual(pipeline[0].$match.items.$elemMatch, { product: productId, quantity: { $gt: 0 } });
    assert.deepEqual(pipeline[1], { $group: { _id: "$customer" } });
    assert.deepEqual(pipeline.at(-1).$facet.items.at(-1), {
      $project: { _id: "$contact._id", name: "$contact.name", email: "$contact.email", phone: "$contact.phone" }
    });
    return [{ items: [contact], total: [{ count: 1 }] }];
  });
  const { data } = await invoke(getProductCartContacts, {
    seller: { _id: sellerId }, params: { productId: String(productId) }, query: {}
  });
  assert.deepEqual(data.items, [contact]);
  assert.equal(data.total, 1);
});

test("analysts can read analytics but cannot read cart contacts", async t => {
  t.mock.method(Product, "aggregate", async () => [{ items: [], total: [], impressions: [], clicks: [], cartUsers: [] }]);
  const request = { user: { role: "Analyst" }, query: {}, params: { productId: String(productId) } };
  assert.equal((await invoke(getProductEngagement, request)).status, 200);
  assert.equal((await invoke(getProductCartContacts, request)).status, 403);
});

test("seller rankings and product counts share the seller catalog scope", async t => {
  t.mock.method(Product, "aggregate", async pipeline => {
    assert.deepEqual(pipeline[0], { $match: { seller: sellerId } });
    return [{ items: [], total: [], impressions: [], clicks: [], cartUsers: [] }];
  });
  const result = await invoke(getProductEngagement, { seller: { _id: sellerId }, query: {} });
  assert.deepEqual(result.data.top, { impressions: [], clicks: [], cartUsers: [] });
});

test("selected product engagement filters by product ID and seller in the same query", async t => {
  t.mock.method(Product, "aggregate", async pipeline => {
    assert.deepEqual(pipeline[0], { $match: { _id: productId, seller: sellerId } });
    return [];
  });
  const result = await invoke(getSelectedProductEngagement, {
    seller: { _id: sellerId }, params: { productId: String(productId) }
  });
  assert.equal(result.status, 404);
});

test("seller product orders include only eligible lines for the selected product", async t => {
  const otherProduct = new mongoose.Types.ObjectId();
  const otherSeller = new mongoose.Types.ObjectId();
  t.mock.method(Product, "findOne", filter => {
    assert.deepEqual(filter, { _id: String(productId), seller: sellerId });
    return { select: () => ({ lean: async () => ({ _id: productId }) }) };
  });
  const checkFilter = filter => {
    assert.deepEqual(filter, { items: { $elemMatch: { product: productId, seller: { $in: [sellerId, null] } } } });
  };
  t.mock.method(Order, "find", filter => {
    checkFilter(filter);
    return {
      select() { return this; },
      populate() { return this; },
      sort() { return this; },
      skip(offset) { assert.equal(offset, 20); return this; },
      limit(size) { assert.equal(size, 20); return this; },
      async lean() {
        return [{ orderNumber: "ORDER-1", status: "Pending", items: [
          { product: productId, seller: sellerId, sku: "MATCH", quantity: 2, price: 50 },
          { product: productId, seller: otherSeller, sku: "OTHER-SELLER" },
          { product: otherProduct, seller: sellerId, sku: "OTHER-PRODUCT" }
        ] }];
      }
    };
  });
  t.mock.method(Order, "countDocuments", async filter => { checkFilter(filter); return 21; });
  const { data } = await invoke(getProductOrders, {
    seller: { _id: sellerId }, params: { productId: String(productId) }, query: { page: "2" }
  });
  assert.equal(data.total, 21);
  assert.equal(data.page, 2);
  assert.deepEqual(data.items[0].lines.map(line => line.sku), ["MATCH"]);
  assert.equal(data.items[0].lines[0].status, "Pending");
});

test("analysts cannot access product order details", async () => {
  const result = await invoke(getProductOrders, { user: { role: "Analyst" }, params: { productId: String(productId) } });
  assert.equal(result.status, 403);
});

test("daily engagement aggregates inclusive date buckets for the seller's selected product", async t => {
  t.mock.method(Cart, "aggregate", async pipeline => {
    assert.equal(pipeline[0].$match.status, "active");
    assert.deepEqual(pipeline[0].$match.items.$elemMatch, { product: productId, quantity: { $gt: 0 } });
    assert.deepEqual(pipeline[2].$match, { "items.product": productId, "items.quantity": { $gt: 0 } });
    assert.deepEqual(pipeline[3].$group, { _id: "$customer", units: { $sum: "$items.quantity" } });
    return [{ cartUsers: 2, cartUnits: 5 }];
  });
  t.mock.method(Product, "findOne", filter => {
    assert.deepEqual(filter, { _id: String(productId), seller: sellerId });
    return { select: () => ({ lean: async () => ({ _id: productId }) }) };
  });
  t.mock.method(ProductEngagement, "aggregate", async pipeline => {
    assert.deepEqual(pipeline[1].$project.daily.$filter.cond.$and, [
      { $gte: ["$$day.k", "2026-11-01"] }, { $lte: ["$$day.k", "2026-11-04"] }
    ]);
    return [{ daily: [
      { k: "2026-11-02", v: { clicks: 2 } },
      { k: "2026-11-01", v: { impressions: 4, clicks: 1 } },
      { k: "2026-11-04", v: {} }
    ] }];
  });
  t.mock.method(Order, "aggregate", async pipeline => {
    assert.deepEqual(pipeline[0].$match, {
      items: { $elemMatch: { product: productId, seller: { $in: [sellerId, null] } } },
      createdAt: { $gte: new Date("2026-10-31T18:30:00Z"), $lt: new Date("2026-11-04T18:30:00Z") }
    });
    assert.equal(pipeline[1].$group._id.$dateToString.timezone, "Asia/Kolkata");
    return [{ _id: "2026-11-01", orders: 1 }, { _id: "2026-11-03", orders: 2 }];
  });
  const result = await invoke(getDailyProductEngagement, {
    seller: { _id: sellerId }, params: { productId: String(productId) }, query: { from: "2026-11-01", to: "2026-11-04" }
  });
  assert.deepEqual(result.data.totals, { impressions: 4, clicks: 3, orders: 3 });
  assert.deepEqual(result.data.cart, { cartUsers: 2, cartUnits: 5 });
  assert.deepEqual(result.data.days, [
    { date: "2026-11-01", impressions: 4, clicks: 1, orders: 1 },
    { date: "2026-11-02", impressions: 0, clicks: 2, orders: 0 },
    { date: "2026-11-03", impressions: 0, clicks: 0, orders: 2 }
  ]);
});

test("daily engagement rejects invalid calendar dates and oversized date ranges", async () => {
  for (const query of [{ from: "2026-02-30", to: "2026-03-01" }, { from: "2025-01-01", to: "2026-01-02" }]) {
    const result = await invoke(getDailyProductEngagement, {
      user: { role: "Super Admin" }, params: { productId: String(productId) }, query
    });
    assert.equal(result.status, 400);
  }
});

test("resellers can only request daily engagement for catalog-eligible products", async t => {
  t.mock.method(Product, "findOne", filter => {
    assert.equal(filter._id, String(productId));
    assert.equal(filter.status, "active");
    assert.ok(filter.$or.length);
    return { select: () => ({ lean: async () => null }) };
  });
  const result = await invoke(getDailyProductEngagement, {
    reseller: { _id: sellerId }, params: { productId: String(productId) }, query: { from: "2026-11-01", to: "2026-11-02" }
  });
  assert.equal(result.status, 404);
});

test("daily order counts for a reseller require the reseller's attribution", async t => {
  t.mock.method(Cart, "aggregate", async () => []);
  t.mock.method(Product, "findOne", () => ({ select: () => ({ lean: async () => ({ _id: productId }) }) }));
  t.mock.method(ProductEngagement, "aggregate", async () => []);
  t.mock.method(Order, "aggregate", async pipeline => {
    assert.equal(pipeline[0].$match["resellerAttribution.reseller"], sellerId);
    assert.deepEqual(pipeline[0].$match.items, { $elemMatch: { product: productId } });
    return [{ _id: "2026-11-01", orders: 1 }];
  });
  const result = await invoke(getDailyProductEngagement, {
    reseller: { _id: sellerId }, params: { productId: String(productId) }, query: { from: "2026-11-01", to: "2026-11-01" }
  });
  assert.deepEqual(result.data.days, [{ date: "2026-11-01", impressions: 0, clicks: 0, orders: 1 }]);
  assert.deepEqual(result.data.cart, { cartUsers: 0, cartUnits: 0 });
});
