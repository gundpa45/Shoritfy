# Shortify — Engineering Progress Summary (2026-12-11)

This document summarizes everything implemented, hardened, and verified on **Shortify** on **2026-12-11** (consolidated in commit `5d01882`: `75 files changed, 3,958 insertions(+), 1,090 deletions(-)`).

---

## 1. Phase 1 — Production Architecture, Security & UI Polish

- **Async Job Queue & Polling:** Replaced blocking synchronous requests with background pipeline jobs (`POST /api/v1/jobs`, `GET /api/v1/jobs/:jobId`) using [`Backend/src/services/job.store.ts`](Backend/src/services/job.store.ts) and [`Backend/src/controllers/url.controller.ts`](Backend/src/controllers/url.controller.ts).
- **Unified Media Paths & Remote AI Transfer:** Added [`Backend/src/config/paths.ts`](Backend/src/config/paths.ts) (`SHORTIFY_TEMP_DIR`) and updated [`Backend/src/services/ai.service.ts`](Backend/src/services/ai.service.ts) + [`AI-Service/api/clip.py`](AI-Service/api/clip.py) to fall back seamlessly to `/clips/upload` and `/clips/file/:jobId/:filename` when Backend and AI-Service run on separate hosts/containers.
- **Security Hardening:**
  - Added `X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`, allowlisted CORS (`ALLOWED_ORIGINS`), and in-memory write rate limiting (`RATE_LIMIT_MAX=10`/min) in [`Backend/src/app.ts`](Backend/src/app.ts).
  - Added optional `X-AI-Service-Key` shared authentication on AI-Service clip endpoints (`verify_service_key` in [`AI-Service/api/clip.py`](AI-Service/api/clip.py)).
  - Added SPA security headers and client routing rewrites in [`frontend/vercel.json`](frontend/vercel.json).
- **Neon PostgreSQL DNS Fallback:** Updated [`Backend/src/config/db.ts`](Backend/src/config/db.ts) to fall back to `8.8.8.8` / `1.1.1.1` with strict TLS `servername` verification when Windows ISP/hotspot DNS fails to resolve the Neon hostname.
- **UI & One-Time License Positioning:** Updated Hero, Pricing, CheckoutModal, ProcessingState, Features, Testimonials, and Footer for an international one-time license product flow.

---

## 2. Phase 2 — Real JWT Auth, Neon Schema & Saved Projects

- **Prisma Schema & Neon Sync ([`Backend/prisma/schema.prisma`](Backend/prisma/schema.prisma)):**
  - Added `PlanTier` (`FREE`, `CREATOR`, `AGENCY`).
  - Extended `User` (`plan`, `licenseKey`, `purchasedAt`, `creditsUsed`, `updatedAt`).
  - Extended `Video` (nullable `userId` with `ON DELETE SET NULL` to keep guest trials working, plus `youtubeId`, `channelTitle`, `thumbnail`, `durationIso`, `videoUrl`, `transcript`, `segments`, `language`, `updatedAt`).
  - Extended `Clip` (`clipIndex`, `filename`, `ON DELETE CASCADE`) and synced foreign-key cascade constraints on Neon (`Video_userId_fkey`, `Clip_videoId_fkey`, `Job_videoId_fkey`).
- **Authentication API:**
  - [`Backend/src/utils/password.ts`](Backend/src/utils/password.ts): `hashPassword()` and `verifyPassword()` via `crypto.scryptSync` + 16-byte random salt + `crypto.timingSafeEqual`.
  - [`Backend/src/middleware/auth.middleware.ts`](Backend/src/middleware/auth.middleware.ts): `optionalAuth` and `requireAuth` Bearer JWT verification (`JWT_SECRET` enforced when `NODE_ENV=production` in [`Backend/src/config/config.ts`](Backend/src/config/config.ts)).
  - [`Backend/src/controllers/user.controller.ts`](Backend/src/controllers/user.controller.ts) & [`Backend/src/routes/auth.routes.ts`](Backend/src/routes/auth.routes.ts): `POST /api/v1/register`, `POST /api/v1/login`, `GET /api/v1/me`.
- **Saved Projects API:**
  - [`Backend/src/pipeline/youtube.pipeline.ts`](Backend/src/pipeline/youtube.pipeline.ts): Persists `Video`, `Clip[]`, and `Job` records and increments `User.creditsUsed` for authenticated runs.
  - [`Backend/src/controllers/video.controller.ts`](Backend/src/controllers/video.controller.ts) & [`Backend/src/routes/video.routes.ts`](Backend/src/routes/video.routes.ts): `GET /api/v1/videos`, `GET /api/v1/videos/:id`, `DELETE /api/v1/videos/:id`.
- **Frontend Auth & Project History:**
  - Added `AuthProvider` ([`frontend/src/lib/auth.tsx`](frontend/src/lib/auth.tsx), [`frontend/src/lib/auth-context.ts`](frontend/src/lib/auth-context.ts)), real login/signup in [`frontend/src/pages/AuthPage.tsx`](frontend/src/pages/AuthPage.tsx), plan badge & sign-out in [`frontend/src/components/Navbar.tsx`](frontend/src/components/Navbar.tsx), and **Your Video Projects** history + deletion in [`frontend/src/pages/CreatorStudio.tsx`](frontend/src/pages/CreatorStudio.tsx).

---

## 3. Dockerisation Fixes & Full Multi-Container Setup

- **Backend Docker Fixes:**
  - Moved `express-validator` from `devDependencies` to `dependencies` in [`Backend/package.json`](Backend/package.json) and updated `package-lock.json` so `npm ci --omit=dev` runs cleanly.
  - Updated [`Backend/prisma.config.ts`](Backend/prisma.config.ts) with a build-time placeholder URL so `npx prisma generate` succeeds inside `docker build` without `.env`.
  - Upgraded [`Backend/Dockerfile`](Backend/Dockerfile) to `node:22-slim`, added `openssl`, `ca-certificates`, `ffmpeg`, `python3`, `yt-dlp`, and a `/health` `HEALTHCHECK`.
- **AI-Service Docker Fixes:**
  - Rewrote [`AI-Service/Dockerfile`](AI-Service/Dockerfile) Stage 2 to install `ffmpeg`, `ca-certificates`, and `curl` directly instead of copying `/usr/lib/`, plus added `HEALTHCHECK`.
  - Added `WHISPER_MODEL_SIZE` (`base` default) and `FFMPEG_MAX_WORKERS` (`1` default to prevent OOM on 512 MB cloud tiers) in [`AI-Service/.env.example`](AI-Service/.env.example).
- **Frontend Container & Compose:**
  - Added [`frontend/Dockerfile`](frontend/Dockerfile), [`frontend/nginx.conf`](frontend/nginx.conf) (SPA `try_files` routing + security headers), and [`frontend/.dockerignore`](frontend/.dockerignore).
  - Added root [`docker-compose.yml`](docker-compose.yml) (`postgres:16-alpine` mapped to host `5433:5432`, `ai-service`, `backend`, `frontend` with shared media & Whisper cache volumes) and [`.env.docker.example`](.env.docker.example).

---

## 4. First-Try Pipeline Reliability Hardening

- **Cold-Start & Transient Retries:** Added `ensureAiServiceAwake()` and 3-attempt `/clips` / `/clips/upload` retry backoff in [`Backend/src/services/ai.service.ts`](Backend/src/services/ai.service.ts), plus startup warmup retries in [`Backend/server.ts`](Backend/server.ts).
- **Resilient YouTube Downloading:** Added `inFlightDownloads` per-`videoId` deduplication, non-empty file checks, stale `.part`/`.ytdl` cleanup, and 3 download fallback strategies (MP4/M4A -> `forceIpv4` -> Android/web client) in [`Backend/src/services/youtube/downloadVideo.service.ts`](Backend/src/services/youtube/downloadVideo.service.ts), plus IPv4 metadata fallback in [`Backend/src/services/youtube.service.ts`](Backend/src/services/youtube.service.ts).
- **AI-Service Thread Safety & Fallbacks:** Added `threading.Lock()` in [`AI-Service/models/whisper_model.py`](AI-Service/models/whisper_model.py), raised `max_output_tokens=2048` + 3-attempt JSON retry/extraction in [`AI-Service/services/llm_service.py`](AI-Service/services/llm_service.py), clamped clip timestamps with a fallback highlight segment in [`AI-Service/services/clip_generator_service.py`](AI-Service/services/clip_generator_service.py), and made FFmpeg audio mapping optional (`-map 0:a:0?`) in [`AI-Service/services/ffmpeg_service.py`](AI-Service/services/ffmpeg_service.py).
- **Sample URLs & Unified Validation:** Replaced invalid Hero placeholder IDs in [`frontend/src/mockData.ts`](frontend/src/mockData.ts) with verified public YouTube IDs and unified client parsing in [`frontend/src/lib/youtube.ts`](frontend/src/lib/youtube.ts).

---

## 5. User Session & Back / Forward Activity Continuity

- Added global [`SessionProvider`](frontend/src/lib/session.tsx) & [`session-context.ts`](frontend/src/lib/session-context.ts) backed by `sessionStorage` (`shortify_session_v1`) and server job sync (`GET /api/v1/jobs`).
- Background job polling now stays alive when navigating **Back** / **Forward** across pages instead of restarting or aborting jobs.
- Connected `draftUrl`, active session banners, `?job=` / `?project=` / `?clip=` URL sync, `?redirect=` auth preservation, and **Continue Where You Left Off** / **Recent Session Activity** across:
  - [`frontend/src/App.tsx`](frontend/src/App.tsx) & [`frontend/src/main.tsx`](frontend/src/main.tsx)
  - [`frontend/src/components/Navbar.tsx`](frontend/src/components/Navbar.tsx)
  - [`frontend/src/components/Hero.tsx`](frontend/src/components/Hero.tsx)
  - [`frontend/src/pages/UrlPage.tsx`](frontend/src/pages/UrlPage.tsx)
  - [`frontend/src/components/StudioResults.tsx`](frontend/src/components/StudioResults.tsx)
  - [`frontend/src/pages/CreatorStudio.tsx`](frontend/src/pages/CreatorStudio.tsx)
  - [`frontend/src/components/DashboardView.tsx`](frontend/src/components/DashboardView.tsx)
  - [`frontend/src/pages/AuthPage.tsx`](frontend/src/pages/AuthPage.tsx)

---

## 6. Verification Snapshot & Operational Notes

| Area | Check | Observed Status |
| --- | --- | --- |
| Backend TypeScript | `npx tsc --noEmit` | Passed (`exit 0`) |
| Backend Prisma | `npx prisma validate` & `npx prisma generate` | Valid (`Prisma Client v7.8.0`) |
| Live Neon Query (via `db.ts`) | `prisma.$queryRaw` + counts | Passed (`users=0, videos=1`) |
| AI-Service Python | `python -m py_compile` on updated modules | Passed (`exit 0`) |
| Frontend Build & Lint | `npm run build` (`vite`) & `npm run lint` (`oxlint`) | Built cleanly (`449ms`); `0 warnings, 0 errors` (`31` files) |
| Cold-Boot E2E Pipeline | Uncached `youtu.be/jNQXAC9IVRw?si=test123` + duplicate dedup | Succeeded on 1st try (`DONE 100%`, `clips=1`, same `jobId` reused) |
| Docker Compose Config | `docker compose -f docker-compose.yml config -q` | Valid (`exit 0`); live `docker compose up --build` pending Docker Desktop startup |

### Troubleshooting: Windows DNS vs Neon PostgreSQL CLI Tools
- Shortify's Node backend (`Backend/src/config/db.ts`) connects to Neon because it falls back to `8.8.8.8` / `1.1.1.1`.
- Prisma CLI (`npx prisma db push`, `npx prisma studio`), `psql`, and `pgAdmin 4` use Windows OS DNS directly. When connected via mobile/ISP DNS (such as `10.124.110.121`), resolving Neon's `-pooler` CNAME can fail (`P1001: Can't reach database server`).
- Fix: Set Windows Wi-Fi DNS to `8.8.8.8` / `1.1.1.1` and run `ipconfig /flushdns` (and optionally remove `&channel_binding=require` for desktop clients if needed).

---

## Next Phase
- **Phase 3:** Hosted one-time payment checkout (Lemon Squeezy / Paddle / Dodo Payments / Razorpay) + verified webhooks + license key activation + per-plan fair-use credit limits.
