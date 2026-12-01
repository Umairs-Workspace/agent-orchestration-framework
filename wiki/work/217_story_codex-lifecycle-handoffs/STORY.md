---
type: story
number: 217
slug: codex-lifecycle-handoffs
title: "Codex finishes unblocked refinement and supports informed product sign-off"
status: done
owner: product-owner
created: 2026-12-01
updated: 2026-12-01
schema: 1
aofVersion: 0.1.0
reads: [.agents/skills/aof-add-task/SKILL.md, .agents/skills/aof-refine/SKILL.md, .agents/skills/aof-refine/procedure.md, .agents/skills/aof-verify/SKILL.md, .agents/skills/aof-verify/procedure.md, .aof/aof.apply-journal.json, .aof/aof.lock.json, .codex/agents/aof-qa.toml, packages/acd/assets/manifest.json, packages/acd/assets/variants/codex/workflow.md, packages/core/test/bundle-runtime-variants.suite.mjs, test/golden/baselines/work-init/all-practices/project/.agents/skills/aof-refine/SKILL.md.golden, test/golden/baselines/work-init/all-practices/project/.agents/skills/aof-refine/procedure.md.golden, test/golden/baselines/work-init/all-practices/project/.codex/agents/aof-qa.toml.golden, test/golden/baselines/work-init/default/project/.agents/skills/aof-add-task/SKILL.md.golden, test/golden/baselines/work-init/default/project/.agents/skills/aof-refine/SKILL.md.golden, test/golden/baselines/work-init/default/project/.agents/skills/aof-refine/procedure.md.golden, test/golden/baselines/work-init/default/project/.agents/skills/aof-verify/SKILL.md.golden, test/golden/baselines/work-init/default/project/.agents/skills/aof-verify/procedure.md.golden, test/golden/baselines/work-init/default/project/.codex/agents/aof-qa.toml.golden, wiki/prompt-audit.md, packages/contracts/src/operator-profile.mjs]
files: [.agents/skills/aof-add-task/SKILL.md, .agents/skills/aof-refine/SKILL.md, .agents/skills/aof-refine/procedure.md, .agents/skills/aof-verify/SKILL.md, .agents/skills/aof-verify/procedure.md, .aof/aof.apply-journal.json, .aof/aof.lock.json, .codex/agents/aof-qa.toml, packages/acd/assets/manifest.json, packages/acd/assets/variants/codex/workflow.md, packages/core/test/bundle-runtime-variants.suite.mjs, test/golden/baselines/work-init/all-practices/project/.agents/skills/aof-refine/SKILL.md.golden, test/golden/baselines/work-init/all-practices/project/.agents/skills/aof-refine/procedure.md.golden, test/golden/baselines/work-init/all-practices/project/.codex/agents/aof-qa.toml.golden, test/golden/baselines/work-init/default/project/.agents/skills/aof-add-task/SKILL.md.golden, test/golden/baselines/work-init/default/project/.agents/skills/aof-refine/SKILL.md.golden, test/golden/baselines/work-init/default/project/.agents/skills/aof-refine/procedure.md.golden, test/golden/baselines/work-init/default/project/.agents/skills/aof-verify/SKILL.md.golden, test/golden/baselines/work-init/default/project/.agents/skills/aof-verify/procedure.md.golden, test/golden/baselines/work-init/default/project/.codex/agents/aof-qa.toml.golden, wiki/prompt-audit.md]
---

# 217 · Codex finishes unblocked refinement and supports informed product sign-off

## User story

As a founder and engineer who makes product decisions, I want Codex to finish the work it can settle from the project record and explain unfamiliar domain questions with evidence and a recommendation, so I can make the decisions I own without having to unblock engineering or certify another person's work.

## Tasks

- [x] `tasks/00_refinement-handoffs.feature` — documented technical choices, independent contracts and pending questions.
- [x] `tasks/01_operator-sign-off.feature` — human acceptance criteria, domain research and reviewer responsibility.

## Notes

Imported from implementation commit `29256353b8df6534ae1406b8fed54fb6fd852402`, directly following `196ac09d`. The acceptance scope is the **installed Codex instructions**. The two Sijil incidents motivated the change. Live model behavior is tracked separately in the outcome.

The Codex workflow variant supplies the add-task, refine, verify and QA instructions. Six generated files changed, along with their manifest and install hashes, nine installation snapshots, a runtime-variant regression test and the replay cases in `wiki/prompt-audit.md`.

## Findings

Structural review passed. The instruction changes reside in the Codex variant, and its generated files agree with the updated snapshots. The pre-commit render comparison found every Claude and OpenCode output identical to the parent commit.

The automated checks cover the instruction text. A live replay is still needed to measure whether Codex follows it in Sijil. See `VERIFICATION.md` for coverage and `OUTCOME.md` for the replay criteria.
