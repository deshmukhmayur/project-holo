# 09: Scaffold and deployable skeleton

**What to build:** The bare Holo app as a runnable, deployable container: Astro + Preact islands + Tailwind on Bun, the shared money util (minor units and basis points), and a `/api/health` endpoint. Deployed via Containerfile and compose.yaml with the `holo-data` volume and a healthcheck wired to `/api/health`.

**Blocked by:** None (can start immediately).

**Status:** ready-for-agent

- [ ] App builds and serves on port 4321 (standalone node adapter under Bun)
- [ ] `/api/health` returns a 200
- [ ] Shared money util exists for minor-unit and basis-point scaling
- [ ] Containerfile (Bun build → slim arm64 runtime) builds
- [ ] compose.yaml mounts `holo-data` at `/data` and passes its healthcheck
