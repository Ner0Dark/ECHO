# ECHO production image: React/Vite build + Express + yt-dlp + FFmpeg
# Build context: repository root (the folder containing client/ and server/)

FROM node:22-bookworm-slim AS frontend-build
WORKDIR /app/client

# These are public frontend configuration values only (never secrets).
ARG VITE_SUPABASE_URL
ARG VITE_SUPABASE_ANON_KEY
ENV VITE_SUPABASE_URL=${VITE_SUPABASE_URL}
ENV VITE_SUPABASE_ANON_KEY=${VITE_SUPABASE_ANON_KEY}

COPY client/package.json client/package-lock.json ./
RUN npm ci
COPY client/ ./
RUN npm run build

FROM node:22-bookworm-slim AS production
ENV NODE_ENV=production
ARG VITE_SUPABASE_URL
ARG VITE_SUPABASE_ANON_KEY
ENV VITE_SUPABASE_URL=${VITE_SUPABASE_URL}
ENV VITE_SUPABASE_ANON_KEY=${VITE_SUPABASE_ANON_KEY}
ENV YTDLP_PATH=/usr/local/bin/yt-dlp
WORKDIR /app

# FFmpeg is required by yt-dlp for audio extraction and video merging.
# pipx installs yt-dlp in an isolated Python environment.
RUN apt-get update \
    && apt-get install -y --no-install-recommends \
       ca-certificates ffmpeg python3 python3-pip pipx \
    && pipx install yt-dlp \
    && ln -s /root/.local/bin/yt-dlp /usr/local/bin/yt-dlp \
    && apt-get clean \
    && rm -rf /var/lib/apt/lists/*

COPY server/package.json server/package-lock.json ./server/
WORKDIR /app/server
RUN npm ci --omit=dev

COPY server/ ./
COPY --from=frontend-build /app/client/dist /app/client/dist

# Render supplies PORT at runtime. The app reads process.env.PORT.
EXPOSE 10000
CMD ["node", "index.js"]
