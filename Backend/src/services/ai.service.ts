import axios from "axios";
import fs from "fs";
import path from "path";
import config from "../config/config.js";
import { CLIPS_DIR } from "../config/paths.js";

function isLocalAiUrl(url: string): boolean {
  try {
    const host = new URL(url).hostname;
    return host === "127.0.0.1" || host === "localhost";
  } catch {
    return false;
  }
}

function authHeaders(): Record<string, string> {
  return config.AI_SERVICE_API_KEY
    ? { "X-AI-Service-Key": config.AI_SERVICE_API_KEY }
    : {};
}

function isRetryableNetworkOrStatus(err: any): boolean {
  const code = err?.code || err?.cause?.code;
  if (
    code === "ECONNREFUSED" ||
    code === "ECONNRESET" ||
    code === "ETIMEDOUT" ||
    code === "UND_ERR_CONNECT_TIMEOUT" ||
    code === "EAI_AGAIN"
  ) {
    return true;
  }
  const status = err?.response?.status ?? err?.status;
  return status === 502 || status === 503 || status === 504 || status === 429;
}

/**
 * Wait for the AI Service /health endpoint to become reachable (handles cold starts and concurrent startup).
 */
async function ensureAiServiceAwake(): Promise<void> {
  const maxAttempts = 10;
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      const resp = await fetch(`${config.AI_SERVICE_URL}/health`, {
        headers: authHeaders(),
        signal: AbortSignal.timeout(8000),
      });
      if (resp.ok) {
        return;
      }
    } catch {
      // ignore and backoff
    }
    const waitMs = Math.min(8000, 1500 * attempt);
    console.log(`⏳ Waiting for AI Service readiness (attempt ${attempt}/${maxAttempts})...`);
    await new Promise((resolve) => setTimeout(resolve, waitMs));
  }
}

async function uploadAndGenerateClips(videoPath: string, jobId: string) {
  const fileBuffer = await fs.promises.readFile(videoPath);
  const blob = new Blob([fileBuffer], { type: "video/mp4" });
  const form = new FormData();
  form.append("file", blob, path.basename(videoPath));
  form.append("job_id", jobId);

  const response = await fetch(`${config.AI_SERVICE_URL}/clips/upload`, {
    method: "POST",
    headers: authHeaders(),
    body: form,
    signal: AbortSignal.timeout(600_000),
  });

  if (!response.ok) {
    const text = await response.text().catch(() => "");
    const error: any = new Error(text || `AI Service upload failed (${response.status})`);
    error.status = response.status;
    throw error;
  }

  return (await response.json()) as {
    success: boolean;
    data?: {
      job_id?: string;
      transcript?: string;
      segments?: unknown[];
      language?: string;
      clips?: Array<Record<string, any>>;
    };
  };
}

async function callClipsWithRetries(videoPath: string, jobId: string) {
  const maxAttempts = 3;
  let lastErr: any = null;

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      if (isLocalAiUrl(config.AI_SERVICE_URL)) {
        try {
          const response = await axios.post(
            `${config.AI_SERVICE_URL}/clips`,
            { video_path: videoPath, job_id: jobId },
            { headers: authHeaders(), timeout: 600_000 },
          );
          return response.data;
        } catch (err: any) {
          // 404 means AI service is remote/different container filesystem -> use /clips/upload
          if (err?.response?.status !== 404) {
            throw err;
          }
        }
      }

      return await uploadAndGenerateClips(videoPath, jobId);
    } catch (err: any) {
      lastErr = err;
      if (attempt < maxAttempts && isRetryableNetworkOrStatus(err)) {
        const delayMs = 2500 * attempt;
        console.warn(
          `⚠️ AI Service call failed (attempt ${attempt}/${maxAttempts}), retrying in ${delayMs}ms:`,
          err?.message || err,
        );
        await ensureAiServiceAwake();
        await new Promise((resolve) => setTimeout(resolve, delayMs));
        continue;
      }
      const detail = err?.response?.data?.detail || err?.message || "AI Service error";
      throw new Error(`AI Service failed: ${detail}`);
    }
  }

  const detail = lastErr?.response?.data?.detail || lastErr?.message || "AI Service error";
  throw new Error(`AI Service failed: ${detail}`);
}

async function syncRemoteClipsLocally(
  clips: Array<Record<string, any>>,
  jobId: string,
): Promise<Array<Record<string, any>>> {
  const localJobDir = path.join(CLIPS_DIR, jobId);
  fs.mkdirSync(localJobDir, { recursive: true });

  const synced: Array<Record<string, any>> = [];
  for (const clip of clips) {
    const filename = clip.clip_filename || path.basename(String(clip.clip_path || ""));
    const localClipPath = path.join(localJobDir, filename);

    if (!fs.existsSync(localClipPath) && clip.download_path) {
      const resp = await fetch(`${config.AI_SERVICE_URL}${clip.download_path}`, {
        headers: authHeaders(),
        signal: AbortSignal.timeout(120_000),
      });
      if (!resp.ok) {
        throw new Error(`Failed to fetch generated clip ${filename} from AI Service (${resp.status})`);
      }
      const buffer = Buffer.from(await resp.arrayBuffer());
      await fs.promises.writeFile(localClipPath, buffer);
    }

    synced.push({
      ...clip,
      clip_filename: filename,
      clip_path: localClipPath,
    });
  }

  return synced;
}

async function generateClips(videoPath: string, jobId: string) {
  console.log(`🤖 Calling AI Service at: ${config.AI_SERVICE_URL} (job: ${jobId})`);
  await ensureAiServiceAwake();

  const result = await callClipsWithRetries(videoPath, jobId);

  if (!result?.success || !result?.data?.clips) {
    throw new Error(result?.error || "AI Service returned no clips.");
  }

  result.data.clips = await syncRemoteClipsLocally(result.data.clips, jobId);
  return result;
}

export default generateClips;
