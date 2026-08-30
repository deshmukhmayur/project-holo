# Holo

A household finance companion — a self-hosted PWA for a two-person household tracking expenses, loans, and investments in INR & USD.

See [CONTEXT.md](CONTEXT.md) for the domain model and [docs/adr/](docs/adr/) for architecture decisions.

## Development

```sh
bun install
bun run dev
```

## Deployment (Raspberry Pi + Podman + Tailscale)

### Build

On (or targeting) the Pi — the image is `linux/arm64`:

```sh
podman compose build
```

### Run

```sh
podman compose up -d
```

The app listens on port **4321** (Astro's default; override via `PORT` in `compose.yaml`).

### Where your data lives

The SQLite database is the **single source of truth**. It lives in the named volume `holo-data`, mounted at `/data/holo.db` inside the container (configurable via `DATABASE_PATH`). No other state exists: backing up that one file backs up everything.

To find it on the host:

```sh
podman volume inspect holo-data --format '{{ .Mountpoint }}'
```

### Backup

Copy the SQLite file while the app is quiescent (or accept a moment-in-time copy — SQLite in WAL mode tolerates it, but run a `VACUUM INTO` for a guaranteed-consistent snapshot):

```sh
podman exec holo bun -e "import {Database} from 'bun:sqlite'; new Database('/data/holo.db').exec(\"VACUUM INTO '/tmp/holo-backup.db'\")" \
  && podman cp holo:/tmp/holo-backup.db ~/backups/holo-$(date +%F).db
```

### Expose on the tailnet

```sh
tailscale serve --bg 4321
```

The app is then reachable at `https://<pi-name>.<tailnet>.ts.net` from any device on the tailnet. There is no app-level auth by design — the tailnet is the boundary (see [ADR-0006](docs/adr/0006-no-auth-tailscale.md)).

### Install as a PWA

Open the tailnet URL on your phone, then "Add to Home Screen" (iOS Safari) or the install prompt (Android Chrome). The app is a PWA; it launches fullscreen like a native app.

### Health check

`GET /api/health` returns `{ "status": "ok" }`; `compose.yaml` uses it as the container healthcheck.
