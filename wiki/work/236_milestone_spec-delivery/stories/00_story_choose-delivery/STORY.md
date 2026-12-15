---
type: story
number: 00
slug: choose-delivery
title: "Pin a delivery method when creating a milestone"
parent: 236
status: in-progress
owner: product-owner
created: 2026-12-14
updated: 2026-12-15
schema: 1
aofVersion: 0.1.0
adrs: [ADR-001]
depends: []
reads: [wiki/work/236_milestone_spec-delivery/SPEC.md, wiki/work/236_milestone_spec-delivery/SECURITY.md, wiki/work/236_milestone_spec-delivery/ARCHITECTURE.md#adr-001-resolve-delivery-at-creation, packages/work/src/identity.mjs, packages/work/src/records.mjs, packages/work/src/store/work-item-store.mjs, packages/work/src/promote/promotion.mjs, packages/core/src/application/bindings/commands/insert-shared.mjs, test/arch/work/acd-intake-write-side-only.test.mjs, test/arch/work/acd-one-mint.test.mjs, wiki/planning/spec-delivery.md, packages/contracts/src/delivery.mjs, packages/contracts/package.json, packages/core/src/application/bindings/work/init.mjs, packages/core/src/application/bindings/config-inspect.mjs, schemas/aof.schema.json, packages/work/src/commands/insert-milestone.mjs, packages/work/src/commands/promote.mjs, packages/work/src/insertion/scaffold.mjs, packages/work/src/validation.mjs, packages/acd/assets/commands/add-milestone.md, packages/acd/assets/commands/insert-milestone.md, packages/acd/assets/templates/milestone/SPEC.md, packages/acd/assets/manifest.json, test/work/work-init-config.test.mjs, test/work/work-add-in-stream.test.mjs, test/work/stream/work-promote-mints-the-number.test.mjs, test/work/stream/work-insert-top-level-places.test.mjs, packages/work/test/validation.test.mjs, test/arch/work/acd-delivery-resolution.test.mjs, test/arch/work/index.mjs, test/golden/work-init.test.mjs, packages/core/test/work-init.suite.mjs, packages/core/src/application/bindings/commands/project-init.mjs, packages/core/src/application/bindings/workspace-writer.mjs, packages/acd/assets/variants/codex/workflow.md, packages/core/test/bundle-runtime-variants.suite.mjs, test/golden/project-init.test.mjs, test/bundle/yarn-installation.test.mjs, packages/work/src/commands/assess.mjs, test/work/plan/work-assess.test.mjs, scripts/generate-bundle-manifest.mjs, test/support/work-insert-fixture.mjs, packages/work/src/store/file-placement.mjs, packages/work/src/store/file-store.mjs, packages/core/src/application/bindings/spine/face.mjs, packages/work-loop/src/commands/start.mjs]
files: [packages/contracts/src/delivery.mjs, packages/contracts/package.json, packages/core/src/application/bindings/work/init.mjs, packages/core/src/application/bindings/config-inspect.mjs, schemas/aof.schema.json, packages/work/src/commands/insert-milestone.mjs, packages/work/src/commands/promote.mjs, packages/work/src/insertion/scaffold.mjs, packages/work/src/validation.mjs, packages/acd/assets/commands/add-milestone.md, packages/acd/assets/commands/insert-milestone.md, packages/acd/assets/templates/milestone/SPEC.md, packages/acd/assets/manifest.json, test/work/work-init-config.test.mjs, test/work/work-add-in-stream.test.mjs, test/work/stream/work-promote-mints-the-number.test.mjs, test/work/stream/work-insert-top-level-places.test.mjs, packages/work/test/validation.test.mjs, test/arch/work/acd-delivery-resolution.test.mjs, test/arch/work/index.mjs, test/golden/work-init.test.mjs, packages/core/test/work-init.suite.mjs, .agents/skills/aof-add-milestone/SKILL.md, .agents/skills/aof-add-milestone/agents/openai.yaml, .agents/skills/aof-insert-milestone/SKILL.md, .agents/skills/aof-insert-milestone/agents/openai.yaml, .aof/templates/work/milestone/AOF.md, .aof/templates/work/milestone/ARCHITECTURE.md, .aof/templates/work/milestone/COMPLIANCE.md, .aof/templates/work/milestone/DECISIONS.md, .aof/templates/work/milestone/DESIGN.md, .aof/templates/work/milestone/RESEARCH.md, .aof/templates/work/milestone/SECURITY.md, .aof/templates/work/milestone/SPEC.md, .aof/templates/work/milestone/STATE.md, .aof/templates/work/milestone/UAT.md, .aof/templates/work/milestone/VERIFICATION.md, .claude/commands/aof/add-milestone.md, .claude/commands/aof/insert-milestone.md, .opencode/commands/aof/add-milestone.md, .opencode/commands/aof/insert-milestone.md, packages/core/src/application/bindings/commands/project-init.mjs, packages/core/src/application/bindings/workspace-writer.mjs, packages/acd/assets/variants/codex/workflow.md, packages/core/test/bundle-runtime-variants.suite.mjs, test/golden/project-init.test.mjs, test/bundle/yarn-installation.test.mjs, packages/work/src/commands/assess.mjs, test/work/plan/work-assess.test.mjs, test/golden/baselines/project-init/after-work-init/project/.aof/aof.config.json.golden, test/golden/baselines/project-init/empty/project/.aof/aof.config.json.golden, test/golden/baselines/project-init/global/project/.aof/aof.config.json.golden, test/golden/baselines/work-init/default/project/.agents/skills/aof-add-milestone/SKILL.md.golden, test/golden/baselines/work-init/default/project/.agents/skills/aof-insert-milestone/SKILL.md.golden, test/golden/baselines/work-init/default/project/.aof/templates/work/milestone/SPEC.md.golden, test/golden/baselines/work-init/default/project/.claude/commands/aof/add-milestone.md.golden, test/golden/baselines/work-init/default/project/.claude/commands/aof/insert-milestone.md.golden, test/golden/baselines/work-init/default/project/.opencode/commands/aof/add-milestone.md.golden, test/golden/baselines/work-init/default/project/.opencode/commands/aof/insert-milestone.md.golden, test/golden/baselines/work-stream-place/insert-milestone/project/stream/files/11_milestone_grove/SPEC.md.golden]
---
# 236/00 · Pin a delivery method when creating a milestone

## User story

As a project owner, I want a default and an explicit override so that scheduling a sensitive item never changes how the rest of my project works.

## Tasks

- [ ] `tasks/00_project-default.feature` — Initialise safely across fresh and existing projects.
- [ ] `tasks/01_recorded-method.feature` — Preserve explicit choices through intake and promotion.

## Notes

Expose the same choice for backlog, immediate and positioned intake. Keep historical records and explicit non-milestone commands stable. Security review covers malformed values and conflicting records.
