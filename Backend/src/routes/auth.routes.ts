import { Router } from "express";
import authController from "../controllers/user.controller.js";
import { requireAuth } from "../middleware/auth.middleware.js";

const router = Router();

router.post("/register", authController.registerController);
router.post("/login", authController.loginController);
router.get("/me", requireAuth, authController.meController);

export default router;
