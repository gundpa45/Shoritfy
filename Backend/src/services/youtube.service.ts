import axios from "axios";
import youtubedl from "yt-dlp-exec";
import config from "../config/config.js";
import { buildCanonicalUrl } from "../utils/youtube.utils.js";

function formatSecondsIso(seconds?: number): string {
  if (!seconds || !Number.isFinite(seconds)) return "PT0S";
  const hrs = Math.floor(seconds / 3600);
  const mins = Math.floor((seconds % 3600) / 60);
  const secs = Math.floor(seconds % 60);
  return `PT${hrs ? `${hrs}H` : ""}${mins ? `${mins}M` : ""}${secs}S`;
}

async function fetchMetadataViaYtdlp(videoId: string): Promise<Record<string, any>> {
  const canonicalUrl = buildCanonicalUrl(videoId);
  const attempts: Array<Record<string, any>> = [
    { dumpSingleJson: true, noWarnings: true, noPlaylist: true, skipDownload: true, socketTimeout: 15 },
    { dumpSingleJson: true, noWarnings: true, noPlaylist: true, skipDownload: true, forceIpv4: true, socketTimeout: 15 },
  ];

  let lastErr: any = null;
  for (const opts of attempts) {
    try {
      const info = (await (youtubedl as any)(canonicalUrl, opts)) as Record<string, any>;
      if (info && info.title) return info;
    } catch (err) {
      lastErr = err;
    }
  }

  throw lastErr || new Error("Video not found or is private/unavailable on YouTube.");
}

async function getVideoDetails(videoId: string | undefined): Promise<any> {
  if (!videoId) {
    throw new Error("Could not extract a valid YouTube video ID.");
  }

  if (config.YOUTUBE_API_KEY) {
    try {
      const response = await axios.get("https://www.googleapis.com/youtube/v3/videos", {
        params: {
          part: "snippet,contentDetails",
          id: videoId,
          key: config.YOUTUBE_API_KEY,
        },
        timeout: 15000,
      });

      const video = response.data?.items?.[0];
      if (!video) {
        throw new Error("Video not found or is private/unavailable on YouTube.");
      }

      return {
        id: video.id,
        title: video.snippet?.title || "Untitled YouTube Video",
        description: video.snippet?.description || "",
        channelTitle: video.snippet?.channelTitle || "YouTube Creator",
        publishedAt: video.snippet?.publishedAt || new Date().toISOString(),
        thumbnail:
          video.snippet?.thumbnails?.high?.url ||
          video.snippet?.thumbnails?.medium?.url ||
          video.snippet?.thumbnails?.default?.url ||
          `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`,
        duration: video.contentDetails?.duration || "PT0S",
      };
    } catch (err: any) {
      if (err?.message?.includes("Video not found")) {
        throw err;
      }
      console.warn("⚠️ YouTube Data API fallback to yt-dlp metadata:", err?.message || err);
    }
  }

  const info = await fetchMetadataViaYtdlp(videoId);

  if (!info || !info.title) {
    throw new Error("Video not found or is private/unavailable on YouTube.");
  }

  return {
    id: videoId,
    title: String(info.title),
    description: String(info.description || ""),
    channelTitle: String(info.uploader || info.channel || "YouTube Creator"),
    publishedAt: info.upload_date
      ? `${String(info.upload_date).slice(0, 4)}-${String(info.upload_date).slice(4, 6)}-${String(info.upload_date).slice(6, 8)}`
      : new Date().toISOString(),
    thumbnail: String(info.thumbnail || `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`),
    duration: formatSecondsIso(Number(info.duration)),
  };
}

export default getVideoDetails;
