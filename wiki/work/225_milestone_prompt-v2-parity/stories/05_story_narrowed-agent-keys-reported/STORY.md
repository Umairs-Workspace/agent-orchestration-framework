---
type: story
number: 05
slug: narrowed-agent-keys-reported
title: "Validate says which commands a role key still reaches at version 2"
parent: 225
status: done
adrs: [ADR-005]
owner: product-owner
created: 2026-12-08
updated: 2026-12-08
schema: 1
aofVersion: 0.1.0
reads: [wiki/work/225_milestone_prompt-v2-parity/ARCHITECTURE.md#adr-005-a-role-steering-key-is-reported-by-what-it-no-longer-reaches-derived-from-the-version-2-render, packages/core/src/application/bindings/config-inspect.mjs, packages/core/src/work/bundle.mjs, packages/contracts/src/agent-mode.mjs, packages/execution/src/runtime-selection.mjs, packages/acd/assets/v2/bundle.json, packages/acd/assets/commands/shatter.md, packages/acd/assets/commands/add-milestone.md, packages/core/test/prompt-version.suite.mjs, packages/core/test/agent-model-solo-inert.suite.mjs]
files: [packages/core/src/application/bindings/config-inspect.mjs, packages/core/test/prompt-version.suite.mjs]
---
# 05 · Validate says which commands a role key still reaches at version 2

## User story

As an operator who opts a project into version 2, I want `aof project validate` to tell me when
`work.agents.productOwner` or a role-keyed model or effort entry no longer reaches the lifecycle
commands, and which commands it still steers, so that I am not left believing a setting still applies
to `refine`, and I do not remove one that `shatter` still reads.

## Tasks

- [x] [00 · Validate warns about a role-steering key version 2 narrowed, and names what it still reaches](tasks/00_validate-warns-a-narrowed-key.feature)
- [x] [01 · A key version 2 did not narrow stays quiet](tasks/01_unnarrowed-keys-stay-quiet.feature)

## Notes

- ADR-005 corrects the SPEC's premise. At version 2 these keys are narrowed, not inert, because five
  version 1 commands still read `productOwner` and still spawn role agents. The report names what the
  key still reaches, derived from the version 2 render, never from a hand list.
- Reads `bundle.mjs` and writes nothing in it. Shares no written file with any sibling story.
- Contract, 2026-12-08: the example map (`EXAMPLES.md`) had no business question left once the record
  was read. Four technical defaults are recorded there: a key's reach comes from the runtimes it is
  applied to (`work.agents.models` and `effort` reach only the Claude Code and OpenCode agents); a key
  version 2 did not narrow is not reported unless it reaches nothing; under solo a role entry keeps
  only the existing "ignored under solo" notice; and only commands and skills count, not loop frames.
- Measured at Contract, by rendering the bundle at both versions: on Claude Code every role key is
  narrowed today (`aof-designer`, `aof-security` and `aof-compliance` reach nothing at version 2), and
  Codex's lifecycle text still names the role agents, so no Codex entry is reported yet.

## Accept decision

**Accepted 2026-12-08 by `aof:verify 225`.** Every `@executable` scenario is green in `prompt-version` and `config-inspect`. The `@manual` scenario was run at verify in a scratch version 2 project: each warning names its key, what version 2 took from it and what it still reaches, and says `shatter` still reads `productOwner`. The recorded Important (runtimes read from the config, not the lock) is stated as an assumption in `OUTCOME.md`. Lesson R1 in `RETROSPECTIVE.md`. `aof work validate 225` PASS, `aof:validate 225` PASS; `aof work doctor 225` reports no `control-unresolved`. No code review was owed: `work.agents.codeReview` is not set, and no loop run built the change with code review on.
