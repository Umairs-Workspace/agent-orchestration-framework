---
type: story
number: 04
slug: prompt-audit-reads-helper-grants
title: "The prompt audit catches a helper told to run what it cannot"
parent: 225
status: done
adrs: [ADR-004]
owner: product-owner
created: 2026-12-08
updated: 2026-12-08
schema: 1
aofVersion: 0.1.0
reads: [wiki/work/225_milestone_prompt-v2-parity/ARCHITECTURE.md#adr-004-the-prompt-audits-role-tool-rule-reads-the-helpers-grants-at-version-2, packages/work/src/audit/prompt-layer.mjs, packages/work/src/commands/audit.mjs, packages/core/src/application/bindings/work-audit/prompt-layer.mjs, packages/core/src/application/bindings/commands/audit.mjs, packages/contracts/src/agent-mode.mjs, packages/core/src/adapters.mjs, packages/core/src/work/bundle.mjs, packages/acd/assets/v2/bundle.json, packages/acd/assets/v2/agents/aof-judge.md, packages/acd/assets/v2/agents/aof-helper-light.md, packages/acd/assets/v2/agents/aof-helper-standard.md, packages/work/test/audit.test.mjs, test/work/gate/work-audit-prompt-layer.test.mjs, test/audit/audit-command.test.mjs, test/arch/bundle/acd-capability-gap-cites-a-code-span.test.mjs, wiki/work/TESTING.md]
files: [packages/work/src/audit/prompt-layer.mjs, packages/work/src/commands/audit.mjs, test/work/gate/work-audit-prompt-layer.test.mjs, test/audit/audit-command.test.mjs, test/arch/bundle/acd-capability-gap-cites-a-code-span.test.mjs]
---
# 04 · The prompt audit catches a helper told to run what it cannot

## User story

As a maintainer of the version 2 prompts, I want `aof work audit` to flag an instruction that tells
the judge or a build helper to run a program its grant does not include, so that a step the helper
cannot perform shows up in the audit and is not skipped silently in a real run.

## Tasks

- [x] [00 · The judge and the build helpers are in the prompt audit's role map](tasks/00_the-helpers-are-in-the-role-map.feature)
- [x] [01 · The audit reads an OpenCode agent's grant from its permission block](tasks/01_an-opencode-grant-is-read-from-its-permission-block.feature)
- [x] [02 · At version 2 the audit routes the helpers by the project's resolved mode](tasks/02_helpers-route-by-the-resolved-mode.feature)

## Notes

- ADR-004 decides the map entries and the routing rule. The example map is not applicable.
- **Measured at Contract (2026-12-08), and the reason task 01 exists.** A probe rendered this bundle
  at both versions and ran the prompt layer with the three helper rows added. The new rows find
  nothing in PR #31's version 2 text: no command bolds "judge", "light helper" or "standard helper"
  in a clause ordering a run, and the judge's own document orders no run. So no version 2 text is
  added to `files:`.
  The probe also found that the audit reads an OpenCode agent's grant as empty. The OpenCode
  rendering (`renderOpenCodeAgent`, `packages/core/src/adapters.mjs`) writes a `permission:` block
  and no `tools:` key, and the audit's frontmatter reader takes only unindented scalar keys. At
  version 1 that gives six false warnings on `.opencode/agents/aof-architect.md`, whose block allows
  `bash`. At version 2 it gives three more, on both build helpers' OpenCode documents. ADR-004 §3
  routes the helpers as agents at version 2 orchestrated, which is also what an unset mode resolves
  to at version 2 (`AGENT_MODE_DEFAULT_V2`), so those three would be **errors** on every default
  version 2 project that installs OpenCode. ADR-004 §2 already says the grant is read from the
  helper's installed rendering per runtime (77/ADR-003 §5). Reading the OpenCode block is that rule
  done correctly, so it is ratified here, in this Contract, and not as a new ADR.
- Technical defaults taken here:
  - The OpenCode grant: an agent's own `bash` entry decides, else its `"*"` entry, else it is not
    granted. A document with neither `permission:` nor `tools:` grants nothing, as 77's pinned case
    says of a Claude Code document. Both runtimes actually grant every tool when no grant is
    declared. That is 77's choice, which no bundle agent reaches, and this story leaves it alone.
  - "Resolved mode" is `agentModeFromConfig` (`packages/contracts/src/agent-mode.mjs`), the one
    resolver every command shares, so an unset or unknown mode at version 2 is `orchestrated`.
  - A clause that forbids a run ("never run `aof work run-start`") is still read as an order. With
    task 01 in place it reports nothing in the shipped text, because both helpers are granted Bash.
    It is a known blind spot of rule one, recorded here and not changed.
- `packages/work/test/audit.test.mjs` was in `files:`. It is a native `node:test` file the
  registered runner never sees, so the cases go in the registered suites that already pin this rule
  (`test/work/gate/work-audit-prompt-layer.test.mjs` pins the map at eight rows,
  `test/audit/audit-command.test.mjs` pins the routing). `acd-capability-gap-cites-a-code-span` is
  declared too, in case the helper list the routing needs has to live beside `ROLE_WORDS`.
- Shares no file with any sibling story, so it can be built in parallel.

## Accept decision

**Accepted 2026-12-08 by `aof:verify 225`.** Every `@executable` scenario is green in `work-audit-prompt-layer` and `audit-command`. No `@manual` or `@uat` scenario. Its PLAN.md restated two declared paths (F-04, fixed). Outcome in `OUTCOME.md`, lessons R1 and R2 in `RETROSPECTIVE.md`. `aof work validate 225` PASS, `aof:validate 225` PASS; `aof work doctor 225` reports no `control-unresolved`. No code review was owed: `work.agents.codeReview` is not set, and no loop run built the change with code review on.
