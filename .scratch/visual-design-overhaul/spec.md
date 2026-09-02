# Visual design overhaul — "Kitchen Table" tracer

Status: ready-for-agent

## Problem Statement

Holo's interface looks like an unstyled default: a stock gray palette, the system font, text characters standing in for icons, button styles copy-pasted across every island, and no visual personality. For a tool two people open daily, it reads as unfinished rather than minimal, and nothing on screen pulls the eye to the number that actually matters.

## Solution

Adopt the "Kitchen Table" design direction (ADR-0007): warm paper surfaces with a butter-yellow accent, characterful self-hosted typography, shared UI primitives replacing copy-pasted classes, icon-bearing navigation on both desktop and mobile, and a typographic hero — "the Figure" — leading the net-worth page. Green and red appear only where they mean money.

## User Stories

1. As a household member, I want the app to feel warm and personal, so that checking our money feels like reading a family ledger rather than operating software.
2. As a household member, I want the net-worth figure to be the visual hero of the page, so that I instantly find the number we care about.
3. As a household member, I want a delta chip beside the hero figure, so that I can see direction of travel without doing subtraction.
4. As a household member, I want a small sparkline under the hero figure that draws itself on page load, so that recent trajectory registers at a glance.
5. As a household member, I want the hero number to settle into place with one quick count-up on load, so that the page feels alive without being noisy.
6. As a household member sensitive to motion, I want animations disabled when my system requests reduced motion, so that the app never makes me dizzy.
7. As a household member, I want green and red to appear only on amounts that gained or lost value, so that color always tells the truth.
8. As a household member, I want real icons in the navigation and on destructive buttons, so that I can recognize functions instead of decoding punctuation.
9. As a household member, I want the current page clearly marked in the sidebar and bottom tab bar, so that I always know where I am.
10. As a household member, I want buttons, inputs, and cards to look and behave identically everywhere, so that the app feels like one object.
11. As a household member, I want the projection chart to use the same palette as the rest of the app, so that it doesn't look bolted on.
12. As a household member, I want digits in tables and chart axes set in a monospaced face, so that amounts align and are easy to compare.
13. As a household member, I want the styled page to work fully offline in the PWA, so that the design doesn't depend on internet access.
14. As a household member navigating by keyboard, I want visible focus outlines, so that I can tell where I am in forms and menus.
15. As the maintainer, I want all colors and fonts defined as named tokens in one place, so that a restyle is a remap rather than a hunt.
16. As the maintainer, I want shared Button/Card/Input/Badge primitives, so that consistency is enforced by construction instead of vigilance.
17. As the maintainer, I want the other islands to adopt the primitives automatically where they drop in, so that the look converges without three more redesigns.
18. As the maintainer, I want the rupee and dollar amounts rendered through the existing shared money formatter, so that the hero figure is honest and consistent with the rest of the app.
19. As the maintainer, I want the PWA install/theme colors to match the new chrome, so that the app doesn't flash the old identity at launch.
20. As the maintainer, I want this direction recorded as an ADR, so that future contributors (human or agent) don't reintroduce defaults.

## Implementation Decisions

- All design tokens (colors, font families, radii, shadows) are defined once in a Tailwind v4 CSS-first `@theme` block in the existing single stylesheet; no config file is introduced.
- Palette: paper `#FAF5EA`, card `#FFFDF7`, ink `#27231A`, ink-soft `#6E6654`, butter `#F5C34B`, butter-soft `#FBEBc4`, moss `#3E7A52` (positive/assets), brick `#BF4A32` (negative/liabilities), warm hairline borders and warm-tinted soft shadows. Cards are generously rounded; primary buttons are ink pills.
- Fonts are self-hosted Fontsource variable packages: Fraunces (display figures and titles), Karla (body/UI), Spline Sans Mono (table amounts, ticks, deltas), subset to latin plus the rupee sign; no external font CDN.
- Icons come from lucide-preact with per-icon imports (tree-shaken); they replace every unicode-glyph stand-in in the chrome and on buttons.
- Shared Preact primitives — Button (primary/secondary/destructive), Card, Input, Badge — wrap Tailwind classes and are the only sanctioned way islands style these elements. No component library is added.
- The app chrome is restyled: desktop sidebar and mobile bottom tab bar sit on the paper background, carry Lucide icons with labels, and mark the active route with a butter pill; both are driven by a single shared nav definition.
- The net-worth page is the tracer: hero Figure (Fraunces numeral formatted via the shared integer-money formatter, moss/brick delta chip, sparkline), Assets/Liabilities as Card primitives, a styled loading state, and the projection chart restyled with strokes read from the CSS custom properties at runtime (uPlot cannot consume classes directly). The real/nominal toggle becomes a segmented control.
- The one orchestrated moment lives on this page: the number counts up once (~600ms) and the sparkline draws via stroke animation; both no-op under `prefers-reduced-motion`.
- PWA manifest and theme colors are updated to the paper/ink pair.
- The expenses, loans, and investments islands adopt the primitives only where they drop in without bespoke redesign; their full visual pass is deferred.
- The Astro MPA + islands architecture, API routes, and schema are untouched (ADR-0001, ADR-0003, ADR-0004, ADR-0005).

## Testing Decisions

- Good tests assert external behavior — what renders, and what a prop changes about it — never internal class strings or CSS values.
- One new seam: the shared primitives, tested at the component seam by rendering to string under the existing Bun test runner (prior art: the existing API and domain tests). Small dev dependency on a Preact string renderer. Covers variant behavior, disabled states, and accessible attributes.
- Money formatting correctness remains covered by the existing money-formatter tests; the hero Figure must not reimplement formatting.
- The visual result itself — palette, typography, choreography feel — is verified by human review and screenshots, not automated assertions.

## Out of Scope

- Bespoke visual redesign of the expenses, loans, and investments pages (follow-up pass).
- Dark mode implementation (tokens are named so it is a remap later).
- The paid-off-loan celebration animation (reserved as the loans page's moment).
- Illustrations, mascots, onboarding flows, auth, new pages, API or schema changes.

## Further Notes

- The cliché audit matters: terracotta-on-cream and dark-dashboard-with-acid-accent were explicitly rejected (recorded in ADR-0007); butter-yellow-on-warm-paper with a numeric hero is the deliberate alternative.
- One orchestrated moment per page, ever. The loans page's moment (paid-off celebration) is reserved, not deleted.
- Follow-up passes, in rough priority: bespoke passes for the three remaining pages, dark-mode token remap, then the celebration moment.
