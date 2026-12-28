import dotenv from "dotenv";
dotenv.config();

if (!process.env.DATABASE_URL) {
  throw new Error("DATABASE_URL is not defined in .env");
}

type Config = {
  DATABASE_URL: string;
  YOUTUBE_API_KEY: string;
  AI_SERVICE_URL: string;
  AI_SERVICE_API_KEY: string;
  JWT_SECRET: string;
  FRONTEND_URL: string;
  ALLOWED_ORIGINS: string[];
  PORT: number;
  STRIPE_SECRET_KEY: string;
  STRIPE_WEBHOOK_SECRET: string;
  RAZORPAY_KEY_ID: string;
  RAZORPAY_KEY_SECRET: string;
  RAZORPAY_WEBHOOK_SECRET: string;
  ALLOW_SANDBOX_PAYMENTS: boolean;
  GOOGLE_CLIENT_ID: string;
  GOOGLE_CLIENT_SECRET: string;
};


const frontendUrl = process.env.FRONTEND_URL || "*";
const jwtSecret =
  process.env.JWT_SECRET ||
  (process.env.NODE_ENV === "production" ? "" : "shortify-dev-jwt-secret-change-in-production");

if (process.env.NODE_ENV === "production" && !jwtSecret) {
  throw new Error("JWT_SECRET must be defined in production environment variables.");
}

function normalizeServiceUrl(raw: string, defaultUrl: string): string {
  const val = (raw || defaultUrl).trim().replace(/\/$/, "");
  if (!val) return defaultUrl;
  return /^https?:\/\//i.test(val) ? val : `http://${val}`;
}

const config: Config = {
  DATABASE_URL: process.env.DATABASE_URL,
  YOUTUBE_API_KEY: process.env.YOUTUBE_API_KEY || "",
  AI_SERVICE_URL: normalizeServiceUrl(process.env.AI_SERVICE_URL || "", "http://127.0.0.1:8000"),
  AI_SERVICE_API_KEY: process.env.AI_SERVICE_API_KEY || "",
  JWT_SECRET: jwtSecret || "shortify-fallback-secret",
  FRONTEND_URL: frontendUrl,
  ALLOWED_ORIGINS: frontendUrl
    .split(",")
    .map((o) => o.trim().replace(/\/$/, ""))
    .filter(Boolean),
  PORT: parseInt(process.env.PORT || "3200", 10),
  STRIPE_SECRET_KEY: (process.env.STRIPE_SECRET_KEY || "").trim(),
  STRIPE_WEBHOOK_SECRET: (process.env.STRIPE_WEBHOOK_SECRET || "").trim(),
  RAZORPAY_KEY_ID: (process.env.RAZORPAY_KEY_ID || "").trim(),
  RAZORPAY_KEY_SECRET: (process.env.RAZORPAY_KEY_SECRET || "").trim(),
  RAZORPAY_WEBHOOK_SECRET: (process.env.RAZORPAY_WEBHOOK_SECRET || "").trim(),
  ALLOW_SANDBOX_PAYMENTS:
    process.env.ALLOW_SANDBOX_PAYMENTS === "true" || process.env.NODE_ENV !== "production",

  GOOGLE_CLIENT_ID:
    (process.env.GOOGLE_CLIENT_ID || "").trim(),

  GOOGLE_CLIENT_SECRET:
    (process.env.GOOGLE_CLIENT_SECRET || "").trim(),
};

export default config;
