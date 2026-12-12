import youtubedl from "yt-dlp-exec";
import ffmpegStatic from "ffmpeg-static";
import path from "path";
import fs from "fs";
import { VIDEO_DIR } from "../../config/paths.js";

const resolvedFfmpegPath =
  typeof ffmpegStatic === "string" && fs.existsSync(ffmpegStatic) ? ffmpegStatic : undefined;

const inFlightDownloads = new Map<string, Promise<string>>();

/**
 * Clean up any leftover .part or zero-byte files from previous failed downloads.
 */
function cleanPartFiles(dir: string, videoId: string) {
  if (!fs.existsSync(dir)) return;
  const files = fs.readdirSync(dir).filter(
    (f) => f.startsWith(videoId) && (f.endsWith(".part") || f.endsWith(".ytdl")),
  );
  for (const file of files) {
    try {
      fs.unlinkSync(path.join(dir, file));
      console.log(`🧹 Cleaned up partial file: ${file}`);
    } catch {
      // ignore cleanup errors
    }
  }
}

function findDownloadedVideo(outputDir: string, videoId: string): string | null {
  if (!fs.existsSync(outputDir)) return null;
  const match = fs.readdirSync(outputDir).find((file) => {
    if (!file.startsWith(videoId) || file.endsWith(".part") || file.endsWith(".ytdl")) {
      return false;
    }
    const full = path.join(outputDir, file);
    try {
      return fs.statSync(full).size > 1024;
    } catch {
      return false;
    }
  });
  return match ? path.join(outputDir, match) : null;
}

async function runSingleDownloadAttempt(url: string, videoId: string, strategyIndex: number): Promise<string> {
  const outputDir = VIDEO_DIR;
  const outputTemplate = path.join(outputDir, `${videoId}.%(ext)s`);

  const baseOptions: Record<string, any> = {
    mergeOutputFormat: "mp4",
    output: outputTemplate,
    noPlaylist: true,
    forceOverwrites: true,
    noCheckCertificates: true,
    retries: 5,
    fragmentRetries: 5,
    extractorRetries: 3,
    socketTimeout: 20,
    ...(resolvedFfmpegPath ? { ffmpegLocation: resolvedFfmpegPath } : {}),
    addHeader: [
      "User-Agent:Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
      "Accept-Language:en-US,en;q=0.9",
    ],
  };

  if (strategyIndex === 0) {
    // Strategy 1: Standard high-compatibility MP4/M4A up to 1080p
    baseOptions.format =
      "bestvideo[ext=mp4][height<=1080]+bestaudio[ext=m4a]/bestvideo[height<=1080]+bestaudio/best[height<=1080]/best";
  } else if (strategyIndex === 1) {
    // Strategy 2: Force IPv4 + broader format selection (fixes dual-stack ISP hangs/403s)
    baseOptions.forceIpv4 = true;
    baseOptions.format = "bestvideo[height<=1080]+bestaudio/best[height<=1080]/best";
  } else {
    // Strategy 3: Mobile/Android player client + IPv4 fallback for restricted signatures
    baseOptions.forceIpv4 = true;
    baseOptions.extractorArgs = ["youtube:player_client=android,web"];
    baseOptions.format = "best[ext=mp4][height<=720]/best[height<=720]/best";
  }

  await (youtubedl as any)(url, baseOptions);

  const downloadedPath = findDownloadedVideo(outputDir, videoId);
  if (!downloadedPath) {
    throw new Error("Downloaded video file is missing or empty.");
  }
  return downloadedPath;
}

async function performDownload(url: string, videoId: string): Promise<string> {
  const outputDir = VIDEO_DIR;
  if (!fs.existsSync(outputDir)) {
    fs.mkdirSync(outputDir, { recursive: true });
  }

  const cached = findDownloadedVideo(outputDir, videoId);
  if (cached) {
    console.log(`♻️  Video cache hit: ${cached}`);
    return cached;
  }

  let lastError: any = null;
  const maxStrategies = 3;

  for (let strategy = 0; strategy < maxStrategies; strategy++) {
    cleanPartFiles(outputDir, videoId);
    console.log(
      `⬇️ Downloading video ${videoId} (strategy ${strategy + 1}/${maxStrategies})...`,
    );

    try {
      const videoPath = await runSingleDownloadAttempt(url, videoId, strategy);
      console.log("✅ Download completed:", videoPath);
      return videoPath;
    } catch (err: any) {
      lastError = err;
      const reason = err?.stderr || err?.message || "Unknown error";
      console.warn(`⚠️ Download strategy ${strategy + 1} failed: ${reason}`);
      cleanPartFiles(outputDir, videoId);
      if (strategy < maxStrategies - 1) {
        await new Promise((r) => setTimeout(r, 1500 * (strategy + 1)));
      }
    }
  }

  const stderr = lastError?.stderr || lastError?.message || "Unknown error";
  throw new Error(`Video download failed: ${stderr}`);
}

async function downloadVideo(url: string, videoId: string): Promise<string> {
  const existing = inFlightDownloads.get(videoId);
  if (existing) {
    console.log(`⏳ Joining in-flight download for ${videoId}`);
    return existing;
  }

  const promise = performDownload(url, videoId).finally(() => {
    inFlightDownloads.delete(videoId);
  });
  inFlightDownloads.set(videoId, promise);
  return promise;
}

export default downloadVideo;
