import express from "express";
import config from "./config/config.js";
import prisma from "./config/db.js";
import { CLIPS_DIR, VIDEO_DIR } from "./config/paths.js";
import paymentController from "./controllers/payment.controller.js";
import authRoutes from "./routes/auth.routes.js";
import paymentRoutes from "./routes/payment.routes.js";
import urlRoutes from "./routes/url.route.js";
import videoRoutes from "./routes/video.routes.js";
import { getActiveBillingMode } from "./services/payment.service.js";

function isOriginAllowed(origin: string, allowedList: string[]): boolean {
  for (const entry of allowedList) {
    if (entry === "*" || entry === origin) return true;
    if (entry.startsWith("https://*.") && origin.startsWith("https://")) {
      const suffix = entry.slice("https://*".length); // e.g. ".vercel.app"
      if (origin.endsWith(suffix)) return true;
    }
  }
  return false;
}

const app = express();
app.disable("x-powered-by");

// ─── Security Headers & CORS ─────────────────────────────
app.use((req, res, next) => {
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("X-Frame-Options", "DENY");
  res.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");

  const reqOrigin = req.headers.origin;
  const allowAny = config.ALLOWED_ORIGINS.includes("*");

  if (allowAny) {
    res.header("Access-Control-Allow-Origin", "*");
  } else if (reqOrigin && isOriginAllowed(reqOrigin, config.ALLOWED_ORIGINS)) {
    res.header("Access-Control-Allow-Origin", reqOrigin);
    res.header("Vary", "Origin");
  } else if (config.ALLOWED_ORIGINS[0]) {
    res.header("Access-Control-Allow-Origin", config.ALLOWED_ORIGINS[0]);
  }

  res.header("Access-Control-Allow-Headers", "Origin, X-Requested-With, Content-Type, Accept, Authorization");
  res.header("Access-Control-Allow-Methods", "GET, POST, PUT, DELETE, OPTIONS");
  if (req.method === "OPTIONS") {
    return res.sendStatus(200);
  }
  next();
});

// Raw body webhook must be registered BEFORE express.json() for Stripe signature verification
app.post(
  "/api/v1/billing/webhook/stripe",
  express.raw({ type: "application/json", limit: "1mb" }),
  paymentController.stripeWebhookHandler,
);

app.use(express.json({ limit: "1mb" }));

// ─── Rate Limiting (simple in-memory) ────────────────────
const rateLimitMap = new Map<string, { count: number; resetAt: number }>();
const RATE_LIMIT_WINDOW_MS = 60_000;
const RATE_LIMIT_MAX = 10;

function rateLimiter(req: express.Request, res: express.Response, next: express.NextFunction) {
  if (req.method === "GET") return next();
  const ip = req.ip || req.socket.remoteAddress || "unknown";
  const now = Date.now();
  const entry = rateLimitMap.get(ip);

  if (!entry || now > entry.resetAt) {
    rateLimitMap.set(ip, { count: 1, resetAt: now + RATE_LIMIT_WINDOW_MS });
    return next();
  }

  if (entry.count >= RATE_LIMIT_MAX) {
    return res.status(429).json({
      success: false,
      error: "Too many requests. Please wait a minute and try again.",
    });
  }

  entry.count++;
  return next();
}

app.use("/api/v1/url", rateLimiter);
app.use("/api/v1/jobs", rateLimiter);
app.use("/api/v1/register", rateLimiter);
app.use("/api/v1/login", rateLimiter);
app.use("/api/v1/billing/checkout", rateLimiter);
app.use("/api/v1/billing/sandbox/complete", rateLimiter);
app.use("/api/v1/billing/redeem", rateLimiter);

// ─── Static File Serving ─────────────────────────────────
app.use("/media/clips", express.static(CLIPS_DIR));
app.use("/media/video", express.static(VIDEO_DIR));

// ─── Health Check ────────────────────────────────────────
app.get("/health", (req, res) => {
  res.status(200).json({
    status: "healthy",
    service: "shortify-backend",
    version: "1.0.0",
    uptime: process.uptime(),
  });
});

app.get("/health/connections", async (_req, res) => {
  let database = "error";
  try {
    await prisma.$queryRaw`SELECT 1`;
    database = "connected";
  } catch {
    database = "error";
  }

  let aiService = "unreachable";
  let aiServiceStatus = 0;
  try {
    const aiResp = await fetch(`${config.AI_SERVICE_URL}/health`, {
      signal: AbortSignal.timeout(8000),
    });
    aiServiceStatus = aiResp.status;
    aiService = aiResp.ok ? "connected" : "error";
  } catch {
    aiService = "unreachable";
  }

  let aiServiceOrigin = config.AI_SERVICE_URL;
  try {
    aiServiceOrigin = new URL(config.AI_SERVICE_URL).origin;
  } catch {
    // keep raw safe string
  }

  return res.status(200).json({
    success: database === "connected" && aiService === "connected",
    backend: "connected",
    database,
    aiService,
    aiServiceStatus,
    aiServiceOrigin,
    allowedOrigins: config.ALLOWED_ORIGINS,
    billingMode: getActiveBillingMode(),
  });
});

// ─── Routes ──────────────────────────────────────────────
app.use("/api/v1", authRoutes);
app.use("/api/v1", urlRoutes);
app.use("/api/v1", videoRoutes);
app.use("/api/v1", paymentRoutes);

app.get("/", (req, res) => {
  res.status(200).json({
    success: true,
    message: "Shortify Backend API — Running",
    docs: {
      health: "/health",
      jobs: "POST /api/v1/jobs | GET /api/v1/jobs/:jobId",
      pipeline: "POST /api/v1/url",
      auth: "/api/v1/register | /api/v1/login",
      billing: "GET /api/v1/billing/plans | POST /api/v1/billing/checkout",
    },
  });
});

export default app;
