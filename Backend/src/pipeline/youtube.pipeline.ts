import path from "path";
import prisma from "../config/db.js";
import generateClips from "../services/ai.service.js";
import getVideoDetails from "../services/youtube.service.js";
import downloadVideo from "../services/youtube/downloadVideo.service.js";
import { getVideoId, buildCanonicalUrl } from "../utils/youtube.utils.js";

export type PipelineProgressFn = (stage: string, progress: number, message: string) => void;

async function persistVideoToDb(params: {
  userId?: string | undefined;
  videoId: string;
  canonicalUrl: string;
  videoDetails: any;
  videoUrl: string;
  clips: any[];
  transcript: string;
  segments: any[];
  language: string;
}) {
  try {
    const saved = await prisma.video.create({
      data: {
        userId: params.userId ?? null,
        youtubeId: params.videoId,
        title: params.videoDetails?.title ?? null,
        channelTitle: params.videoDetails?.channelTitle ?? null,
        thumbnail: params.videoDetails?.thumbnail ?? null,
        durationIso: params.videoDetails?.duration ?? null,
        sourceUrl: params.canonicalUrl,
        videoUrl: params.videoUrl,
        transcript: params.transcript || null,
        segments: params.segments ?? [],
        language: params.language || "unknown",
        status: "DONE",
        clips: {
          create: params.clips.map((c: any) => ({
            clipIndex: Number(c.index || 1),
            filename: c.clip_filename || null,
            startTime: Number(c.start || 0),
            endTime: Number(c.end || 0),
            outputUrl: c.clip_url || null,
            score: typeof c.score === "number" ? c.score : null,
            reasoning: c.reasoning ? String(c.reasoning) : null,
          })),
        },
        jobs: {
          create: {
            stage: "RENDER",
            status: "DONE",
            startedAt: new Date(),
            finishedAt: new Date(),
          },
        },
      },
      select: { id: true },
    });

    if (params.userId) {
      await prisma.user.update({
        where: { id: params.userId },
        data: { creditsUsed: { increment: 1 } },
      });
    }

    return saved.id;
  } catch (err: any) {
    console.warn("⚠️ Could not persist video to PostgreSQL:", err?.message || err);
    return undefined;
  }
}

async function youtubePipeline(
  url: string,
  jobId?: string,
  onProgress?: PipelineProgressFn,
  userId?: string,
) {
  const videoId: string = getVideoId(url);
  const canonicalUrl: string = buildCanonicalUrl(videoId);
  const safeJobId = (jobId || `${videoId}-${Date.now().toString(36)}`).replace(/[^A-Za-z0-9_-]/g, "");

  console.log(`✅ Parsed videoId: ${videoId} (job: ${safeJobId})`);

  onProgress?.("METADATA", 15, "Fetching YouTube video details…");
  const videoDetails = await getVideoDetails(videoId);

  onProgress?.("DOWNLOADING", 35, "Downloading high-definition source video…");
  const videoFile = await downloadVideo(canonicalUrl, videoId);

  onProgress?.("AI_PROCESSING", 60, "Transcribing with Whisper, scoring hooks & rendering clips…");
  const clipResult = await generateClips(videoFile, safeJobId);

  const processedClips = (clipResult?.data?.clips || []).map((clip: any, index: number) => {
    const clipFilename = clip.clip_filename || path.basename(clip.clip_path);
    return {
      ...clip,
      clip_url: `/media/clips/${safeJobId}/${clipFilename}`,
      clip_filename: clipFilename,
      index: index + 1,
    };
  });

  const videoFilename = path.basename(videoFile);
  const videoUrl = `/media/video/${videoFilename}`;
  const transcript = clipResult?.data?.transcript || "";
  const segments = clipResult?.data?.segments || [];
  const language = clipResult?.data?.language || "unknown";

  const savedVideoId = await persistVideoToDb({
    userId,
    videoId,
    canonicalUrl,
    videoDetails,
    videoUrl,
    clips: processedClips,
    transcript,
    segments,
    language,
  });

  onProgress?.("DONE", 100, "All viral clips ready!");
  console.log("✅ Pipeline complete. Clips:", processedClips.length);

  return {
    success: true,
    data: {
      id: savedVideoId,
      jobId: safeJobId,
      videoId,
      sourceUrl: canonicalUrl,
      videoDetails,
      videoUrl,
      clips: processedClips,
      transcript,
      segments,
      language,
    },
  };
}

export default youtubePipeline;
