import fs from "fs";
import path from "path";

const monorepoTemp = path.join(process.cwd(), "..", "temp");
const localTemp = path.join(process.cwd(), "temp");

export const TEMP_ROOT = path.resolve(
  process.env.SHORTIFY_TEMP_DIR ||
    (fs.existsSync(monorepoTemp) ? monorepoTemp : localTemp),
);

export const AUDIO_DIR = path.join(TEMP_ROOT, "audio");
export const VIDEO_DIR = path.join(TEMP_ROOT, "video");
export const CLIPS_DIR = path.join(TEMP_ROOT, "clips");

for (const dir of [AUDIO_DIR, VIDEO_DIR, CLIPS_DIR]) {
  fs.mkdirSync(dir, { recursive: true });
}
