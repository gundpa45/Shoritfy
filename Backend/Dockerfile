FROM node:22-slim

WORKDIR /app

# Install system deps (python3 + ca-certificates + openssl for yt-dlp/Prisma, ffmpeg for media merging)
RUN apt-get update && \
    apt-get install -y --no-install-recommends python3 ffmpeg curl ca-certificates openssl && \
    curl -L https://github.com/yt-dlp/yt-dlp/releases/latest/download/yt-dlp -o /usr/local/bin/yt-dlp && \
    chmod a+rx /usr/local/bin/yt-dlp && \
    rm -rf /var/lib/apt/lists/*

# Install production dependencies
COPY package.json package-lock.json ./
RUN npm ci --omit=dev

# Copy application code
COPY . .

# Generate Prisma client (uses placeholder URL from prisma.config.ts if DATABASE_URL isn't injected at build time)
RUN npx prisma generate

# Create temp directories and configure shared media path
RUN mkdir -p /app/temp/audio /app/temp/video /app/temp/clips
ENV SHORTIFY_TEMP_DIR=/app/temp

# Cloud platforms inject PORT
ENV PORT=3200
EXPOSE 3200

HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
  CMD curl -fsS "http://127.0.0.1:${PORT}/health" || exit 1

# Sync schema on startup (with DNS fallback) and run server
CMD ["sh", "-c", "node src/scripts/prisma-with-dns.mjs db push && npx tsx server.ts"]
