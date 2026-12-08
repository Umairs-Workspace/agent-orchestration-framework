# 225/05 · Validate says which commands a role key still reaches at version 2 — example map
<!--
Drafted at refine's discovery beat, 2026-12-08. The command lists are today's, read from the bundle
rendered at version 1 and at version 2 for Claude Code (OpenCode renders the same lists). They
change when a later milestone gives another command a version 2 text, which is why the contract
derives them rather than listing them.
"Reaches" means a command or skill whose rendered text names the key: `work.agents.productOwner`
for that key, and the role agent's id for a role-keyed entry. Loop frames under `.aof/loops/` are
assets, not commands, and do not count.
-->

## R1 · At version 2, validate warns about productOwner, naming the commands version 2 took from it and the ones that still read it
- E1 · `work.agents.productOwner: "agent"`, `version: "2"`, rendered for Claude Code: a warn `agent-key-narrowed` at `work.agents.productOwner` says refine no longer reads it, and add-milestone, add-story, insert-milestone, insert-story and shatter still do [proposed]
- E2 · The same config without `version`: no `agent-key-narrowed` is reported [proposed]
- E3 · `work.agents.productOwner: "inline"` at version 2: reported exactly as E1, because the commands read the key whatever its value [proposed]
- E4 · `work.agents.mode: "solo"` with `work.agents.productOwner: "agent"` at version 2: still reported as E1, because the mode does not govern productOwner [proposed]

## R2 · At version 2, validate warns about each role-keyed model or effort entry the same way, with lists read from the render
- E5 · `work.agents.models: { "aof-architect": "opus" }` at version 2: continue and refine no longer name aof-architect, and assimilate-code and migrate still do [proposed]
- E6 · `work.agents.effort: { "aof-qa": "high" }` at version 2: continue, refine and verify no longer name aof-qa, and assimilate-code still does [proposed]
- E7 · `work.agents.models: { "aof-designer": "sonnet" }` at version 2: continue, refine and verify no longer name aof-designer, and the entry now reaches nothing [proposed]
- E8 · `work.agents.models: { "aof-security": "opus" }` at version 2: no command names aof-security, so the entry is reported as reaching nothing [proposed]
- E9 · Every command a warning names as still reaching a key is one whose version 2 rendered text names it, and every command it names as no longer reaching it names it at version 1 and not at version 2 [proposed]

## R3 · An entry version 2 did not narrow, or that no role agent carries, is not reported
- E10 · `work.agents.models: { "aof-helper-standard": "sonnet", "aof-judge": "opus" }` at version 2: nothing is reported [proposed]
- E11 · `work.agents.runtimes.codex.models: { "aof-architect": "gpt-5.6" }` at version 2 with Codex rendered: nothing is reported, because Codex's refine and continue still name aof-architect [proposed]
- E12 · `work.agents.mode: "solo"` with `work.agents.models: { "aof-architect": "opus" }` at version 2: only the existing "ignored under solo" notice, and no `agent-key-narrowed` [proposed]

## R4 · The warning never makes a config invalid
- E13 · Each config in E1 and E3 to E8: validate still reports the config valid [proposed]

## Questions
- Q1 · technical · defaulted ADR-005 · Which runtimes' render does a key's reach come from? From the runtimes the key is applied to and the project renders. `work.agents.models` and `work.agents.effort` are applied to the Claude Code and OpenCode agents only (`projectBundleResources`, `packages/core/src/work/bundle.mjs`), `work.agents.runtimes.<runtime>.*` to that runtime, and productOwner to every runtime the project renders.
- Q2 · technical · defaulted ADR-005 · Is a key whose reach version 2 did not change reported? No (E11). The ADR's purpose is the narrowing ("the four version 2 lifecycle commands no longer read the key") and the inert case. A key that reaches nothing is always reported (E8). On Claude Code and OpenCode today every role key is narrowed, so this only matters for Codex.
- Q3 · technical · defaulted 30/03 · Under solo, does a role-keyed entry get both notices? No. The solo notice already says the map is ignored, since no role agent is spawned, so naming commands it still reaches would contradict it (E12). productOwner is not governed by the mode, so it is still reported (E4).
- Q4 · technical · defaulted ADR-005 · What counts as a command? A bundle member of kind command or skill, in the text rendered for the runtime, including its runtime variant and the files rendered with it. Loop frames are assets and are not counted.
