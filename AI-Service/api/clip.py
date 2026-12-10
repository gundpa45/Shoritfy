import os
import re
import shutil
import tempfile
import uuid
from fastapi import APIRouter, Depends, File, Form, Header, HTTPException, UploadFile
from fastapi.responses import FileResponse

from schemas.clip_schema import ClipRequest
from services.clip_generator_service import generate_clips
from services.ffmpeg_service import get_job_clips_dir, sanitize_segment

router = APIRouter()

UPLOAD_DIR = os.path.abspath(
    os.getenv("SHORTIFY_UPLOAD_DIR", os.path.join(tempfile.gettempdir(), "shortify_uploads"))
)
os.makedirs(UPLOAD_DIR, exist_ok=True)


def verify_service_key(x_ai_service_key: str | None = Header(default=None)):
    expected = os.getenv("AI_SERVICE_API_KEY", "").strip()
    if expected and x_ai_service_key != expected:
        raise HTTPException(status_code=401, detail="Unauthorized AI Service request.")


@router.post("/clips", dependencies=[Depends(verify_service_key)])
def create_clips(request: ClipRequest):
    if not os.path.isfile(request.video_path):
        raise HTTPException(
            status_code=404,
            detail=f"Video file not accessible at '{request.video_path}'. Use /clips/upload for remote transfer.",
        )

    job_id = request.job_id or uuid.uuid4().hex[:12]
    try:
        result = generate_clips(request.video_path, job_id=job_id)
        return {"success": True, "data": result}
    except Exception as exc:
        raise HTTPException(status_code=500, detail=str(exc)) from exc


@router.post("/clips/upload", dependencies=[Depends(verify_service_key)])
def create_clips_from_upload(
    file: UploadFile = File(...),
    job_id: str | None = Form(default=None),
):
    safe_job = sanitize_segment(job_id or uuid.uuid4().hex[:12])
    upload_path = os.path.join(UPLOAD_DIR, f"{safe_job}.mp4")

    try:
        with open(upload_path, "wb") as buffer:
            shutil.copyfileobj(file.file, buffer)

        result = generate_clips(upload_path, job_id=safe_job)
        return {"success": True, "data": result}
    except Exception as exc:
        raise HTTPException(status_code=500, detail=str(exc)) from exc
    finally:
        try:
            file.file.close()
        except Exception:
            pass
        if os.path.exists(upload_path):
            try:
                os.remove(upload_path)
            except OSError:
                pass


@router.get("/clips/file/{job_id}/{filename}", dependencies=[Depends(verify_service_key)])
def download_clip_file(job_id: str, filename: str):
    if not re.fullmatch(r"[A-Za-z0-9_.-]+\.mp4", filename):
        raise HTTPException(status_code=400, detail="Invalid clip filename.")

    job_dir = get_job_clips_dir(job_id)
    file_path = os.path.abspath(os.path.join(job_dir, filename))
    if not file_path.startswith(os.path.abspath(job_dir)) or not os.path.isfile(file_path):
        raise HTTPException(status_code=404, detail="Clip file not found.")

    return FileResponse(file_path, media_type="video/mp4", filename=filename)
