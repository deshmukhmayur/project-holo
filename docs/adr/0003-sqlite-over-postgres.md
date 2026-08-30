# SQLite (via bun:sqlite) over a client–server database

Status: accepted

Holo is a single-instance, single-household, no-auth app with one writer. We store everything in a single SQLite file accessed through `bun:sqlite` and Drizzle, eliminating a database server to provision, run, secure, and back up on the Pi. The cost is real: no connection pooling, weaker concurrent-write story, and Postgres-specific types/features are unavailable — queries must stay within SQLite's dialect. For this write volume (a handful of inserts per day), the concurrency limits are irrelevant and zero-ops wins.

## Considered Options

- **Postgres**: stronger concurrency and type system, but a second service in the Podman setup, its own backups, and ARM image management — ops with no payoff at this scale.
- **MySQL**: same ops burden as Postgres with nothing extra to offer here.

## Consequences

- Backup story is "copy one file" (ideally with the app stopped or via SQLite's backup API).
- All schema-level constraints live in SQLite DDL (CHECK constraints, integer PKs); nothing may rely on Postgres-only features.
