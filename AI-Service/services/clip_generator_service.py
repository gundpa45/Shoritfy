import os
from concurrent.futures import ThreadPoolExecutor

from utils.logger import section, info, success, error
from utils.timer import PipelineTimer
from services.whisper_service import generate_transcript
from services.compress_transcript_service import compress_transcript
from services.transcript_chunk_service import create_chunks
from services.llm_service import analyze_transcript
from services.ffmpeg_service import cut_clip, get_video_duration, sanitize_segment


timer = PipelineTimer()


def _normalize_clips(raw_clips: list, max_duration: float) -> list[dict]:
    normalized = []
    seen_ranges = set()

    for item in raw_clips:
        if not isinstance(item, dict):
            continue
        try:
            start = max(0.0, float(item.get("start", 0)))
            end = float(item.get("end", 0))
            if max_duration > 0:
                end = min(end, max_duration)
            if end - start < 1.0:
                if max_duration > 0 and start + 15.0 <= max_duration:
                    end = start + 15.0
                elif max_duration >= 2.0:
                    start = max(0.0, min(start, max_duration - 2.0))
                    end = max_duration
                else:
                    continue

            score_val = item.get("score", 75)
            score = max(1.0, min(100.0, float(score_val)))
            key = (round(start, 1), round(end, 1))
            if key in seen_ranges:
                continue
            seen_ranges.add(key)

            normalized.append({
                "start": round(start, 2),
                "end": round(end, 2),
                "score": score,
                "reasoning": item.get("reasoning") or item.get("reason") or "",
            })
        except (TypeError, ValueError):
            continue

    normalized.sort(key=lambda c: c["score"], reverse=True)
    return normalized[:5]


def generate_single_clip(video_path: str, clip: dict, index: int, job_id: str | None = None):
    """Generate a single clip using FFmpeg."""
    info(f"Generating Clip {index}")

    with timer.track(f"FFmpeg Clip {index}"):
        output = cut_clip(
            video_path=video_path,
            start=clip["start"],
            end=clip["end"],
            clip_name=f"clip_{index}",
            job_id=job_id,
        )

    success(f"Clip {index} Generated")
    filename = os.path.basename(output)
    safe_job = sanitize_segment(job_id) if job_id else None

    return {
        "clip_path": output,
        "clip_filename": filename,
        "download_path": f"/clips/file/{safe_job}/{filename}" if safe_job else None,
        "start": clip["start"],
        "end": clip["end"],
        "score": clip["score"],
        "reasoning": clip.get("reasoning") or clip.get("reason") or "",
    }


def generate_clips(video_path: str, job_id: str | None = None):
    if not os.path.isfile(video_path):
        raise FileNotFoundError(f"Video file not found: {video_path}")

    video_duration = get_video_duration(video_path)

    section("🎤 Step 1 : Generating Transcript")

    with timer.track("Whisper"):
        transcript_data = generate_transcript(video_path)

    success("Transcript Generated")

    segments = transcript_data.get("segments") or []
    all_clips = []

    if segments:
        with timer.track("Compress Transcript"):
            compressed_segments = compress_transcript(segments)

        info(f"Original Segments   : {len(segments)}")
        info(f"Compressed Segments : {len(compressed_segments)}")

        with timer.track("Chunk Creation"):
            chunks = create_chunks(compressed_segments)

        section("📦 Transcript Chunks")
        info(f"Total Chunks : {len(chunks)}")

        for index, chunk in enumerate(chunks, start=1):
            info(f"Chunk {index} : {len(chunk)} segments")

        section("🧠 Step 2 : Analyzing Chunks")

        for index, chunk in enumerate(chunks, start=1):
            info(f"Analyzing Chunk {index}/{len(chunks)}")

            with timer.track(f"LLM Chunk {index}"):
                llm_response = analyze_transcript(chunk)

            try:
                chunk_clips = llm_response["clips"]
                success(f"Chunk {index} Completed ({len(chunk_clips)} clips)")
                all_clips.extend(chunk_clips)
            except Exception as e:
                error(f"Chunk {index} Failed")
                raise Exception(f"Invalid response received from Gemini: {e}")

    section("🏆 Ranking Clips")

    with timer.track("Ranking"):
        clips = _normalize_clips(all_clips, video_duration)
        if not clips:
            # Fallback highlight if speech was minimal or timestamps collapsed
            fallback_end = min(30.0, video_duration) if video_duration > 1.5 else 15.0
            clips = [{
                "start": 0.0,
                "end": round(fallback_end, 2),
                "score": 78,
                "reasoning": "Primary highlight segment extracted automatically.",
            }]

    success(f"Selected Top {len(clips)} Clips")

    section(f"🎬 Generating {len(clips)} Clips")

    max_workers = max(1, int(os.getenv("FFMPEG_MAX_WORKERS", "1")))
    with timer.track("FFmpeg Total"):
        with ThreadPoolExecutor(max_workers=max_workers) as executor:
            generated_clips = list(
                executor.map(
                    lambda item: generate_single_clip(video_path, item[1], item[0], job_id),
                    enumerate(clips, start=1),
                )
            )

    section("🎉 Pipeline Completed Successfully")

    return {
        "job_id": sanitize_segment(job_id) if job_id else None,
        "transcript": transcript_data["transcript"],
        "segments": transcript_data["segments"],
        "language": transcript_data["language"],
        "clips": generated_clips,
    }
