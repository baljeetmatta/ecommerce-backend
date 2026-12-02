import { getProductEngagement, getProductCartContacts, getSelectedProductEngagement, getProductOrders, getDailyProductEngagement } from "../controllers/productEngagementController.js";
import express from "express";
import { getDashboardMetrics } from "../controllers/analyticsController.js";
import { authorize, protect } from "../middleware/authMiddleware.js";

const router = express.Router();

router.use(protect);
router.get("/", authorize("Super Admin", "Analyst"), getDashboardMetrics);
router.get("/product-engagement", getProductEngagement);
router.get("/product-engagement/:productId/cart", getProductCartContacts);
router.get("/product-engagement/:productId", getSelectedProductEngagement);
router.get("/product-engagement/:productId/daily", getDailyProductEngagement);
router.get("/product-engagement/:productId/orders", getProductOrders);

export default router;
