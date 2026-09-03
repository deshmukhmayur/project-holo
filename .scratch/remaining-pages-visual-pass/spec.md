# Visual design pass — expenses, loans, investments

Status: ready-for-agent
Follows: visual-design-overhaul (ADR-0007, "Kitchen Table")

## Problem Statement

The net-worth tracer proved the Kitchen Table direction, but the expenses, loans, and investments islands still render pre-overhaul content: copy-pasted button class strings, raw inputs, bare tables, dashed-border empty states, and raw overlay modals — inside the new chrome.

## Solution

Bring the three remaining pages fully onto the existing tokens and primitives. No new direction, no new moments: the loans page's paid-off celebration stays reserved (priority after dark mode, per the parent spec's order).

## Decisions (grilled, all agreed)

1. **Scope**: all three pages in one pass — they share the same patterns; one coherent pass beats three half-converged looks.
2. **Page figures**: each page opens with a modest Fraunces "page figure" — expenses: spent in the filtered selection; loans: total outstanding principal; investments: total current value (INR approx). Sibling of the hero, never competing with it.
3. **Celebration**: stays out of this pass.
4. **Modal primitive**: a new shared `Modal` in `ui/` replaces the three near-identical raw overlay divs — same convergence-by-construction argument as Button/Card. `Select` joins it so selects stop being raw.
5. **IA unchanged**: tables stay tables, rows stay rows; restyled with mono numerals and Card wrappers where they drop in.
6. **Empty/loading states unified**: Card-based empty states with a one-line invitation to act; skeleton loading states matching the net-worth page pattern.
7. **Icons**: lucide `Plus` on Add buttons replaces the "＋" glyph. "—" stays as the no-value placeholder and ₹/$ stay in selects (meaning-bearing, not stand-ins).

## Testing Decisions

- `Modal` and `Select` tested at the component seam in `tests/ui/primitives.test.tsx` (render-to-string, prior art).
- Visual result verified by human review and screenshots.

## Out of Scope

- Paid-off-loan celebration, dark mode, IA changes, API/schema changes.
