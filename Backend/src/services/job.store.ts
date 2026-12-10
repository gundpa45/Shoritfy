import crypto from "crypto";
import youtubePipeline from "../pipeline/youtube.pipeline.js";
import { buildCanonicalUrl, getVideoId } from "../utils/youtube.utils.js";

export type AsyncJobStatus = "QUEUED" | "PROCESSING" | "DONE" | "FAILED";

export interface AsyncJobRecord {
  jobId: string;
  userId?: string | undefined;
  videoId?: string | undefined;
  url: string;
  status: AsyncJobStatus;
  stage: string;
  progress: number;
  message: string;
  data?: unknown;
  error?: string;
  createdAt: number;
  updatedAt: number;
}

const JOB_TTL_MS = 2 * 60 * 60 * 1000;
const jobs = new Map<string, AsyncJobRecord>();

function pruneExpiredJobs() {
  const now = Date.now();
  for (const [id, job] of jobs.entries()) {
    if (now - job.updatedAt > JOB_TTL_MS) {
      jobs.delete(id);
    }
  }
}

function tryCanonicalize(rawUrl: string): { videoId?: string; canonicalUrl: string } {
  try {
    const videoId = getVideoId(rawUrl);
    return { videoId, canonicalUrl: buildCanonicalUrl(videoId) };
  } catch {
    return { canonicalUrl: rawUrl.trim() };
  }
}

export function startPipelineJob(
  url: string,
  userId?: string,
  options?: { force?: boolean },
): AsyncJobRecord {
  pruneExpiredJobs();
  const { videoId, canonicalUrl } = tryCanonicalize(url);

  // Reuse an already in-flight job for the same user + video so rapid retries/navigation attach seamlessly
  if (!options?.force) {
    for (const existing of jobs.values()) {
      const sameUser = (existing.userId ?? null) === (userId ?? null);
      const sameTarget = videoId ? existing.videoId === videoId : existing.url === canonicalUrl;
      if (sameUser && sameTarget && (existing.status === "QUEUED" || existing.status === "PROCESSING")) {
        return existing;
      }
    }
  }

  const jobId = `job_${crypto.randomBytes(6).toString("hex")}`;
  const now = Date.now();

  const record: AsyncJobRecord = {
    jobId,
    userId,
    videoId,
    url: canonicalUrl,
    status: "QUEUED",
    stage: "QUEUED",
    progress: 5,
    message: "Video queued for processing…",
    createdAt: now,
    updatedAt: now,
  };

  jobs.set(jobId, record);

  void youtubePipeline(
    url,
    jobId,
    (stage, progress, message) => {
      const current = jobs.get(jobId);
      if (!current) return;
      current.status = stage === "DONE" ? "DONE" : "PROCESSING";
      current.stage = stage;
      current.progress = progress;
      current.message = message;
      current.updatedAt = Date.now();
    },
    userId,
  )
    .then((result) => {
      const current = jobs.get(jobId);
      if (!current) return;
      current.status = "DONE";
      current.stage = "DONE";
      current.progress = 100;
      current.message = "Clips ready!";
      current.data = result;
      current.updatedAt = Date.now();
    })
    .catch((err: any) => {
      const current = jobs.get(jobId);
      if (!current) return;
      current.status = "FAILED";
      current.stage = "FAILED";
      current.error = err?.message || "Pipeline processing failed.";
      current.message = current.error || "Pipeline processing failed.";
      current.updatedAt = Date.now();
      console.error(`❌ Job ${jobId} failed:`, current.error);
    });

  return record;
}

export function getPipelineJob(jobId: string): AsyncJobRecord | undefined {
  pruneExpiredJobs();
  return jobs.get(jobId);
}

export function listUserPipelineJobs(userId: string): AsyncJobRecord[] {
  pruneExpiredJobs();
  return Array.from(jobs.values())
    .filter((job) => job.userId === userId)
    .sort((a, b) => b.updatedAt - a.updatedAt)
    .slice(0, 15);
}
