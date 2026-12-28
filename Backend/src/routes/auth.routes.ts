
import { Router } from "express";
import authController from "../controllers/user.controller.js";
import { requireAuth } from "../middleware/auth.middleware.js";
import config from "../config/config.js";

const router = Router();

router.post("/register", authController.registerController);

router.post("/login", authController.loginController);

// Google OAuth Authentication
router.post(
  "/google",
  (req, res, next) => {
    const origin = req.get("Origin");

    if (
      !origin ||
      !config.ALLOWED_ORIGINS.includes(origin) ||
      req.get("X-Requested-With") !== "XMLHttpRequest"
    ) {
      return res.status(403).json({
        success: false,
        error: "Invalid authentication request.",
      });
    }

    next();
  },
  authController.googleAuthController
);

router.get("/me", requireAuth, authController.meController);

export default router;
