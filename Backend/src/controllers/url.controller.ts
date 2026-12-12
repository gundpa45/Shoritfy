import type { Request, Response } from "express";
import { getQuotaSummary } from "../config/plans.js";
import youtubePipeline from "../pipeline/youtube.pipeline.js";
import { getPipelineJob, listUserPipelineJobs, startPipelineJob } from "../services/job.store.js";

function isClientValidationError(message: string): boolean {
  return (
    message.includes("Invalid URL") ||
    message.includes("Not a YouTube URL") ||
    message.includes("Could not extract") ||
    message.includes("not a valid 11-character") ||
    message.includes("Video not found")
  );
}

function getUserQuotaError(req: Request): { error: string; quota: ReturnType<typeof getQuotaSummary> } | null {
  if (!req.user) return null;
  const quota = getQuotaSummary(req.user.plan, req.user.creditsUsed);
  if (quota.exhausted) {
    return {
      error: `You have reached the ${quota.limit}-video limit on ${quota.planLabel}. Upgrade to unlock more videos.`,
      quota,
    };
  }
  return null;
}

async function urlHandler(req: Request, res: Response) {
  if (!req.user) {
    return res.status(401).json({
      success: false,
      code: "AUTH_REQUIRED",
      error: "Please sign in or create a free account to generate video clips.",
    });
  }

  const blocked = getUserQuotaError(req);
  if (blocked) {
    return res.status(402).json({
      success: false,
      code: "QUOTA_EXCEEDED",
      error: blocked.error,
      quota: blocked.quota,
    });
  }

  const { url } = req.body;
  try {
    const result = await youtubePipeline(url, undefined, undefined, req.user.id);
    return res.status(200).json(result);
  } catch (error: any) {
    console.error("❌ Pipeline error:", error.message || error);
    const message = error.message || "Internal Server Error";
    return res.status(isClientValidationError(message) ? 400 : 500).json({
      success: false,
      error: message,
    });
  }
}

async function createJobHandler(req: Request, res: Response) {
  if (!req.user) {
    return res.status(401).json({
      success: false,
      code: "AUTH_REQUIRED",
      error: "Please sign in or create a free account to generate video clips.",
    });
  }

  const blocked = getUserQuotaError(req);
  if (blocked) {
    return res.status(402).json({
      success: false,
      code: "QUOTA_EXCEEDED",
      error: blocked.error,
      quota: blocked.quota,
    });
  }

  const { url, force } = req.body;
  const job = startPipelineJob(url, req.user.id, { force: Boolean(force) });
  return res.status(202).json({
    success: true,
    jobId: job.jobId,
    url: job.url,
    videoId: job.videoId,
    status: job.status,
    stage: job.stage,
    progress: job.progress,
    message: job.message,
  });
}

async function listJobsHandler(req: Request, res: Response) {
  if (!req.user) {
    return res.status(401).json({ success: false, error: "Authentication required." });
  }
  const jobs = listUserPipelineJobs(req.user.id);
  return res.status(200).json({
    success: true,
    jobs,
  });
}

async function getJobHandler(req: Request, res: Response) {
  if (!req.user) {
    return res.status(401).json({ success: false, error: "Authentication required." });
  }

  const jobId = String(req.params.jobId || "");
  const job = getPipelineJob(jobId);
  if (!job || (job.userId && job.userId !== req.user.id)) {
    return res.status(404).json({
      success: false,
      error: "Processing job not found or expired.",
    });
  }
  return res.status(200).json({
    success: true,
    ...job,
  });
}

export default {
  urlHandler,
  createJobHandler,
  listJobsHandler,
  getJobHandler,
};
