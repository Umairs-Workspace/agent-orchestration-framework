# 227 · Version 2 renders for Codex — Outcome

## Delivered

### An installed Codex v2 workflow

A Codex project can switch its native lifecycle to v2, use configured build-helper definitions, and take a captured build through independent review in a fresh thread before acceptance. The installed prompts identify the owner of each review. Switching back to v1 restores the previous installation.

## Assumptions

- **Helper selection** — Applying a named helper’s model pin requires a launcher that exposes a profile selector. The live Codex turn reported a per-call model field and no installed-profile selector.
- **Reviewer permissions** — Independent loop review uses a new thread and a checked worktree comparison. Interactive Codex review uses labelled inline self-review when the runtime inherits the builder’s writable permissions.
