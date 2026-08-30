# Spec deployment

Type: task
Status: resolved

## Question

Write the deployment spec for running Holo on a Raspberry Pi via Podman and Tailscale. This is a task — nothing to decide, just produce the configuration files.

Deliverables:

1. **`Containerfile`** (notional path) — multi-stage build: Bun for the Astro build, then a slim runtime image. Must target `linux/arm64` (Raspberry Pi). Uses `Containerfile` (Podman-native naming convention) rather than `Dockerfile`. The final image serves the Astro output (static + server routes).

2. **`compose.yaml`** — Podman Compose file. One service (the app), one named volume for the SQLite database (mounted at a predictable path). Environment variables for configuration (port, database path, exchange rate API key if configured).

3. **`README.md` section** — deployment instructions:
   - Build: `podman compose build`
   - Run: `podman compose up -d`
   - Where the SQLite file lives (volume path)
   - How to back up (copy the SQLite file)
   - Tailscale Serve: `tailscale serve --bg <port>` to expose on the tailnet
   - How to install as a PWA (visit the URL on your phone, "Add to Home Screen")

4. **Data persistence**: a note that the SQLite file in the volume is the single source of truth. Backing it up backs up everything.

Questions to bake into the spec:

- What port does the app listen on? (e.g., 4321 — Astro's default dev port, or pick a custom one)
- Does the Bun production build output a standalone server or a static site + serverless functions? Astro with `@astrojs/node` adapter on Bun.
- Environment variable for `DATABASE_PATH` — should default to `/data/holo.db` (the volume mount) but be configurable.
- Health check endpoint? `/api/health` returning `{ status: "ok" }`?
## Answer

Produced the three deliverables in the repo root:

- `Containerfile` — two-stage: `oven/bun:1` build (frozen lockfile, `bun run build`), `oven/bun:1-slim` runtime. Targets `linux/arm64`. Runs the Astro server output (`dist/server/entry.mjs`) under Bun's Node-compat layer.
- `compose.yaml` — single `app` service, named volume `holo-data` at `/data`, env `PORT`/`DATABASE_PATH`/`EXCHANGE_RATE_API_KEY` (optional; Frankfurter needs none), `restart: unless-stopped`, healthcheck hitting `/api/health`.
- `README.md` deployment section — build/run, volume location + `VACUUM INTO` backup recipe, `tailscale serve --bg 4321`, PWA install steps, and the single-source-of-truth note.

Baked-in decisions:

- **Port**: 4321 (Astro's default), configurable via `PORT`.
- **Output**: standalone server — Astro with `@astrojs/node`, served by Bun's Node-compat (the Bun-native adapter ecosystem is too immature to bet the deployment on).
- **`DATABASE_PATH`** defaults to `/data/holo.db`, overridable.
- **`GET /api/health`** returning `{ status: "ok" }` — yes, and it doubles as the compose healthcheck. Note: this route must be added to the API route list in [Design API routes](04-design-api-routes.md) when implementation starts.
