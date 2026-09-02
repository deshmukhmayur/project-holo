# Visual design direction: "Kitchen Table"

Status: accepted

Holo's UI shipped with Tailwind's stock stone palette, system fonts, and no visual identity of its own. We adopt a deliberate direction — warm paper surfaces, a butter-yellow accent, and type set in Fraunces (display), Karla (UI/body), and Spline Sans Mono (all numeric data) — with every color and font defined as named tokens in a single `@theme` block and consumed through shared Preact primitives instead of copy-pasted utility strings. Green and red are reserved exclusively for positive/negative money semantics (moss/brick); the butter accent never competes with them. Each page leads with its key figure set as "the Figure": a large Fraunces numeral with a delta chip and a sparkline that draws on load — one orchestrated moment per page, honoring `prefers-reduced-motion`. Fonts are self-hosted via Fontsource because Holo is reachable only over Tailscale and must work fully offline (ADR-0006); no CDN calls. Light mode only for now; token names are color-agnostic so dark mode is a later remap, not a rewrite.

## Considered Options

- **Terracotta-on-cream editorial** (rejected): the current default look of AI-generated sites; choosing it would be choosing a template.
- **Dark instrument-dashboard with a single acid accent** (rejected): reads as a trading desk; Holo is a household companion.
- **Status-quo neutral minimalism** (rejected): reads as unfinished, not minimal; gives no identity to build on.

## Consequences

- Money colors are semantic-only: moss/brick must never appear decoratively.
- Repeated utility-class strings are replaced by shared Button/Card/Input/Badge primitives; islands adopt them incrementally, starting with the net-worth page as the tracer, the other pages following in a later pass.
- Amounts continue to flow through the shared integer-money formatter (ADR-0004), so the numeric treatment stays consistent and honest.
- Chart colors are sourced from the same tokens rather than hardcoded hex, keeping one source of visual truth.
