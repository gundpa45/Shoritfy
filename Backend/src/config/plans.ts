export type PlanTierKey = "FREE" | "CREATOR" | "AGENCY";

export interface PlanDefinition {
  key: PlanTierKey;
  label: string;
  priceDisplay: string;
  amountCents: number;
  amountInrPaise: number;
  videoLimit: number;
  seats: number;
  maxClipsPerVideo: number;
  features: string[];
}

export const PLAN_RANK: Record<PlanTierKey, number> = {
  FREE: 0,
  CREATOR: 1,
  AGENCY: 2,
};

export const PLAN_CATALOG: Record<PlanTierKey, PlanDefinition> = {
  FREE: {
    key: "FREE",
    label: "Starter Demo",
    priceDisplay: "$0",
    amountCents: 0,
    amountInrPaise: 0,
    videoLimit: 3,
    seats: 1,
    maxClipsPerVideo: 5,
    features: [
      "Up to 3 test videos included",
      "Whisper Speech Transcription",
      "Gemini AI Hook Scoring",
      "Direct MP4 Clip Downloads",
    ],
  },
  CREATOR: {
    key: "CREATOR",
    label: "Creator Lifetime",
    priceDisplay: "$49 one-time",
    amountCents: 4900,
    amountInrPaise: 399900,
    videoLimit: 100,
    seats: 1,
    maxClipsPerVideo: 5,
    features: [
      "Lifetime Creator License (No Subscriptions)",
      "Up to 1080p Full-HD MP4 Rendering",
      "Top 5 Ranked Viral Moments per Video",
      "Full Time-Synced Transcript Export",
      "All Future v1.x Updates Included",
    ],
  },
  AGENCY: {
    key: "AGENCY",
    label: "Studio Agency",
    priceDisplay: "$149 one-time",
    amountCents: 14900,
    amountInrPaise: 1199900,
    videoLimit: 500,
    seats: 5,
    maxClipsPerVideo: 10,
    features: [
      "Everything in Creator Lifetime",
      "5 Team Member Seats Included",
      "Commercial Client Delivery Rights",
      "Priority Cloud Processing Queue",
      "Priority Email & Setup Support",
    ],
  },
};

export function normalizePlanKey(raw: unknown): PlanTierKey | null {
  const value = String(raw || "").trim().toUpperCase();
  if (value === "FREE" || value.includes("STARTER") || value.includes("DEMO")) return "FREE";
  if (value === "CREATOR" || value.includes("CREATOR")) return "CREATOR";
  if (value === "AGENCY" || value.includes("AGENCY")) return "AGENCY";
  return null;
}

export function getQuotaSummary(plan: string, creditsUsed: number) {
  const key: PlanTierKey =
    plan === "AGENCY" ? "AGENCY" : plan === "CREATOR" ? "CREATOR" : "FREE";
  const def = PLAN_CATALOG[key];
  const used = Math.max(0, creditsUsed || 0);
  const remaining = Math.max(0, def.videoLimit - used);
  return {
    plan: key,
    planLabel: def.label,
    limit: def.videoLimit,
    used,
    remaining,
    exhausted: remaining <= 0,
  };
}
