import type { Request, Response } from "express";
import prisma from "../config/db.js";

function toApiDataShape(video: any) {
  return {
    success: true,
    data: {
      id: video.id,
      videoId: video.youtubeId || video.id,
      sourceUrl: video.sourceUrl,
      videoDetails: {
        id: video.youtubeId || video.id,
        title: video.title || "Untitled Video",
        description: "",
        channelTitle: video.channelTitle || "YouTube Creator",
        publishedAt: video.createdAt.toISOString(),
        thumbnail: video.thumbnail || "",
        duration: video.durationIso || "PT0S",
      },
      videoUrl: video.videoUrl || "",
      clips: (video.clips || []).map((c: any) => ({
        clip_path: c.outputUrl || "",
        clip_url: c.outputUrl || "",
        clip_filename: c.filename || `clip_${c.clipIndex}.mp4`,
        start: c.startTime,
        end: c.endTime,
        score: c.score ?? 0,
        reasoning: c.reasoning || "",
        index: c.clipIndex,
      })),
      transcript: video.transcript || "",
      segments: Array.isArray(video.segments) ? video.segments : [],
      language: video.language || "unknown",
    },
  };
}

async function listVideos(req: Request, res: Response) {
  if (!req.user) {
    return res.status(401).json({ success: false, error: "Authentication required." });
  }

  const videos = await prisma.video.findMany({
    where: { userId: req.user.id },
    include: {
      clips: {
        orderBy: { clipIndex: "asc" },
      },
    },
    orderBy: { createdAt: "desc" },
    take: 50,
  });

  return res.status(200).json({
    success: true,
    videos: videos.map((v) => ({
      id: v.id,
      youtubeId: v.youtubeId,
      title: v.title || "Untitled Video",
      channelTitle: v.channelTitle || "YouTube Creator",
      thumbnail: v.thumbnail || "",
      durationIso: v.durationIso || "PT0S",
      sourceUrl: v.sourceUrl,
      language: v.language || "unknown",
      status: v.status,
      clipsCount: v.clips.length,
      topScore: v.clips.reduce((max, c) => Math.max(max, c.score ?? 0), 0),
      createdAt: v.createdAt,
    })),
  });
}

async function getVideo(req: Request, res: Response) {
  if (!req.user) {
    return res.status(401).json({ success: false, error: "Authentication required." });
  }

  const id = String(req.params.id || "");
  const video = await prisma.video.findFirst({
    where: { id, userId: req.user.id },
    include: {
      clips: {
        orderBy: { clipIndex: "asc" },
      },
    },
  });

  if (!video) {
    return res.status(404).json({ success: false, error: "Project not found." });
  }

  return res.status(200).json(toApiDataShape(video));
}

async function deleteVideo(req: Request, res: Response) {
  if (!req.user) {
    return res.status(401).json({ success: false, error: "Authentication required." });
  }

  const id = String(req.params.id || "");
  const existing = await prisma.video.findFirst({
    where: { id, userId: req.user.id },
    select: { id: true },
  });

  if (!existing) {
    return res.status(404).json({ success: false, error: "Project not found." });
  }

  await prisma.video.delete({ where: { id: existing.id } });
  return res.status(200).json({ success: true });
}

export default {
  listVideos,
  getVideo,
  deleteVideo,
};
