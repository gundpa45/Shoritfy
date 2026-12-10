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
};

const frontendUrl = process.env.FRONTEND_URL || "*";
const jwtSecret =
  process.env.JWT_SECRET ||
  (process.env.NODE_ENV === "production" ? "" : "shortify-dev-jwt-secret-change-in-production");

if (process.env.NODE_ENV === "production" && !jwtSecret) {
  throw new Error("JWT_SECRET must be defined in production environment variables.");
}

const config: Config = {
  DATABASE_URL: process.env.DATABASE_URL,
  YOUTUBE_API_KEY: process.env.YOUTUBE_API_KEY || "",
  AI_SERVICE_URL: (process.env.AI_SERVICE_URL || "http://127.0.0.1:8000").replace(/\/$/, ""),
  AI_SERVICE_API_KEY: process.env.AI_SERVICE_API_KEY || "",
  JWT_SECRET: jwtSecret || "shortify-fallback-secret",
  FRONTEND_URL: frontendUrl,
  ALLOWED_ORIGINS: frontendUrl
    .split(",")
    .map((o) => o.trim())
    .filter(Boolean),
  PORT: parseInt(process.env.PORT || "3200", 10),
};

export default config;
