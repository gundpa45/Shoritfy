import { Router } from "express";
import videoController from "../controllers/video.controller.js";
import { requireAuth } from "../middleware/auth.middleware.js";

const router = Router();

router.get("/videos", requireAuth, videoController.listVideos);
router.get("/videos/:id", requireAuth, videoController.getVideo);
router.delete("/videos/:id", requireAuth, videoController.deleteVideo);

export default router;
