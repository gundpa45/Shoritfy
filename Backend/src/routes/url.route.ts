import { Router } from "express";
import { optionalAuth, requireAuth } from "../middleware/auth.middleware.js";
import { urlValidator } from "../validators/url.validator.js";
import urlController from "../controllers/url.controller.js";

const router = Router();

router.post("/url", optionalAuth, urlValidator, urlController.urlHandler);
router.post("/jobs", optionalAuth, urlValidator, urlController.createJobHandler);
router.get("/jobs", requireAuth, urlController.listJobsHandler);
router.get("/jobs/:jobId", urlController.getJobHandler);

export default router;
