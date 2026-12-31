---
type: chore
number:
slug: architecture-controls-pass-again
title: "The architecture controls pass again"
status: not-started
owner: developer
created: 2026-12-28
updated: 2026-12-28
depends: []
schema: 1
aofVersion: 0.1.0
---
# The architecture controls pass again

## Intent

28 `test/arch` cases fail, in 23 files, on a clean copy of `c1ef8441`. While they do, a new failure is hard
to see, and no item can truthfully say the controls pass. Clear each one by fixing the code, or by updating
the control where the change was deliberate.

## Definition of Done

Each file below passes. For every one, the commit says whether the code or the control was wrong. A ceiling,
baseline or list is raised only with its reason beside it.

Code that breaks a rule, or a rule that needs a new exception:

- [ ] `audit/acd-no-new-silent-catch`: silent catches in cloud, core harness, knowledge, mesh desktop and
      guardrails effectiveness modules.
- [ ] `diagrams/acd-diagram-layout-single-home`: four modules build an `execution/` path themselves.
- [ ] `examples/acd-example-answer-one-reader`: `packages/core/src/harness/history.mjs` also reads `toolUseResult`.
- [ ] `loop/acd-legacy-run-values-one-home`: `packages/core/src/application/session-cleanup.mjs` spells the old
      phase name (new since `81bea051`).
- [ ] `memory/acd-recall-ledger-consumers`: `guardrails/evaluation-packet.mjs` reads the ledger undeclared.
- [ ] `session/acd-attribution-is-captured-or-absent`: more than one module names the sessions partition.
- [ ] `work/acd-next-walkers-exclude-archived`: `guardrails/inventory.mjs` reads `.archived`.
- [ ] `work/acd-phase-brief-bounded-in-writer`: a second ceiling literal in `effectiveness/decisions.mjs`.
- [ ] `work/acd-record-doc-map-one-home`: a second type-to-record-doc map.
- [ ] `work/acd-work-item-store-boundary`: guardrails and decision-challenge modules cross the store boundary.
- [ ] `work/acd-work-root-one-enumerator`: `packages/agent-gateway/src/codex-app-server.mjs` names a work root as
      a literal (new since `81bea051`).
- [ ] `audit/acd-comment-stripper-order`: the comment stripper in `test/work/lifecycle/guidance-brief.test.mjs`.
- [ ] `command/acd-bundle-runtime-variants`: the Codex copy of `aof-generate-goal` names Claude commands.
      (`aof-start` did too, from chore 254, and was fixed when 254 was verified.)
- [ ] `command/acd-registry-cites-never-explains`: a `command-core.mjs` entry without its citation.

Counts, inventories and source patterns that no longer match the code:

- [ ] `command/acd-cli-entry-executes`: `aof work find` loads 738 modules, and the ceiling is 727.
- [ ] `testing/acd-source-directory-budget` (6 cases): `packages/work/src/guardrails` holds 11 files, and the
      budget is 10.
- [ ] `session/acd-session-driver-mesh-blind`: the driver's reach counts.
- [ ] `work/acd-number-null-safe`: the inventory of files that parse `.number`.
- [ ] `work/acd-work-command-cli-bijection`: `work approve` is missing from the map.
- [ ] `loop/acd-cap-exhaustion-returns-to-the-plan`: the step cap's source pattern.
- [ ] `loop/acd-day-one-supervision-complete`: a cited line number that has moved.
- [ ] `assignment/acd-worker-driver-no-headless-print`: the start-to-close timer's source pattern.

Cause not yet known:

- [ ] `work/acd-doctor-strict-exit`: a clean fixture exits 1 under `--strict`.

And:

- [ ] Every `test/arch` file passes on a clean copy of the commit that closes this chore.
- [ ] `aof work validate` passes for this chore.

## Notes

Found while closing chore 249. 26 of the cases already failed at `ca698989`, before that chore, and two came
after it. The one-line causes come from each control's failure message, and none has been investigated.
