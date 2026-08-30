# Astro + Preact islands over a full SPA

Status: accepted

Holo is mostly content-shaped pages (net worth dashboard, loan and investment lists) with small pockets of interactivity (a form modal, a simulation island, charts). We chose Astro with Preact islands: static server-rendered pages per route, hydrating only the islands that need state. The main cost is that island-to-island state sharing and client-side fetching are awkward by design — each island fetches its own data from `/api/*`, and navigation is full page loads. We accepted that cost for the much smaller JS bundle, the PWA-friendly multi-page model, and the absence of a framework-wide client runtime. A full SPA (Next.js, or a Preact SPA) would have made every page a client-rendered route and paid a bundle/runtime cost no page here justifies.

## Considered Options

- **Next.js**: heavyweight for a solo household tool; React runtime and RSC machinery bring complexity we don't need.
- **Preact SPA (Vite)**: simplest mental model, but every page ships a client runtime and we hand-roll routing; the interactivity budget is too small to spend that.

## Consequences

- Islands are independent: they do not share client state, and each fetches from the API routes directly.
- Interactive features that would need heavy cross-island state (none currently in scope) would strain this architecture.
