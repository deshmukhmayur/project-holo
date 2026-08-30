# Multi-stage build targeting linux/arm64 (Raspberry Pi 4/5).
# Build with: podman build --platform linux/arm64 .

# ---- Build stage ----
FROM oven/bun:1 AS build
WORKDIR /app

COPY package.json bun.lock ./
RUN bun install --frozen-lockfile

COPY . .
RUN bun run build

# ---- Runtime stage ----
FROM oven/bun:1-slim AS runtime
WORKDIR /app

ENV NODE_ENV=production
ENV PORT=4321
ENV HOST=0.0.0.0
ENV DATABASE_PATH=/data/holo.db

# Database lives in the mounted volume; create the mountpoint.
RUN mkdir -p /data

COPY --from=build /app/package.json /app/bun.lock ./
COPY --from=build /app/node_modules ./node_modules
COPY --from=build /app/dist ./dist

EXPOSE 4321

# Astro server output (@astrojs/node) run under Bun's Node-compat layer.
CMD ["bun", "dist/server/entry.mjs"]
