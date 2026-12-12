import crypto from "crypto";
import config from "../config/config.js";
import prisma from "../config/db.js";
import { PLAN_CATALOG, PLAN_RANK, type PlanTierKey } from "../config/plans.js";

export type ActiveBillingMode = "stripe" | "razorpay" | "sandbox" | "disabled";

export function getActiveBillingMode(): ActiveBillingMode {
  if (config.STRIPE_SECRET_KEY) return "stripe";
  if (config.RAZORPAY_KEY_ID && config.RAZORPAY_KEY_SECRET) return "razorpay";
  if (config.ALLOW_SANDBOX_PAYMENTS) return "sandbox";
  return "disabled";
}

export function generateLicenseKey(plan: PlanTierKey): string {
  const prefix = plan === "AGENCY" ? "AGNC" : plan === "CREATOR" ? "CRTR" : "FREE";
  const partA = crypto.randomBytes(2).toString("hex").toUpperCase();
  const partB = crypto.randomBytes(2).toString("hex").toUpperCase();
  const partC = crypto.randomBytes(2).toString("hex").toUpperCase();
  return `SHRT-${prefix}-${partA}-${partB}-${partC}`;
}

function getPrimaryFrontendOrigin(): string {
  const first = config.ALLOWED_ORIGINS[0];
  if (!first || first === "*") return "http://localhost:5173";
  return first.replace(/\/$/, "");
}

export async function syncPaidOrdersForUser(userId: string, email: string) {
  const normalizedEmail = email.trim().toLowerCase();
  const paidOrders = await prisma.paymentOrder.findMany({
    where: {
      status: "PAID",
      OR: [{ userId }, { email: normalizedEmail }],
    },
    orderBy: { paidAt: "desc" },
  });

  if (!paidOrders.length) return;

  const user = await prisma.user.findUnique({ where: { id: userId } });
  if (!user) return;

  let bestOrder = paidOrders[0]!;
  for (const order of paidOrders) {
    const orderRank = PLAN_RANK[order.plan as PlanTierKey] ?? 0;
    const bestRank = PLAN_RANK[bestOrder.plan as PlanTierKey] ?? 0;
    if (orderRank > bestRank) {
      bestOrder = order;
    }
  }

  const currentRank = PLAN_RANK[user.plan as PlanTierKey] ?? 0;
  const bestRank = PLAN_RANK[bestOrder.plan as PlanTierKey] ?? 0;

  if (bestRank > currentRank || (!user.licenseKey && bestOrder.licenseKey)) {
    await prisma.user.update({
      where: { id: user.id },
      data: {
        plan: bestRank > currentRank ? bestOrder.plan : user.plan,
        licenseKey: user.licenseKey || bestOrder.licenseKey,
        purchasedAt: user.purchasedAt || bestOrder.paidAt || new Date(),
      },
    });
  }

  await prisma.paymentOrder.updateMany({
    where: {
      email: normalizedEmail,
      status: "PAID",
      userId: null,
    },
    data: { userId: user.id },
  });
}

export async function fulfillOrder(orderId: string, providerOrderId?: string) {
  return prisma.$transaction(async (tx) => {
    const order = await tx.paymentOrder.findUnique({ where: { id: orderId } });
    if (!order) {
      throw new Error("Payment order not found.");
    }

    const licenseKey = order.licenseKey || generateLicenseKey(order.plan as PlanTierKey);
    const paidAt = order.paidAt || new Date();

    const updatedOrder =
      order.status === "PAID" && order.licenseKey
        ? order
        : await tx.paymentOrder.update({
            where: { id: order.id },
            data: {
              status: "PAID",
              paidAt,
              licenseKey,
              ...(providerOrderId ? { providerOrderId } : {}),
            },
          });

    const targetUser = order.userId
      ? await tx.user.findUnique({ where: { id: order.userId } })
      : await tx.user.findUnique({ where: { email: order.email.toLowerCase() } });

    if (targetUser) {
      const currentRank = PLAN_RANK[targetUser.plan as PlanTierKey] ?? 0;
      const purchasedRank = PLAN_RANK[order.plan as PlanTierKey] ?? 0;
      const nextPlan = purchasedRank >= currentRank ? order.plan : targetUser.plan;

      await tx.user.update({
        where: { id: targetUser.id },
        data: {
          plan: nextPlan,
          licenseKey: updatedOrder.licenseKey,
          purchasedAt: targetUser.purchasedAt || paidAt,
        },
      });

      if (!updatedOrder.userId) {
        await tx.paymentOrder.update({
          where: { id: updatedOrder.id },
          data: { userId: targetUser.id },
        });
      }
    }

    return updatedOrder;
  });
}

export async function createCheckoutOrder(params: {
  plan: Exclude<PlanTierKey, "FREE">;
  email: string;
  userId?: string | undefined;
}) {
  const mode = getActiveBillingMode();
  if (mode === "disabled") {
    throw new Error("Payments are not configured on this server yet.");
  }

  const def = PLAN_CATALOG[params.plan];
  const email = params.email.trim().toLowerCase();
  const provider =
    mode === "stripe" ? "STRIPE" : mode === "razorpay" ? "RAZORPAY" : "SANDBOX";

  const order = await prisma.paymentOrder.create({
    data: {
      userId: params.userId ?? null,
      email,
      plan: params.plan,
      amountCents: def.amountCents,
      currency: mode === "razorpay" ? "INR" : "USD",
      provider,
      status: "PENDING",
    },
  });

  if (mode === "stripe") {
    const origin = getPrimaryFrontendOrigin();
    const form = new URLSearchParams({
      mode: "payment",
      customer_email: email,
      success_url: `${origin}/?checkout=success&orderId=${encodeURIComponent(order.id)}&session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${origin}/?checkout=cancelled&orderId=${encodeURIComponent(order.id)}`,
      "line_items[0][price_data][currency]": "usd",
      "line_items[0][price_data][product_data][name]": `Shortify ${def.label} (One-Time License)`,
      "line_items[0][price_data][unit_amount]": String(def.amountCents),
      "line_items[0][quantity]": "1",
      "metadata[orderId]": order.id,
      "metadata[plan]": params.plan,
    });

    const resp = await fetch("https://api.stripe.com/v1/checkout/sessions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${config.STRIPE_SECRET_KEY}`,
        "Content-Type": "application/x-www-form-urlencoded",
      },
      body: form.toString(),
    });
    const session = (await resp.json().catch(() => null)) as any;
    if (!resp.ok || !session?.url || !session?.id) {
      throw new Error(session?.error?.message || "Could not create Stripe Checkout session.");
    }

    await prisma.paymentOrder.update({
      where: { id: order.id },
      data: { providerOrderId: String(session.id) },
    });

    return {
      mode: "stripe" as const,
      orderId: order.id,
      checkoutUrl: String(session.url),
      plan: def,
    };
  }

  if (mode === "razorpay") {
    const auth = Buffer.from(`${config.RAZORPAY_KEY_ID}:${config.RAZORPAY_KEY_SECRET}`).toString("base64");
    const resp = await fetch("https://api.razorpay.com/v1/orders", {
      method: "POST",
      headers: {
        Authorization: `Basic ${auth}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        amount: def.amountInrPaise,
        currency: "INR",
        receipt: order.id,
        notes: { orderId: order.id, plan: params.plan, email },
      }),
    });
    const rzpOrder = (await resp.json().catch(() => null)) as any;
    if (!resp.ok || !rzpOrder?.id) {
      throw new Error(rzpOrder?.error?.description || "Could not create Razorpay order.");
    }

    await prisma.paymentOrder.update({
      where: { id: order.id },
      data: { providerOrderId: String(rzpOrder.id) },
    });

    return {
      mode: "razorpay" as const,
      orderId: order.id,
      keyId: config.RAZORPAY_KEY_ID,
      razorpayOrderId: String(rzpOrder.id),
      amount: def.amountInrPaise,
      currency: "INR",
      plan: def,
    };
  }

  return {
    mode: "sandbox" as const,
    orderId: order.id,
    plan: def,
  };
}

export async function confirmStripeOrder(orderId: string, sessionId: string) {
  if (!config.STRIPE_SECRET_KEY) {
    throw new Error("Stripe is not configured on this server.");
  }

  const resp = await fetch(
    `https://api.stripe.com/v1/checkout/sessions/${encodeURIComponent(sessionId)}`,
    {
      headers: { Authorization: `Bearer ${config.STRIPE_SECRET_KEY}` },
    },
  );
  const session = (await resp.json().catch(() => null)) as any;
  if (!resp.ok || !session) {
    throw new Error("Could not verify Stripe Checkout session.");
  }

  if (session.metadata?.orderId !== orderId || session.payment_status !== "paid") {
    throw new Error("Payment has not completed yet.");
  }

  return fulfillOrder(orderId, String(session.id));
}

export async function confirmRazorpayOrder(params: {
  orderId: string;
  razorpayOrderId: string;
  razorpayPaymentId: string;
  razorpaySignature: string;
}) {
  if (!config.RAZORPAY_KEY_SECRET) {
    throw new Error("Razorpay is not configured on this server.");
  }

  const expected = crypto
    .createHmac("sha256", config.RAZORPAY_KEY_SECRET)
    .update(`${params.razorpayOrderId}|${params.razorpayPaymentId}`)
    .digest("hex");

  const sigBuf = Buffer.from(params.razorpaySignature, "utf8");
  const expBuf = Buffer.from(expected, "utf8");
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    throw new Error("Invalid Razorpay payment signature.");
  }

  return fulfillOrder(params.orderId, params.razorpayOrderId);
}

export function verifyStripeWebhookSignature(rawBody: Buffer, header: string): any {
  if (!config.STRIPE_WEBHOOK_SECRET) {
    throw new Error("STRIPE_WEBHOOK_SECRET is not configured.");
  }
  const parts = Object.fromEntries(
    header.split(",").map((kv) => {
      const idx = kv.indexOf("=");
      return idx > -1 ? [kv.slice(0, idx).trim(), kv.slice(idx + 1).trim()] : ["", ""];
    }),
  );
  const timestamp = parts["t"];
  const v1 = parts["v1"];
  if (!timestamp || !v1) {
    throw new Error("Malformed Stripe-Signature header.");
  }

  const expected = crypto
    .createHmac("sha256", config.STRIPE_WEBHOOK_SECRET)
    .update(`${timestamp}.${rawBody.toString("utf8")}`)
    .digest("hex");

  const v1Buf = Buffer.from(v1, "utf8");
  const expBuf = Buffer.from(expected, "utf8");
  if (v1Buf.length !== expBuf.length || !crypto.timingSafeEqual(v1Buf, expBuf)) {
    throw new Error("Invalid Stripe webhook signature.");
  }

  return JSON.parse(rawBody.toString("utf8"));
}

export async function redeemLicenseForUser(userId: string, rawKey: string) {
  const key = rawKey.trim().toUpperCase();
  if (!/^SHRT-(CRTR|AGNC)-[A-F0-9]{4}-[A-F0-9]{4}-[A-F0-9]{4}$/.test(key)) {
    throw new Error("Invalid license key format. Expected SHRT-XXXX-XXXX-XXXX-XXXX.");
  }

  const order = await prisma.paymentOrder.findUnique({ where: { licenseKey: key } });
  if (!order || order.status !== "PAID") {
    throw new Error("License key not found or payment has not been completed.");
  }

  if (order.userId && order.userId !== userId) {
    throw new Error("This license key is already activated on another account.");
  }

  const user = await prisma.user.findUnique({ where: { id: userId } });
  if (!user) {
    throw new Error("User account not found.");
  }

  const currentRank = PLAN_RANK[user.plan as PlanTierKey] ?? 0;
  const orderRank = PLAN_RANK[order.plan as PlanTierKey] ?? 0;
  const nextPlan = orderRank > currentRank ? order.plan : user.plan;

  const updated = await prisma.$transaction(async (tx) => {
    const nextUser = await tx.user.update({
      where: { id: userId },
      data: {
        plan: nextPlan,
        licenseKey: key,
        purchasedAt: user.purchasedAt || order.paidAt || new Date(),
      },
    });
    if (!order.userId) {
      await tx.paymentOrder.update({
        where: { id: order.id },
        data: { userId },
      });
    }
    return nextUser;
  });

  return { user: updated, order };
}
