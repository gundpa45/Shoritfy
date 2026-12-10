import os
import re
import subprocess
from utils.logger import section, info, success


# Project root (Shortify/)
PROJECT_ROOT = os.path.abspath(
    os.path.join(os.path.dirname(__file__), "..", "..")
)

# Configurable clips directory (isolated per job_id when provided)
OUTPUT_DIR = os.path.abspath(
    os.getenv("SHORTIFY_CLIPS_DIR", os.path.join(PROJECT_ROOT, "temp", "clips"))
)

os.makedirs(OUTPUT_DIR, exist_ok=True)


def sanitize_segment(value: str) -> str:
    cleaned = re.sub(r"[^A-Za-z0-9_-]", "", value or "")
    return cleaned or "default"


def get_job_clips_dir(job_id: str | None = None) -> str:
    if job_id:
        target = os.path.join(OUTPUT_DIR, sanitize_segment(job_id))
    else:
        target = OUTPUT_DIR
    os.makedirs(target, exist_ok=True)
    return target


def get_video_duration(video_path: str) -> float:
    """Probe media duration in seconds via ffprobe; returns 0.0 on failure."""
    try:
        res = subprocess.run(
            [
                "ffprobe",
                "-v",
                "error",
                "-show_entries",
                "format=duration",
                "-of",
                "default=noprint_wrappers=1:nokey=1",
                video_path,
            ],
            capture_output=True,
            text=True,
            check=True,
            timeout=15,
        )
        return max(0.0, float((res.stdout or "0").strip()))
    except Exception:
        return 0.0


def cut_clip(
    video_path: str,
    start: float,
    end: float,
    clip_name: str,
    job_id: str | None = None,
) -> str:
    """
    Cuts a clip from the original video into a job-isolated directory.
    """
    if end <= start:
        raise ValueError(f"Invalid clip range: start={start}, end={end}")

    target_dir = get_job_clips_dir(job_id)
    safe_name = sanitize_segment(clip_name)
    output_file = os.path.join(target_dir, f"{safe_name}.mp4")

    command = [
        "ffmpeg",
        "-y",
        "-ss",
        f"{max(0.0, float(start)):.3f}",
        "-i",
        video_path,
        "-to",
        f"{max(0.5, float(end) - float(start)):.3f}",
        "-map",
        "0:v:0",
        "-map",
        "0:a:0?",
        "-c:v",
        "libx264",
        "-preset",
        "fast",
        "-crf",
        "23",
        "-c:a",
        "aac",
        "-b:a",
        "192k",
        "-movflags",
        "+faststart",
        output_file,
    ]

    section("🎬 FFmpeg")
    info("Running FFmpeg")
    info(" ".join(command))

    subprocess.run(command, check=True)

    success(f"Clip generated: {output_file}")
    return output_file
