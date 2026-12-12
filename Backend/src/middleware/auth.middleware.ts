import type { NextFunction, Request, Response } from "express";
import jwt from "jsonwebtoken";
import config from "../config/config.js";
import prisma from "../config/db.js";

export interface AuthUser {
  id: string;
  email: string;
  name: string | null;
  plan: string;
  creditsUsed: number;
}

declare global {
  namespace Express {
    interface Request {
      user?: AuthUser | undefined;
    }
  }
}

async function resolveUserFromToken(token: string): Promise<AuthUser | undefined> {
  const payload = jwt.verify(token, config.JWT_SECRET);
  if (!payload || typeof payload === "string" || !payload.sub) {
    return undefined;
  }

  const user = await prisma.user.findUnique({
    where: { id: String(payload.sub) },
    select: {
      id: true,
      email: true,
      name: true,
      plan: true,
      creditsUsed: true,
    },
  });

  return user ?? undefined;
}

export async function optionalAuth(req: Request, _res: Response, next: NextFunction) {
  const authHeader = req.headers.authorization || "";
  if (authHeader.startsWith("Bearer ")) {
    const token = authHeader.slice(7).trim();
    if (token) {
      try {
        req.user = await resolveUserFromToken(token);
      } catch {
        req.user = undefined;
      }
    }
  }
  next();
}

export async function requireAuth(req: Request, res: Response, next: NextFunction) {
  const authHeader = req.headers.authorization || "";
  if (!authHeader.startsWith("Bearer ")) {
    return res.status(401).json({ success: false, code: "AUTH_REQUIRED", error: "Authentication required." });
  }

  const token = authHeader.slice(7).trim();
  if (!token) {
    return res.status(401).json({ success: false, code: "AUTH_REQUIRED", error: "Authentication token missing." });
  }

  try {
    const user = await resolveUserFromToken(token);
    if (!user) {
      return res.status(401).json({ success: false, code: "AUTH_REQUIRED", error: "User account not found." });
    }
    req.user = user;
    next();
  } catch {
    return res.status(401).json({ success: false, code: "AUTH_REQUIRED", error: "Invalid or expired session token." });
  }
}
