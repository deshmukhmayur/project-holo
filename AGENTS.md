# AGENTS.md

## Commit conventions

When committing (including commits made autonomously or via skills):
- Sign off each commit with `git commit -s` (user signoff via `Signed-off-by` trailer).
- Add yourself as co-author via a `Co-authored-by` trailer, matching the format used by other agents (name + email only, no model):

  ```
  Co-authored-by: <agent-name> <agent-email>
  ```

  Example: `Co-authored-by: opencode <noreply@opencode.ai>`
- State the model used in a separate trailer:

  ```
  Generated-with: <model>
  ```

  Example: `Generated-with: z-ai/glm-5.3-flash`

Trailer order: `Generated-with`, then `Co-authored-by`, then `Signed-off-by` last (the order `git commit -s` appends, and the kernel/DCO convention).

## Agent skills

### Issue tracker

Issues live as local markdown files under `.scratch/<feature-slug>/`. See `docs/agents/issue-tracker.md`.

### Triage labels

Default vocabulary: `needs-triage`, `needs-info`, `ready-for-agent`, `ready-for-human`, `wontfix`. See `docs/agents/triage-labels.md`.

### Domain docs

Single-context: `CONTEXT.md` + `docs/adr/` at the repo root. See `docs/agents/domain.md`.
