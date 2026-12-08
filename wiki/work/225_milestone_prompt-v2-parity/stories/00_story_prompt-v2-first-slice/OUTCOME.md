# 225/00 · A project can opt into the version 2 prompts, and version 1 renders unchanged — Outcome

## Delivered

### Prompt version selection
A project's top-level `version` key selects the prompts: `2` or `"2"` renders version 2, and an unset key or any other value renders version 1, which `aof work validate` reports as `unknown-prompt-version`.

- **One reader** — `promptVersionFromConfig` (`packages/contracts/src/agent-mode.mjs`) is the only place the key is read.

### Version 1 output unchanged
A project that never sets `"version": "2"` renders the same files with the same bytes as before the key existed, on Claude Code, Codex and OpenCode, and the golden init baselines are unchanged.

### The version 2 overlay
At version 2 the bundle is version 1's with one overlay applied: `refine`, `continue`, `verify` and `review` are replaced on Claude Code and OpenCode, 14 guides are installed under `.aof/guides/`, and the tier helpers `aof-helper-light`, `aof-helper-standard` and (not on Codex) `aof-judge` are added. Nothing is removed, and an overlay that removes, replaces or adds a member it cannot mean is refused at load, by name.

### Tier helpers
The judge is read-only (`Read, Grep, Glob` on Claude Code, every other tool denied on OpenCode), the standard helper can edit and run, and each helper takes its model from `work.agents.models` under its own name, a key that validate accepts only at version 2.

### Agent mode default
An unset `work.agents.mode` resolves to solo at version 1 and orchestrated at version 2, and an explicit mode always wins.

### Version 2 lifecycle texts
The four version 2 commands start no role agent, point at the guides that now hold what the role briefs carried, keep version 1 continue's gates, bounds and regions, and carry milestone 222's code review: `verify` takes `--skip-code-review`, `review` has the `<loop_owned>` reviewer region and moves with `--reviewed`, and `continue` leaves the story `in-progress` under `AOF_LOOP_CODE_REVIEW=1`.

- **Hand-kept parity** — the version 2 texts are a second copy of the version 1 texts, and only the needles in `packages/core/test/prompt-version.suite.mjs` hold them together (RETROSPECTIVE R1).

## Gaps

### Practice prose at version 2
- **Status:** open
- **Discharge condition:** 225/01 ships version-scoped practice fragments in version 2 command slots.
Practice fragments still target the role briefs, which a version 2 session does not read.

### Helper tool grants under the frozen set
- **Status:** open
- **Discharge condition:** 225/03 compiles a version 2 frozen-set overlay that scopes the three helpers.
The helpers' tool grants are held by their frontmatter and a test, not by the frozen set.

### Codex version 2 lifecycle text
- **Status:** open
- **Discharge condition:** milestone 227 (`codex-prompt-v2`) renders version 2 lifecycle text for Codex.
Codex renders the version 1 lifecycle commands at version 2.
