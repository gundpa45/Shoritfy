import type { Request, Response } from "express";
import jwt from "jsonwebtoken";
import config from "../config/config.js";
import prisma from "../config/db.js";
import { getQuotaSummary } from "../config/plans.js";
import { syncPaidOrdersForUser } from "../services/payment.service.js";
import { hashPassword, verifyPassword } from "../utils/password.js";

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function sanitizeUser(user: {
  id: string;
  email: string;
  name: string | null;
  plan: string;
  licenseKey: string | null;
  creditsUsed: number;
  purchasedAt: Date | null;
  createdAt: Date;
}) {
  return {
    id: user.id,
    email: user.email,
    name: user.name,
    plan: user.plan,
    licenseKey: user.licenseKey,
    creditsUsed: user.creditsUsed,
    quota: getQuotaSummary(user.plan, user.creditsUsed),
    purchasedAt: user.purchasedAt,
    createdAt: user.createdAt,
  };
}

function signToken(user: { id: string; email: string }): string {
  return jwt.sign({ sub: user.id, email: user.email }, config.JWT_SECRET, {
    expiresIn: "7d",
  });
}

async function registerController(req: Request, res: Response) {
  try {
    const name = typeof req.body?.name === "string" ? req.body.name.trim() : "";
    const email = typeof req.body?.email === "string" ? req.body.email.trim().toLowerCase() : "";
    const password = typeof req.body?.password === "string" ? req.body.password : "";

    if (!EMAIL_REGEX.test(email)) {
      return res.status(400).json({ success: false, error: "Enter a valid email address." });
    }
    if (password.length < 8) {
      return res.status(400).json({ success: false, error: "Password must be at least 8 characters." });
    }

    const existing = await prisma.user.findUnique({ where: { email } });
    if (existing) {
      return res.status(409).json({ success: false, error: "An account with this email already exists." });
    }

    const created = await prisma.user.create({
      data: {
        email,
        name: name || email.split("@")[0],
        password: hashPassword(password),
      },
    });

    await syncPaidOrdersForUser(created.id, created.email);
    const user = (await prisma.user.findUnique({ where: { id: created.id } })) ?? created;

    const token = signToken(user);
    return res.status(201).json({
      success: true,
      token,
      user: sanitizeUser(user),
    });
  } catch (error: any) {
    console.error("❌ Register error:", error?.message || error);
    return res.status(500).json({ success: false, error: "Could not create account." });
  }
}

async function loginController(req: Request, res: Response) {
  try {
    const email = typeof req.body?.email === "string" ? req.body.email.trim().toLowerCase() : "";
    const password = typeof req.body?.password === "string" ? req.body.password : "";

    if (!EMAIL_REGEX.test(email) || !password) {
      return res.status(400).json({ success: false, error: "Email and password are required." });
    }

    const found = await prisma.user.findUnique({ where: { email } });
    if (!found || !verifyPassword(password, found.password)) {
      return res.status(401).json({ success: false, error: "Invalid email or password." });
    }

    await syncPaidOrdersForUser(found.id, found.email);
    const user = (await prisma.user.findUnique({ where: { id: found.id } })) ?? found;

    const token = signToken(user);
    return res.status(200).json({
      success: true,
      token,
      user: sanitizeUser(user),
    });
  } catch (error: any) {
    console.error("❌ Login error:", error?.message || error);
    return res.status(500).json({ success: false, error: "Could not sign in." });
  }
}

async function meController(req: Request, res: Response) {
  if (!req.user) {
    return res.status(401).json({ success: false, error: "Authentication required." });
  }

  const user = await prisma.user.findUnique({
    where: { id: req.user.id },
  });
  if (!user) {
    return res.status(404).json({ success: false, error: "User not found." });
  }

  return res.status(200).json({
    success: true,
    user: sanitizeUser(user),
  });
}

export default {
  registerController,
  loginController,
  meController,
};
