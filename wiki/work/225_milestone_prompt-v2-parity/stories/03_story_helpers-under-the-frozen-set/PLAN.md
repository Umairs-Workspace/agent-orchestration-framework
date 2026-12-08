# 03 · The frozen set protects the version 2 helpers' tool grants — build plan

## Mechanism

The seam is the one line in `loadBundle` that compiles the frozen set:
`compileFrozenSet(bundledFrozenSet())`. At version 2 it compiles the base merged with an overlay
instead; at version 1 it is that exact call, so `applyFrozenAgentScopes` and everything after it
are untouched.

1. **The overlay file.** `packages/acd/assets/v2/frozen-set.jsonc`, named on the contribution as
   `frozenSetOverlay` beside `promptOverlay`. Keep the base's shape so a reviewer reads both the
   same way: a `members` list whose entries carry only an `id` and `rule.agents`. It grants
   `aof-helper-light` and `aof-helper-standard` under `locked-contract` and `aof-judge` under
   `litmus`, each copied from the agent's own frontmatter, in the same order (task 00's
   transcription case checks it).
2. **The merge.** A pure function in `frozen-set.mjs` beside `compileFrozenSet`, taking the base
   declaration and the overlay and returning a merged declaration, or throwing a `FrozenSetError`
   coded `frozen-set-overlay-invalid` that names the overlay file and the offending id, key or
   agent. It refuses before it returns anything, so nothing is half-applied. The merged
   declaration then goes through the ordinary `compileFrozenSet`, and the grant lists are validated
   there by the existing `stringArray` check, but the empty-list row expects the overlay code, so
   check it in the merge too.
3. **The read.** `loadBundle` reads the overlay only when `descriptor.promptVersion === 2` (the
   stamp `applyPromptVersion` leaves). Give it a `readFrozenOverlay` seam beside `readOverlay`, so
   a test hands in a broken overlay without touching the package. A parse failure is the overlay
   code, naming the file.
4. **Nothing else reads the overlay.** `bundledFrozenSet()` and `readFrozenSet()` stay as they are:
   the acceptor criterion, the worker launch and the settings merge go on reading the base.

FF-22502 lands here, at the path the register names, registered in `test/arch/bundle/index.mjs`.
Clear its `pending` token in `ARCHITECTURE.md` once it is green, and write its red probes (drop a
helper from the overlay; add `Edit` to the judge's grant) in `VERIFICATION.md`.

## Verification step

Render a version 2 project and a version 1 project into two temporary directories (the
`rendered()` helper in `prompt-version.suite.mjs` is the pattern). Diff them: `.aof/frozen-set.jsonc`
must be identical, and the three helper files must carry the tool lines they carried before the
build. Then edit `v2/agents/aof-judge.md` locally to grant `Bash`, render version 2 again, and see
`tools: Read, Grep, Glob` come out. Revert the edit.

## Out of scope

- Any edit to the shipped `frozen-set.jsonc`, and any new frozen-set member.
- The installed `.aof/frozen-set.jsonc` at version 2. It stays the base (ADR-002 §2).
- A Codex judge (`codex-prompt-v2`).

## Known traps

- The bundle membership control (in `files:`) fails on any undeclared file under the bundle
  root. Add the overlay's path to its `NON_MEMBER_FILES`, read from the contribution as
  `PROMPT_OVERLAY_FILE` is, never a literal.
- 225/01 also writes `bundle.mjs`, around fragment selection. Rebase on it before building.
- The compile already refuses an agent scoped by two members. The cross-member row in task 01
  expects the overlay's own code, so the merge must catch it first.
