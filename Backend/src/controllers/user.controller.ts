
import type { Request, Response } from "express";
import jwt from "jsonwebtoken";
import config from "../config/config.js";
import prisma from "../config/db.js";
import { getQuotaSummary } from "../config/plans.js";
import { syncPaidOrdersForUser } from "../services/payment.service.js";
import { hashPassword, verifyPassword } from "../utils/password.js";
import { OAuth2Client } from "google-auth-library";

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// Google OAuth Client
const googleClient = new OAuth2Client(
  config.GOOGLE_CLIENT_ID,
  config.GOOGLE_CLIENT_SECRET
);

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
  return jwt.sign(
    { sub: user.id, email: user.email },
    config.JWT_SECRET,
    {
      expiresIn: "7d",
    }
  );
}

// ==================== REGISTER ====================

async function registerController(req: Request, res: Response) {
  try {
    const name =
      typeof req.body?.name === "string"
        ? req.body.name.trim()
        : "";

    const email =
      typeof req.body?.email === "string"
        ? req.body.email.trim().toLowerCase()
        : "";

    const password =
      typeof req.body?.password === "string"
        ? req.body.password
        : "";

    if (!EMAIL_REGEX.test(email)) {
      return res.status(400).json({
        success: false,
        error: "Enter a valid email address.",
      });
    }

    if (password.length < 8) {
      return res.status(400).json({
        success: false,
        error: "Password must be at least 8 characters.",
      });
    }

    const existing = await prisma.user.findUnique({
      where: { email },
    });

    if (existing) {
      return res.status(409).json({
        success: false,
        error: "An account with this email already exists.",
      });
    }

    const created = await prisma.user.create({
      data: {
        email,
        name: name || email.split("@")[0],
        password: hashPassword(password),
      },
    });

    await syncPaidOrdersForUser(created.id, created.email);

    const user =
      (await prisma.user.findUnique({
        where: { id: created.id },
      })) ?? created;

    const token = signToken(user);

    return res.status(201).json({
      success: true,
      token,
      user: sanitizeUser(user),
    });
  } catch (error: any) {
    console.error("❌ Register error:", error?.message || error);

    return res.status(500).json({
      success: false,
      error: "Could not create account.",
    });
  }
}

// ==================== LOGIN ====================

async function loginController(req: Request, res: Response) {
  try {
    const email =
      typeof req.body?.email === "string"
        ? req.body.email.trim().toLowerCase()
        : "";

    const password =
      typeof req.body?.password === "string"
        ? req.body.password
        : "";

    if (!EMAIL_REGEX.test(email) || !password) {
      return res.status(400).json({
        success: false,
        error: "Email and password are required.",
      });
    }

    const found = await prisma.user.findUnique({
      where: { email },
    });

    if (
      !found ||
      !found.password ||
      !verifyPassword(password, found.password)
    ) {
      return res.status(401).json({
        success: false,
        error: "Invalid email or password.",
      });
    }

    await syncPaidOrdersForUser(found.id, found.email);

    const user =
      (await prisma.user.findUnique({
        where: { id: found.id },
      })) ?? found;

    const token = signToken(user);

    return res.status(200).json({
      success: true,
      token,
      user: sanitizeUser(user),
    });
  } catch (error: any) {
    console.error("❌ Login error:", error?.message || error);

    return res.status(500).json({
      success: false,
      error: "Could not sign in.",
    });
  }
}

// ==================== GOOGLE AUTH ====================


async function googleAuthController(req: Request, res: Response) {
  let stage = "Configuration check";
  const startedAt = Date.now();

  try {
    // Step 1: Check Google configuration
    if (
      !config.GOOGLE_CLIENT_ID ||
      !config.GOOGLE_CLIENT_SECRET
    ) {
      return res.status(503).json({
        success: false,
        error: "Google authentication is not configured.",
      });
    }

    // Step 2: Receive authorization code
    stage = "Authorization code validation";

    const code =
      typeof req.body?.code === "string"
        ? req.body.code.trim()
        : "";

    if (!code) {
      return res.status(400).json({
        success: false,
        error: "Google authorization code is required.",
      });
    }

    console.log("[Google Auth] Authorization code received");

    // Step 3: Exchange and verify Google token
    stage = "Google token verification";

    const payload = await (async () => {
      try {
        const { tokens } = await googleClient.getToken({
          code,
          redirect_uri: "postmessage",
        });

        console.log("[Google Auth] Token exchange completed");

        if (!tokens.id_token) {
          return null;
        }

        const ticket = await googleClient.verifyIdToken({
          idToken: tokens.id_token,
          audience: config.GOOGLE_CLIENT_ID,
        });

        return ticket.getPayload();
      } catch {
        console.error("[Google Auth] Token verification failed");
        return null;
      }
    })();

    // Step 4: Validate Google user information
    if (
      !payload?.sub ||
      !payload.email ||
      !payload.email_verified
    ) {
      return res.status(401).json({
        success: false,
        error: "Google authentication failed.",
      });
    }

    console.log("[Google Auth] Google identity verified");

    const googleId = payload.sub;
    const email = payload.email.trim().toLowerCase();
    const name =
      payload.name || email.split("@")[0] || "Google User";

    // Step 5: Check existing Google user
    stage = "Google ID database lookup";

    console.log("[Google Auth] Searching by Google ID");

    let user = await prisma.user.findUnique({
      where: { googleId },
    });

    console.log("[Google Auth] Google ID lookup completed");

    // Step 6: Register new Google user
    if (!user) {
      stage = "Email database lookup";

      console.log("[Google Auth] Searching by email");

      const existingUser = await prisma.user.findUnique({
        where: { email },
      });

      console.log("[Google Auth] Email lookup completed");

      if (existingUser) {
        return res.status(409).json({
          success: false,
          error:
            "An account with this email already exists. Please sign in using your original method.",
        });
      }

      stage = "Google user creation";

      console.log("[Google Auth] Creating new user");

      user = await prisma.user.create({
        data: {
          email,
          name,
          googleId,
          password: null,
        },
      });

      console.log("[Google Auth] User created successfully");
    }

    // Step 7: Synchronize existing payments
    stage = "Payment synchronization";

    console.log("[Google Auth] Synchronizing payments");

    await syncPaidOrdersForUser(user.id, user.email);

    console.log("[Google Auth] Payment synchronization completed");

    stage = "User reload";

    console.log("[Google Auth] Reloading user");

    user =
      (await prisma.user.findUnique({
        where: { id: user.id },
      })) ?? user;

    console.log("[Google Auth] User reloaded successfully");

    // Step 8: Generate JWT
    stage = "JWT generation";

    console.log("[Google Auth] Generating JWT");

    const token = signToken(user);

    // Step 9: Return authenticated user
    stage = "Response preparation";

    const sanitizedUser = sanitizeUser(user);

    console.log("[Google Auth] Authentication successful", {
      durationMs: Date.now() - startedAt,
    });

    return res.status(200).json({
      success: true,
      token,
      user: sanitizedUser,
    });

  } catch (error: any) {
    console.error("❌ Google authentication error", {
      stage,
      name: error?.name,
      code: error?.code,
      message: error?.message,
      durationMs: Date.now() - startedAt,
    });

    if (error?.code === "P2002") {
      return res.status(409).json({
        success: false,
        error: "An account already exists. Please try signing in again.",
      });
    }

    return res.status(500).json({
      success: false,
      error: "Could not authenticate with Google.",
    });
  }
}


// ==================== CURRENT USER ====================

async function meController(req: Request, res: Response) {
  if (!req.user) {
    return res.status(401).json({
      success: false,
      error: "Authentication required.",
    });
  }

  const user = await prisma.user.findUnique({
    where: { id: req.user.id },
  });

  if (!user) {
    return res.status(404).json({
      success: false,
      error: "User not found.",
    });
  }

  return res.status(200).json({
    success: true,
    user: sanitizeUser(user),
  });
}

export default {
  registerController,
  loginController,
  googleAuthController,
  meController,
};
