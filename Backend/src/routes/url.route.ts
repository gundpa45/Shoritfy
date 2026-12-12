import { Router } from "express";
import { requireAuth } from "../middleware/auth.middleware.js";
import { urlValidator } from "../validators/url.validator.js";
import urlController from "../controllers/url.controller.js";

const router = Router();

router.post("/url", requireAuth, urlValidator, urlController.urlHandler);
router.post("/jobs", requireAuth, urlValidator, urlController.createJobHandler);
router.get("/jobs", requireAuth, urlController.listJobsHandler);
router.get("/jobs/:jobId", requireAuth, urlController.getJobHandler);

export default router;
