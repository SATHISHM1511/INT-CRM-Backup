// routes/billingRoutes.js
import express from "express";
import * as billingCtrl from "../controllers/billingController.js";
import { authMiddleware } from "../middleware/auth.js"; // Ensure admin check if needed

const router = express.Router();

// Subscription Plans
router.get("/plans", authMiddleware, billingCtrl.getPlans);

// Current Subscription
router.get("/subscription", authMiddleware, billingCtrl.getMySubscription);

// Payment History
router.get("/history", authMiddleware, billingCtrl.getPaymentHistory);

// Create Payment Order (Cashfree)
router.post("/create-order", authMiddleware, billingCtrl.createPaymentOrder);

// Webhook Handler (Cashfree) - No auth required for webhooks
router.post("/webhook", billingCtrl.handleWebhook);

// Retry Failed Payment
router.post("/retry-payment/:id", authMiddleware, billingCtrl.retryPayment);

// Toggle Auto-Renew
router.post("/toggle-autorenew", authMiddleware, billingCtrl.toggleAutoRenew);

// Download Invoice
router.get("/download-invoice/:id", authMiddleware, billingCtrl.downloadInvoice);

// ── NEW: Trial Status (admin + employee – any authenticated user)
router.get("/trial-status", authMiddleware, billingCtrl.getTrialStatus);

// ── NEW: Plan Usage (admin only – shows admin/employee counts vs. limits)
router.get("/plan-usage", authMiddleware, billingCtrl.getPlanUsage);

export default router;
