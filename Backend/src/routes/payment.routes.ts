import { Router } from "express";
import paymentController from "../controllers/payment.controller.js";
import { optionalAuth, requireAuth } from "../middleware/auth.middleware.js";

const router = Router();

router.get("/billing/plans", paymentController.listPlansHandler);
router.get("/billing/status", requireAuth, paymentController.billingStatusHandler);
router.post("/billing/checkout", optionalAuth, paymentController.createCheckoutHandler);
router.post("/billing/sandbox/complete", optionalAuth, paymentController.completeSandboxHandler);
router.post("/billing/confirm", optionalAuth, paymentController.confirmCheckoutHandler);
router.post("/billing/redeem", requireAuth, paymentController.redeemLicenseHandler);

export default router;
