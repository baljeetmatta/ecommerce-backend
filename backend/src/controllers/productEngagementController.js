import mongoose from "mongoose";
import Cart from "../models/Cart.js";
import Customer from "../models/Customer.js";
import Order from "../models/Order.js";
import Product from "../models/Product.js";
import ProductEngagement from "../models/ProductEngagement.js";
import { sellerAvailable } from "./resellerController.js";
import { resellerCatalogFilter } from "../utils/resellerPricing.js";
import asyncHandler from "../utils/asyncHandler.js";

const metrics = ["impressions", "clicks", "cartUsers"];
const pageSize = 20;
const getPage = (value) => Math.min(100000, Math.max(1, Number.parseInt(value, 10) || 1));

const dayFormatter = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Asia/Kolkata", year: "numeric", month: "2-digit", day: "2-digit"
});
const engagementDay = () => {
  const parts = Object.fromEntries(dayFormatter.formatToParts(new Date()).map(({ type, value }) => [type, value]));
  return `${parts.year}-${parts.month}-${parts.day}`;
};
const dateValue = (day) => {
  if (typeof day !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(day)) return NaN;
  const date = new Date(`${day}T00:00:00Z`);
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === day ? date.getTime() : NaN;
};

export const recordProductEngagement = asyncHandler(async (req, res) => {
  const { type, productIds } = req.body || {};
  if (!["impressions", "clicks"].includes(type) || !Array.isArray(productIds) ||
      productIds.length < 1 || productIds.length > 50 ||
      !productIds.every(id => typeof id === "string" && mongoose.isObjectIdOrHexString(id))) {
    return res.status(400).json({ message: "Provide a valid engagement type and 1–50 product IDs." });
  }

  const day = engagementDay();
  const products = await Product.find({
    _id: { $in: productIds },
    status: "active",
    $or: [{ seller: null }, { sellerEnabled: true, approvalStatus: { $in: ["approved", "pending_update", "rejected_update"] } }]
  }).select("_id").lean();

  if (products.length) {
    await ProductEngagement.bulkWrite(products.map(({ _id }) => ({
      updateOne: { filter: { _id }, update: { $inc: { [type]: 1, [`daily.${day}.${type}`]: 1 } }, upsert: true }
    })), { ordered: false });
  }
  res.sendStatus(204);
});

const hasDashboardAccess = (req) => Boolean(req.seller || ["Super Admin", "Analyst"].includes(req.user?.role));
const productScope = (req) => req.seller ? { seller: req.seller._id } : {};

const activeCartItems = { status: "active", customer: { $type: "objectId" }, "items.quantity": { $gt: 0 } };
const cartCustomerLookup = [
  { $lookup: {
    from: Customer.collection.name, localField: "_id", foreignField: "_id",
    as: "contact"
  } },
  { $unwind: "$contact" }
];

const cartTotals = [
  { $group: { _id: "$customer", units: { $sum: "$items.quantity" } } },
  ...cartCustomerLookup,
  { $group: { _id: null, cartUsers: { $sum: 1 }, cartUnits: { $sum: "$units" } } }
];

const engagementStages = [
  { $project: { name: 1, sku: 1 } },
  { $lookup: { from: ProductEngagement.collection.name, localField: "_id", foreignField: "_id", as: "engagement" } },
  { $lookup: {
    from: Cart.collection.name, localField: "_id", foreignField: "items.product",
    let: { productId: "$_id" },
    pipeline: [
      { $match: activeCartItems },
      { $unwind: "$items" },
      { $match: { "items.quantity": { $gt: 0 }, $expr: { $eq: ["$items.product", "$$productId"] } } },
      ...cartTotals
    ],
    as: "carts"
  } },
  { $project: {
    name: 1, sku: 1,
    impressions: { $ifNull: [{ $first: "$engagement.impressions" }, 0] },
    clicks: { $ifNull: [{ $first: "$engagement.clicks" }, 0] },
    cartUsers: { $ifNull: [{ $first: "$carts.cartUsers" }, 0] },
    cartUnits: { $ifNull: [{ $first: "$carts.cartUnits" }, 0] }
  } }
];

export const getProductEngagement = asyncHandler(async (req, res) => {
  if (!hasDashboardAccess(req)) return res.sendStatus(403);
  res.set("Cache-Control", "private, no-store");
  const page = getPage(req.query.page);
  const sort = metrics.includes(req.query.sort) ? req.query.sort : "impressions";
  const query = typeof req.query.q === "string" ? req.query.q.trim().slice(0, 100) : "";
  const search = query && new RegExp(query.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i");
  const productFilter = { ...productScope(req), ...(search && { $or: [{ name: search }, { sku: search }] }) };
  const rankings = Object.fromEntries(metrics.map(metric => [metric, [
    { $match: { [metric]: { $gt: 0 } } },
    { $sort: { [metric]: -1, _id: 1 } },
    { $limit: 5 }
  ]]));

  const [result] = await Product.aggregate([
    { $match: productFilter },
    ...engagementStages,
    { $facet: {
      ...rankings,
      items: [{ $sort: { [sort]: -1, _id: 1 } }, { $skip: (page - 1) * pageSize }, { $limit: pageSize }],
      total: [{ $count: "count" }]
    } }
  ]);

  const { items, total, ...top } = result;
  res.json({ top, items, page, pageSize, total: total[0]?.count || 0 });
});

export const getProductCartContacts = asyncHandler(async (req, res) => {
  // Analytics access alone does not grant access to customer contact details.
  if (!req.seller && req.user?.role !== "Super Admin") return res.sendStatus(403);
  res.set("Cache-Control", "private, no-store");
  const { productId } = req.params;
  if (!mongoose.isObjectIdOrHexString(productId)) return res.sendStatus(404);
  const product = await Product.findOne({ _id: productId, ...productScope(req) }).select("name").lean();
  if (!product) return res.sendStatus(404);

  const page = getPage(req.query.page);
  const [result] = await Cart.aggregate([
    { $match: {
      ...activeCartItems,
      items: { $elemMatch: { product: product._id, quantity: { $gt: 0 } } }
    } },
    { $group: { _id: "$customer" } },
    ...cartCustomerLookup,
    { $facet: {
      items: [
        { $sort: { _id: 1 } },
        { $skip: (page - 1) * pageSize },
        { $limit: pageSize },
        { $project: { _id: "$contact._id", name: "$contact.name", email: "$contact.email", phone: "$contact.phone" } }
      ],
      total: [{ $count: "count" }]
    } }
  ]);

  res.json({ product, items: result.items, page, pageSize, total: result.total[0]?.count || 0 });
});

export const getSelectedProductEngagement = asyncHandler(async (req, res) => {
  if (!hasDashboardAccess(req)) return res.sendStatus(403);
  const { productId } = req.params;
  if (!mongoose.isObjectIdOrHexString(productId)) return res.sendStatus(404);
  res.set("Cache-Control", "private, no-store");

  const [product] = await Product.aggregate([
    { $match: { _id: new mongoose.Types.ObjectId(productId), ...productScope(req) } },
    ...engagementStages
  ]);
  if (!product) return res.sendStatus(404);
  res.json(product);
});

const dayMs = 86400000;
const indiaOffsetMs = 330 * 60000;

const productOrderScope = (req, productId) => ({
  items: { $elemMatch: {
    product: productId,
    ...(req.seller && { seller: { $in: [req.seller._id, null] } })
  } },
  ...(req.reseller && { "resellerAttribution.reseller": req.reseller._id })
});

export const getDailyProductEngagement = asyncHandler(async (req, res) => {
  if (!req.reseller && !hasDashboardAccess(req)) return res.sendStatus(403);
  const { productId } = req.params;
  if (!mongoose.isObjectIdOrHexString(productId)) return res.sendStatus(404);
  const { from, to } = req.query;
  const start = dateValue(from);
  const end = dateValue(to);
  if (!Number.isFinite(start) || !Number.isFinite(end) || start > end || end - start >= 366 * dayMs) {
    return res.status(400).json({ message: "Enter a valid date range of up to 366 days." });
  }

  const scope = req.reseller ? resellerCatalogFilter : productScope(req);
  const product = await Product.findOne({ _id: productId, ...scope }).select("_id seller").lean();
  if (!product || (req.reseller && !await sellerAvailable(product))) return res.sendStatus(404);
  res.set("Cache-Control", "private, no-store");

  const [[counts], orderDays, [cart]] = await Promise.all([
    ProductEngagement.aggregate([
      { $match: { _id: product._id } },
      { $project: {
        daily: { $filter: {
          input: { $objectToArray: { $ifNull: ["$daily", {}] } },
          as: "day",
          cond: { $and: [{ $gte: ["$$day.k", from] }, { $lte: ["$$day.k", to] }] }
        } }
      } }
    ]),
    Order.aggregate([
      { $match: {
        ...productOrderScope(req, product._id),
        createdAt: { $gte: new Date(start - indiaOffsetMs), $lt: new Date(end + dayMs - indiaOffsetMs) }
      } },
      { $group: {
        _id: { $dateToString: { format: "%Y-%m-%d", date: "$createdAt", timezone: "Asia/Kolkata" } },
        orders: { $sum: 1 }
      } }
    ]),
    Cart.aggregate([
      { $match: { ...activeCartItems, items: { $elemMatch: { product: product._id, quantity: { $gt: 0 } } } } },
      { $unwind: "$items" },
      { $match: { "items.product": product._id, "items.quantity": { $gt: 0 } } },
      ...cartTotals,
      { $project: { _id: 0, cartUsers: 1, cartUnits: 1 } }
    ])
  ]);
  const byDate = new Map((counts?.daily || []).map(({ k, v }) => [
    k, { date: k, impressions: v.impressions || 0, clicks: v.clicks || 0, orders: 0 }
  ]));
  for (const { _id: date, orders } of orderDays) {
    byDate.set(date, { date, impressions: 0, clicks: 0, ...byDate.get(date), orders });
  }
  const days = [...byDate.values()]
    .filter(day => day.impressions || day.clicks || day.orders)
    .sort((a, b) => a.date.localeCompare(b.date));
  const totals = days.reduce((sum, day) => ({
    impressions: sum.impressions + day.impressions,
    clicks: sum.clicks + day.clicks,
    orders: sum.orders + day.orders
  }), { impressions: 0, clicks: 0, orders: 0 });
  res.json({ from, to, totals, days, cart: cart || { cartUsers: 0, cartUnits: 0 } });
});

export const getProductOrders = asyncHandler(async (req, res) => {
  if (!req.seller && req.user?.role !== "Super Admin") return res.sendStatus(403);
  const { productId } = req.params;
  if (!mongoose.isObjectIdOrHexString(productId)) return res.sendStatus(404);
  const product = await Product.findOne({ _id: productId, ...productScope(req) }).select("_id").lean();
  if (!product) return res.sendStatus(404);
  res.set("Cache-Control", "private, no-store");

  const page = getPage(req.query.page);
  const sellerId = req.seller?._id;
  const filter = productOrderScope(req, product._id);
  const [orders, total] = await Promise.all([
    Order.find(filter)
      .select("orderNumber createdAt status paymentStatus customer address.name items.product items.seller items.sku items.quantity items.price items.sellerStatus")
      .populate("customer", "name")
      .sort({ createdAt: -1, _id: -1 })
      .skip((page - 1) * pageSize)
      .limit(pageSize)
      .lean(),
    Order.countDocuments(filter)
  ]);

  const items = orders.map(order => ({
    _id: order._id,
    orderNumber: order.orderNumber,
    createdAt: order.createdAt,
    customerName: order.customer?.name || order.address?.name,
    status: order.status,
    paymentStatus: order.paymentStatus,
    lines: order.items
      .filter(item => product._id.equals(item.product) && (!sellerId || !item.seller || sellerId.equals(item.seller)))
      .map(({ _id, sku, quantity, price, sellerStatus }) => ({ _id, sku, quantity, price, status: sellerStatus || order.status }))
  }));
  res.json({ items, page, pageSize, total });
});
