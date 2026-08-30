# Bun as runtime, bundler, and test runner

Status: accepted

Bun is the entire toolchain: the server runtime for Astro's SSR/API routes, the SQLite driver (`bun:sqlite`), the package manager, and the test runner for the simulation engine. We chose it to collapse the toolchain into one fast binary on a Raspberry Pi, where Node + tsx/esbuild/vitest sprawl is heavier to install and slower to run. The trade-off is coupling: Bun is load-bearing below the app layer, so migrating off it means re-plumbing the SQLite driver, the test setup, and the runtime in one sweep — it is not a drop-in swap for Node without changes.

## Considered Options

- **Node.js + separate tooling** (tsx, vitest, better-sqlite3): maximum compatibility, but four tools to install and keep aligned on a Pi, and a native SQLite module to compile for ARM.
- **Deno**: similar one-binary story, smaller ecosystem for the Astro + Drizzle path we depend on.

## Consequences

- `bun:sqlite` is a Bun-only API; the Drizzle schema and DB access code are not portable to Node without changing drivers.
- CI, dev, and production all run Bun; there is no Node compatibility mode to fall back on.
