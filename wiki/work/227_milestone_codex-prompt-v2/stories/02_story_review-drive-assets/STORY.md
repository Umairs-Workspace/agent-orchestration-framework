---
type: story
number: 02
slug: review-drive-assets
title: "The loop reviews a Codex build with the assets it installed"
parent: 227
status: done
owner: product-owner
created: 2026-12-08
updated: 2026-12-09
schema: 1
aofVersion: 0.1.0
adrs: [ADR-001, ADR-002, ADR-004]
reads: [packages/work-loop/src/review-result.mjs, wiki/work/227_milestone_codex-prompt-v2/ARCHITECTURE.md#adr-001-select-four-native-skills-through-the-version-2-overlay, wiki/work/227_milestone_codex-prompt-v2/ARCHITECTURE.md#adr-002-keep-interactive-and-independent-reviews-distinguishable, wiki/work/227_milestone_codex-prompt-v2/ARCHITECTURE.md#adr-004-preflight-the-installed-review-assets-for-the-selected-version, wiki/work/227_milestone_codex-prompt-v2/RESEARCH.md, packages/contracts/src/agent-mode.mjs, packages/execution/src/codex-app-server.mjs, packages/execution/src/runtime-selection.mjs, packages/execution/test/codex-app-server.suite.mjs, packages/acd/assets/v2/commands/review.md, packages/acd/assets/v2/guides/reporting-bar.md, packages/acd/assets/v2/guides/structural-review.md, packages/acd/assets/v2/guides/behavioural-review.md, packages/core/src/application/bindings/commands/drive.mjs, packages/work-loop/src/commands/runtime-assets.mjs, packages/work-loop/src/commands/runtime-invocation.mjs, packages/work-loop/src/commands/drive.mjs, packages/work-loop/test/runtime/phases.suite.mjs, test/loop/review-stays-cold.test.mjs]
files: [packages/work-loop/src/commands/runtime-assets.mjs, packages/work-loop/src/commands/runtime-invocation.mjs, packages/work-loop/src/commands/drive.mjs, packages/work-loop/test/runtime/phases.suite.mjs, test/loop/review-stays-cold.test.mjs, test/bundle/yarn-installation.test.mjs]
---
# 02 · The loop reviews a Codex build with the assets it installed

## User story

As an operator driving Codex through the loop, I want an independent review to use the installed version’s review procedure and lenses, so the verdict applies to the captured build under the workflow I selected.

## Tasks

- [x] [00 · Check the active review installation](tasks/00_check-the-active-review-installation.feature)
- [x] [01 · Launch and settle the review](tasks/01_launch-and-settle-the-review.feature)
- [x] [02 · Reject incomplete review evidence](tasks/02_reject-incomplete-review-evidence.feature)

## Notes

Exercise both the loop preflight and the drive in its own checkout, including a direct review. A complete v2 install with QA removed can review. A leftover v1 QA file cannot mask a missing v2 guide or stale procedure. Inspect the launched input and model selection as well as the refusal path, before spending a run. Verify fresh review context, report identities, edit detection and the existing v1 QA path. Driver fixtures use the agreed v2 marker and asset paths. The final manual check runs a real reviewed story against an installed v2 checkout.

## Accept decision

Accepted on 2026-12-09. The installed loop produced a separate review thread and a matching clean report. Its captured implementation diff matched the committed build. See the milestone verification record.
