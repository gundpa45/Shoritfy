import json
import re
import time

from models.gemini_model import client, config
from prompts.clip_prompt import SYSTEM_PROMPT


def _extract_json_payload(raw_text: str) -> dict:
    cleaned = (raw_text or "").strip()
    fence_match = re.search(r"```(?:json)?\s*(\{.*\})\s*```", cleaned, flags=re.DOTALL)
    if fence_match:
        cleaned = fence_match.group(1).strip()
    else:
        brace_start = cleaned.find("{")
        brace_end = cleaned.rfind("}")
        if brace_start != -1 and brace_end != -1 and brace_end > brace_start:
            cleaned = cleaned[brace_start : brace_end + 1]
    parsed = json.loads(cleaned)
    if not isinstance(parsed, dict) or not isinstance(parsed.get("clips"), list):
        raise ValueError("Missing 'clips' list in Gemini response.")
    return parsed


def analyze_transcript(segments):
    """
    Analyze transcript segments using Google Gemini to find viral moments.
    Retries transient API errors and malformed JSON responses cleanly.
    """
    transcript_lines = [
        f"[{segment['start']}-{segment['end']}] {segment['text']}"
        for segment in segments
    ]
    transcript = "\n".join(transcript_lines)

    print("=" * 60)
    print(f"Segments: {len(segments)}")
    print(f"Transcript Length: {len(transcript)} characters")
    print("=" * 60)

    full_prompt = f"{SYSTEM_PROMPT}\n\nHere is the transcript:\n\n{transcript}"
    max_attempts = 3
    last_error: Exception | None = None

    for attempt in range(1, max_attempts + 1):
        start_time = time.perf_counter()
        try:
            response = client.models.generate_content(
                model="gemini-2.5-flash",
                contents=full_prompt,
                config=config,
            )
            end_time = time.perf_counter()
            print(f"Gemini Time (attempt {attempt}): {end_time - start_time:.2f} sec")

            content = response.text or ""
            return _extract_json_payload(content)
        except Exception as exc:
            last_error = exc
            print(f"⚠️ Gemini attempt {attempt}/{max_attempts} failed: {exc}")
            if attempt < max_attempts:
                time.sleep(1.5 * attempt)

    raise Exception(f"Gemini analysis failed after {max_attempts} attempts: {last_error}")
