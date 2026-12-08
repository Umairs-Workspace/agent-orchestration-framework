# 01 · A practice's role prose reaches a version 2 session — build plan

## Mechanism

The seam is fragment selection in `bundle-compose.mjs`. `selectFragments` already drops a fragment
not for the runtime being rendered (`isFor`). Add the version beside it, in the same shape:
`isForVersion(fragment, promptVersion)`, true when `promptVersions` is absent or names the version.
`composeResources` in `bundle.mjs` passes `descriptor.promptVersion ?? 1`, which
`applyPromptVersion` already stamps.

Load-time faults follow 198/ADR-001's `runtimesListFaults`: a `promptVersionsListFaults` runs on
every fragment at every version, before body faults. Body and slot faults then run only for the
fragments that are for the version being loaded, because a twin's slot is judged against the
version 2 text, which a version 1 load does not hold. So a broken twin is caught only by a version 2
load, and FF-22501 is the control that makes one.

The twins are ordinary practice fragments in each practice's own `bundle.json`, with
`promptVersions: [2]` and `runtimes` (ADR-001 §3 as amended). The operator-aware twins use
`replaces` against the discovery twins exactly as their briefs do. Write each twin for the session
("this session drafts…", not "you, the product owner…"), and leave out what the discovery beat
already says.

`practice-brief-only` joins `practice-no-effect` in `practiceRenderFindings`. The facts gain
`promptVersion` (from `promptVersionFromConfig` on the project's own config, the read the lane
already makes) and, per practice, its brief fragments and version-2-only fragments with their
runtimes. The judgement stays pure.

## Verification step

Run `aof work init` into a temp project (with `AOF_GLOBAL_HOME` isolated) whose config sets
`"version": "2"`, `work.examples.enabled`, `work.examples.operatorAware` and
`work.ui.designSystem.enabled`. Read `.claude/commands/aof/refine.md` and find each twin's sentences
at its step. Then do the same at `"version": "1"` and diff against a render from `HEAD`. It must be
empty. A non-empty diff means version 1 selection can see a twin. A missing twin at version 2 means
the version is not reaching `selectFragments`.

## Out of scope

- Codex bodies for the twins. They belong to `codex-prompt-v2`, so twins name no `codex`.
- Making guides composable. ADR-001 rejected it.
- Editing any version 1 fragment, brief or command source.
- 225/03's frozen-set overlay, which also writes `bundle.mjs`. Build after or before 03, never
  beside it.

## Known traps

- `acd-runtime-scoped-prose` treats every fragment with `runtimes` as scoped and loads at version 1.
  It will fail on the first twin until it loads each fragment at a version it is for.
- `practiceRuntimes` unions every fragment's runtimes. Twins stay within their brief's runtimes, so
  the union is unchanged, but a twin given `opencode` for design-system would make an OpenCode-only
  version 1 project lose its `practice-no-effect` warning. Task 01 pins it.
- The `all-practices` golden profile renders version 1 with every practice on, so a twin leaking into
  version 1 turns it red. Nothing golden renders version 2 with practices on, so a broken twin at
  version 2 is caught only by FF-22501 and task 01's render scenarios. Do not re-bless a golden to
  make a version 1 diff pass: any version 1 diff is the defect.
