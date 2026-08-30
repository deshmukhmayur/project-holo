# No application auth; security via the Tailscale network boundary

Status: accepted

Holo ships with no login, no user accounts, and no session handling. It is reachable only over Tailscale, so the network layer is the authentication: if you can reach the Pi, you are a household member. This removes the entire auth surface (password storage, sessions, CSRF) from a two-user app that would never get real account management right. Authentication itself is a **future topic, not a permanent "won't do"**: if the app is ever exposed beyond the tailnet (public URL, shared hosting), real auth becomes a prerequisite and this ADR gets superseded. Until then, do not add auth piecemeal.

## Considered Options

- **Simple shared-password auth**: one credential to protect the app behind Tailscale too — defense in depth, but for two trusted devices it's friction with no threat model behind it.
- **Defer entirely without an ADR**: rejected, because a future reader seeing zero auth will assume oversight and bolt something on without understanding the boundary assumption.

## Consequences

- Any deployment change that exposes Holo beyond Tailscale invalidates this ADR and must introduce auth first.
- The API routes have no per-request identity; single-household assumptions are baked into the data model (no user IDs).
