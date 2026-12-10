# ——— Stage 1: Install Python dependencies ———
FROM python:3.11-slim AS builder

WORKDIR /build

COPY requirements.txt .
RUN pip install --no-cache-dir --prefix=/install -r requirements.txt

# ——— Stage 2: Clean runtime with FFmpeg & TLS certs ———
FROM python:3.11-slim

WORKDIR /app

# Install FFmpeg, TLS CA certificates, and curl (for Docker HEALTHCHECK)
RUN apt-get update && \
    apt-get install -y --no-install-recommends ffmpeg ca-certificates curl && \
    rm -rf /var/lib/apt/lists/*

# Copy installed Python packages & CLI binaries cleanly into /usr/local
COPY --from=builder /install /usr/local

# Copy application code
COPY . .

# Create runtime directories
RUN mkdir -p /app/outputs /app/temp/clips /tmp/shortify/clips /tmp/shortify/uploads

ENV PYTHONUNBUFFERED=1
ENV SHORTIFY_CLIPS_DIR=/tmp/shortify/clips
ENV SHORTIFY_UPLOAD_DIR=/tmp/shortify/uploads
# Cloud platforms inject PORT via env var
ENV PORT=8000
EXPOSE 8000

HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
  CMD curl -fsS "http://127.0.0.1:${PORT}/health" || exit 1

# Run with uvicorn — bind 0.0.0.0 for container networking
CMD ["sh", "-c", "uvicorn app:app --host 0.0.0.0 --port ${PORT}"]
