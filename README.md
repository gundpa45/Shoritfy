# Shortify — AI Video Highlights & Clip Generation

Shortify is a full-stack video-processing project that turns long-form YouTube videos into ranked, short clips. It combines asynchronous jobs, speech transcription, LLM-based highlight selection, and FFmpeg rendering in a React creator studio.

**Project status:** Active development · not a production-readiness or uptime claim.

## What it does

- Accepts a YouTube URL, retrieves video metadata, and downloads the source media.
- Returns a job ID immediately so the UI can track processing in the background.
- Transcribes speech with Faster-Whisper, chunks the timestamped transcript, and uses Gemini to suggest and score highlight ranges.
- Normalizes timestamps, deduplicates candidates, and renders up to five MP4 clips with FFmpeg.
- Presents results, transcripts, scores, and clip previews; signed-in users can revisit saved projects.

Use Shortify only with media you own or are authorized to process and redistribute.

## Architecture

```mermaid
flowchart LR
    A["React Creator Studio"] -->|"Start job / poll status"| B["Express API · TypeScript"]
    B --> C["In-process job manager"]
    C -->|"Metadata + source video"| D["YouTube API / yt-dlp"]
    C --> E["FastAPI AI service · Python"]
    E --> F["Faster-Whisper · timestamped transcript"]
    F --> G["Gemini · candidate highlight scoring"]
    G --> H["FFmpeg · clip rendering"]
    H -->|"Clip results"| C
    C -->|"Project, clip & completed job records"| I["PostgreSQL · Prisma"]
    C -->|"Job status & result"| B
    B --> A
```

| Component | Technology | Responsibility |
| --- | --- | --- |
| [Frontend](Frontend/) | React, TypeScript, Vite, Tailwind CSS | Creator studio, sign-in, previews, session continuity |
| [Backend](Backend/) | Node.js, Express, TypeScript | Authenticated API, job orchestration, media retrieval, project persistence |
| [AI service](AI-Service/) | Python, FastAPI, Faster-Whisper, Google Gemini, FFmpeg | Speech-to-text, highlight analysis, video rendering |
| [Database schema](Backend/prisma/schema.prisma) | PostgreSQL, Prisma | Users, videos, clips, completed jobs, plan and payment records |
| [Container definitions](docker-compose.yml) | Docker, Docker Compose | Development/deployment configuration for separate services |

## Engineering highlights

| Problem | Implementation |
| --- | --- |
| Long-running requests | An [asynchronous job manager](Backend/src/services/job.store.ts) reports stages, progress, errors, and results. In-flight submissions for the same user/video are reused unless explicitly forced. |
| Service boundaries | The [backend AI client](Backend/src/services/ai.service.ts) supports a local media path or multipart transfer to a separate AI service, with readiness checks and retries for transient failures. |
| Non-deterministic LLM output | The [highlight pipeline](AI-Service/services/clip_generator_service.py) validates and clamps timestamps, removes duplicate ranges, ranks candidates and limits render concurrency. The [LLM client](AI-Service/services/llm_service.py) retries malformed or failed responses. |
| Project history | The [processing pipeline](Backend/src/pipeline/youtube.pipeline.ts) creates video, clip and completed-job records in PostgreSQL and tracks authenticated usage. |
| User experience | The [session provider](Frontend/src/lib/session.tsx) keeps lightweight job and workspace state in session storage so navigating between pages does not restart work. |
| API boundaries | JWT-protected routes, configurable CORS, request rate limits and optional shared service authentication are implemented in the backend and AI service. |

The current public `main` branch uses an **in-process job store**, not a persistent distributed queue. PostgreSQL stores completed project records; active jobs are held in memory and are lost when the backend restarts. Durable worker queues, stronger media authorization, and broader automated coverage are areas for future work.

## API at a glance

| Endpoint | Purpose |
| --- | --- |
| `GET /health` | Backend process health |
| `GET /health/connections` | Database and AI-service connectivity |
| `POST /api/v1/register` / `POST /api/v1/login` | Create an account or sign in |
| `POST /api/v1/jobs` | Start an authenticated processing job; returns HTTP 202 |
| `GET /api/v1/jobs/:jobId` | Poll job progress and retrieve the completed result |
| `GET /api/v1/videos` | List saved projects |
| `GET /api/v1/videos/:id` | Read a saved project |

Jobs and saved-project endpoints require a JWT bearer token. See the [job routes](Backend/src/routes/url.route.ts) and [video routes](Backend/src/routes/video.routes.ts).

## Run locally (authorized development)

### Prerequisites

- Node.js 22 (use a recent 22.x release), npm and Python 3.12
- FFmpeg and FFprobe available on your PATH; yt-dlp available for media downloads
- A PostgreSQL development database you control
- A Gemini API key; a YouTube Data API key is optional (metadata retrieval has a fallback)

```bash
git clone https://github.com/gundpa45/Shoritfy.git
cd Shoritfy
```

Use three separate terminals from the repository root. The path casing is intentional.

### 1. AI service

```bash
cd AI-Service
python -m venv .venv
# macOS / Linux: source .venv/bin/activate
# Windows PowerShell: .venv\Scripts\Activate.ps1
pip install -r requirements.txt
cp .env.example .env
# Set GEMINI_API_KEY in .env before starting
python -m uvicorn app:app --host 127.0.0.1 --port 8000
```

### 2. Backend

```bash
cd Backend
npm ci
cp .env.example .env
# Set DATABASE_URL to your local or disposable development database
# Set JWT_SECRET and the URL/key of the AI service as appropriate
npx prisma generate
npx prisma db push
npm run dev
```

Only run `prisma db push` on your own disposable development database. Do not use a production connection string for local setup.

### 3. Frontend

```bash
cd Frontend
npm ci
npm run dev
```

Open **http://localhost:5173**. The default frontend API URL is `http://localhost:3200`; override it using `VITE_API_URL` in a local frontend environment file if needed. In PowerShell, use `Copy-Item .env.example .env` if your shell does not support `cp`.

### Configuration

| Location | Variables |
| --- | --- |
| [AI-Service/.env.example](AI-Service/.env.example) | `GEMINI_API_KEY`, `WHISPER_MODEL_SIZE`, `FFMPEG_MAX_WORKERS`, optional `AI_SERVICE_API_KEY` |
| [Backend/.env.example](Backend/.env.example) | `DATABASE_URL`, `JWT_SECRET`, `AI_SERVICE_URL`, `FRONTEND_URL`, optional `YOUTUBE_API_KEY` and matching `AI_SERVICE_API_KEY` |
| [Docker environment template](.env.docker.example) | Service settings for Compose, including the development database and model configuration |

Never commit real API keys or database credentials. Payment provider keys are optional for the core clip generation workflow; keep live payment credentials out of development.

### Docker notes

Per-service Dockerfiles and a Compose configuration are included. The current Compose file references `./frontend`, while the committed directory is `Frontend/`; on case-sensitive filesystems this needs a case-corrected build context. The manual setup above uses the actual directory casing. The full Compose startup has not been revalidated for this README.

## Verification & demo checklist

- Backend type check: `cd Backend && npx tsc --noEmit`
- Frontend build and lint: `cd Frontend && npm run build && npm run lint`
- Validate the Prisma schema: `cd Backend && npx prisma validate`
- Start both services and check `http://localhost:3200/health/connections`.
- Sign in to the local application, submit a short **authorized** source video, observe the job progress, then preview a rendered clip and revisit the saved project.

See the [December 11 engineering progress note](README_TODAY.md) for the previously recorded build checks and end-to-end pipeline test. The checklist above describes how to reproduce the flow; this documentation update does not claim a fresh runtime test, benchmark, or deployment validation.

## Next engineering steps

- Durable queue and worker separation, including restart recovery.
- Automated tests around job state, ownership checks, retries and clip boundaries.
- Reproducible media-quality/performance measurements and deployment validation.

## Repository

Maintained by [Vishnu S Rathod](https://github.com/gundpa45). Earlier documentation referenced the MIT License, but the current public branch does not contain a standalone license file; contact the repository owner to clarify reuse and redistribution terms.
