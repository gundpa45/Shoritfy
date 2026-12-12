import type { Request, Response } from "express";
import config from "../config/config.js";
import prisma from "../config/db.js";
import { getQuotaSummary, normalizePlanKey, PLAN_CATALOG } from "../config/plans.js";
import {
  confirmRazorpayOrder,
  confirmStripeOrder,
  createCheckoutOrder,
  fulfillOrder,
  getActiveBillingMode,
  redeemLicenseForUser,
  verifyStripeWebhookSignature,
} from "../services/payment.service.js";

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

async function listPlansHandler(_req: Request, res: Response) {
  return res.status(200).json({
    success: true,
    mode: getActiveBillingMode(),
    plans: [PLAN_CATALOG.FREE, PLAN_CATALOG.CREATOR, PLAN_CATALOG.AGENCY],
  });
}

async function billingStatusHandler(req: Request, res: Response) {
  if (!req.user) {
    return res.status(401).json({ success: false, error: "Authentication required." });
  }

  const [user, orders] = await Promise.all([
    prisma.user.findUnique({
      where: { id: req.user.id },
      select: {
        id: true,
        email: true,
        plan: true,
        licenseKey: true,
        purchasedAt: true,
        creditsUsed: true,
      },
    }),
    prisma.paymentOrder.findMany({
      where: { userId: req.user.id },
      orderBy: { createdAt: "desc" },
      take: 20,
      select: {
        id: true,
        plan: true,
        amountCents: true,
        currency: true,
        provider: true,
        status: true,
        licenseKey: true,
        paidAt: true,
        createdAt: true,
      },
    }),
  ]);

  if (!user) {
    return res.status(404).json({ success: false, error: "User not found." });
  }

  return res.status(200).json({
    success: true,
    mode: getActiveBillingMode(),
    plan: user.plan,
    licenseKey: user.licenseKey,
    purchasedAt: user.purchasedAt,
    quota: getQuotaSummary(user.plan, user.creditsUsed),
    orders,
  });
}

async function createCheckoutHandler(req: Request, res: Response) {
  try {
    const planKey = normalizePlanKey(req.body?.plan);
    const emailRaw =
      typeof req.body?.email === "string" && req.body.email.trim()
        ? req.body.email.trim().toLowerCase()
        : req.user?.email || "";

    if (!EMAIL_REGEX.test(emailRaw)) {
      return res.status(400).json({ success: false, error: "Enter a valid license delivery email." });
    }

    if (!planKey) {
      return res.status(400).json({ success: false, error: "Invalid plan selected." });
    }

    if (planKey === "FREE") {
      return res.status(200).json({
        success: true,
        mode: "free",
        plan: PLAN_CATALOG.FREE,
        message: "Starter Demo is free with up to 3 test videos included.",
      });
    }

    const checkout = await createCheckoutOrder({
      plan: planKey,
      email: emailRaw,
      userId: req.user?.id,
    });

    return res.status(201).json({
      success: true,
      ...checkout,
    });
  } catch (error: any) {
    return res.status(400).json({
      success: false,
      error: error?.message || "Could not initialize checkout.",
    });
  }
}

async function completeSandboxHandler(req: Request, res: Response) {
  if (!config.ALLOW_SANDBOX_PAYMENTS) {
    return res.status(403).json({
      success: false,
      error: "Sandbox payments are disabled in production mode.",
    });
  }

  const orderId = typeof req.body?.orderId === "string" ? req.body.orderId.trim() : "";
  const outcome = req.body?.outcome === "fail" ? "fail" : "succeed";

  if (!orderId) {
    return res.status(400).json({ success: false, error: "orderId is required." });
  }

  try {
    const existing = await prisma.paymentOrder.findUnique({ where: { id: orderId } });
    if (!existing) {
      return res.status(404).json({ success: false, error: "Checkout order not found." });
    }
    if (existing.provider !== "SANDBOX") {
      return res.status(400).json({ success: false, error: "Order does not use sandbox mode." });
    }

    if (outcome === "fail") {
      const failed = await prisma.paymentOrder.update({
        where: { id: orderId },
        data: { status: "FAILED" },
      });
      return res.status(402).json({
        success: false,
        error: "Sandbox payment declined (simulated card failure).",
        order: failed,
      });
    }

    const order = await fulfillOrder(orderId, `sandbox_${orderId}`);
    return res.status(200).json({
      success: true,
      order,
      licenseKey: order.licenseKey,
    });
  } catch (error: any) {
    return res.status(400).json({
      success: false,
      error: error?.message || "Could not complete sandbox checkout.",
    });
  }
}

async function confirmCheckoutHandler(req: Request, res: Response) {
  try {
    const orderId = typeof req.body?.orderId === "string" ? req.body.orderId.trim() : "";
    const sessionId = typeof req.body?.sessionId === "string" ? req.body.sessionId.trim() : "";
    const razorpayOrderId =
      typeof req.body?.razorpayOrderId === "string" ? req.body.razorpayOrderId.trim() : "";
    const razorpayPaymentId =
      typeof req.body?.razorpayPaymentId === "string" ? req.body.razorpayPaymentId.trim() : "";
    const razorpaySignature =
      typeof req.body?.razorpaySignature === "string" ? req.body.razorpaySignature.trim() : "";

    if (!orderId) {
      return res.status(400).json({ success: false, error: "orderId is required." });
    }

    if (sessionId) {
      const order = await confirmStripeOrder(orderId, sessionId);
      return res.status(200).json({ success: true, order, licenseKey: order.licenseKey });
    }

    if (razorpayOrderId && razorpayPaymentId && razorpaySignature) {
      const order = await confirmRazorpayOrder({
        orderId,
        razorpayOrderId,
        razorpayPaymentId,
        razorpaySignature,
      });
      return res.status(200).json({ success: true, order, licenseKey: order.licenseKey });
    }

    return res.status(400).json({ success: false, error: "Missing payment confirmation details." });
  } catch (error: any) {
    return res.status(400).json({
      success: false,
      error: error?.message || "Payment verification failed.",
    });
  }
}

async function stripeWebhookHandler(req: Request, res: Response) {
  try {
    const signature = String(req.headers["stripe-signature"] || "");
    const rawBody = Buffer.isBuffer(req.body) ? req.body : Buffer.from(JSON.stringify(req.body || {}));
    const event = verifyStripeWebhookSignature(rawBody, signature);

    if (event?.type === "checkout.session.completed") {
      const session = event.data?.object;
      const orderId = session?.metadata?.orderId;
      if (orderId && session?.payment_status === "paid") {
        await fulfillOrder(String(orderId), String(session.id || ""));
      }
    }

    return res.status(200).json({ received: true });
  } catch (error: any) {
    console.warn("⚠️ Stripe webhook verification failed:", error?.message || error);
    return res.status(400).json({ success: false, error: error?.message || "Invalid webhook." });
  }
}

async function redeemLicenseHandler(req: Request, res: Response) {
  if (!req.user) {
    return res.status(401).json({ success: false, error: "Sign in to activate a license key." });
  }
  const licenseKey = typeof req.body?.licenseKey === "string" ? req.body.licenseKey : "";
  if (!licenseKey.trim()) {
    return res.status(400).json({ success: false, error: "Enter your license key." });
  }

  try {
    const { user, order } = await redeemLicenseForUser(req.user.id, licenseKey);
    return res.status(200).json({
      success: true,
      plan: user.plan,
      licenseKey: user.licenseKey,
      purchasedAt: user.purchasedAt,
      quota: getQuotaSummary(user.plan, user.creditsUsed),
      orderId: order.id,
    });
  } catch (error: any) {
    return res.status(400).json({
      success: false,
      error: error?.message || "Could not redeem license key.",
    });
  }
}

export default {
  listPlansHandler,
  billingStatusHandler,
  createCheckoutHandler,
  completeSandboxHandler,
  confirmCheckoutHandler,
  stripeWebhookHandler,
  redeemLicenseHandler,
};
