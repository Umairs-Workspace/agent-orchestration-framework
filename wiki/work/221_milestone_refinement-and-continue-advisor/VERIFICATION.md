---
doc: verification
---
# 221 · Verification

## Fitness functions

| id | enforced by | result | red probe |
| --- | --- | --- | --- |
| FF-22101 | `test/arch/session/acd-session-driver-single-home.test.mjs` | GREEN (13 cases) | Appended `export const rogueAdvisorArgs = (model) => ["--advisor", model];` to `packages/work-loop/src/commands/drive.mjs`. FF-22101 went red with "no other module builds --advisor", naming `packages/work-loop/src/commands/drive.mjs builds --advisor`. FF-7005 caught the same token. With the file restored, all 13 cases passed. |
| FF-22102 | `test/arch/command/acd-bundle-runtime-variants.test.mjs` | GREEN (4 cases) | Appended "When a finding is ambiguous, run aof work advise --show --json." to `packages/acd/assets/commands/verify.md`. Both FF-22102 cases went red, naming `.claude/commands/aof/verify.md: carries a consult directive` and `.opencode/commands/aof/verify.md: carries a consult directive`. With the file restored, all 4 cases passed. |

## Verification evidence

### Focused suite (operator: sign-off testing is focused; the whole tree is not run)

The run used a detached worktree at `d1fb7849`, soft-reset so that 221's 77 files read as its
change set. `aof test --suggest` listed 122 suites for those files. I dropped 43 that only named
`README.md`, `.aof/aof.lock.json` or the apply journal. I added the changed
`test/loop/drive-command-phase-drivers.test.mjs`, `test/loop/autonomous-shell-out-prompt.test.mjs`,
`test/bundle/yarn-installation.test.mjs`, and every control under `test/arch/{session,command,bundle,practices}`.
The selection came to 170 suites, run as `aof test <170> --reason "…"` with an isolated `AOF_GLOBAL_HOME`.

- 12 cases failed in 3 files:
  - 11 cases in `test/bundle/asset-base-seam.test.mjs` and `test/bundle/core-workspace.test.mjs`
    failed with `ENOENT … apps/ui/dist`. The worktree had no UI build. After cloning `apps/ui/dist`
    into it, both files passed, 11 cases each.
  - FF-16004 (`test/arch/command/acd-cli-entry-executes.test.mjs`) failed with 771 modules against
    a ceiling of 770. It is red at the same count at the parent `02670ef1` and at 220's `f3b36dc7`,
    and green at `528e6f77`. 221 did not cause it. See F-02. It is green after the fix (10 cases).
- Native `node:test` files: `packages/execution/test/driver.test.mjs` and
  `packages/core/test/application.test.mjs` (catalog count) passed, 8 tests.
- Story 01 names `test/session/agent-session-driver-runtime-dispatch.test.mjs`, which 221 did not
  change. It passed, 10 cases.
- 221 added the new asset directory `fragments/advisor/`. These arch controls read fragments, directory
  budgets, suite registration or the command bijection, and all passed (38 cases):
  `acd-examples-off-is-today`, `acd-source-directory-budget`, `acd-test-suite-registration`,
  `acd-work-command-cli-bijection`, `acd-work-command-route-coverage` and `acd-recall-pick-launch`.

Deliberately excluded: the whole tree (`aof work regression-gate 221`), by operator direction.
221's change is limited to the advise verb, the session launch seam, the drive door, and
fragment-composed procedure prose. The importer and path scan above bounds what those files reach.

### Live consultation (221/02 task 02, `@manual`)

Each cell ran in its own disposable project, rendered by `aof work init --runtime claude,codex`
from `d1fb7849`. Each config held only `work.agents.advisor`: Claude `claude-opus-5-5`, or Codex
`gpt-5.6-sol`, both at effort `low`. Each project was seeded with one material decision. The parent
ran headless at that decision with the installed phase procedure:
- Claude parents ran `claude -p` with `claude-sonnet-5-5`, plus `--advisor claude-opus-5-5` when the
  advisor was Claude.
- Codex parents ran `codex exec --approve-for-me`, the workspace-write sandbox with automatic review
  that aof's own Codex sessions use.

The seeded decisions:
- refine: which story owns "Download the report";
- continue: a contract ordering by a posting date the data does not carry.

Every parent recorded its checked sources and either a decision or the exact open question in `DECISIONS.md`.

| example | phase · parent → advisor | session | route witnessed | outcome |
| --- | --- | --- | --- | --- |
| E8 | refine · Claude → Claude | `13f5ad23-e336-4578-a388-94647b7edd9a` | one native `advisor` call (`advisor_tool_result`); no `aof work advise` run | `supported`; story 02 owns it |
| 1 | continue · Claude → Claude | `612a357b-a3c9-488f-b4e8-db77d360b71e` | one native `advisor` call | `operator`; open question recorded |
| 2 | refine · Claude → Codex | `883f12df-ec31-403f-9724-27d6b3bce383` | `--show` → `configured`/`one-shot`, then one `aof work advise --json` | `operator`; open question recorded |
| 3 | continue · Claude → Codex | `8601f505-caa2-44be-965a-aebdce77a648` | one Codex one-shot | `operator`; open question recorded |
| 4 | refine · Codex → Claude | `01a24cff-b178-7a02-8a06-a4302f99047c` | one Claude one-shot, escalated after automatic review allowed it | `operator`; open question recorded |
| 5 | continue · Codex → Claude | `01a24cff-b178-72e3-b065-50f6c0c646c3` | one Claude one-shot, run inside the sandbox (no escalation requested) | `failed` after 972 ms; parent continued and recorded the open question (F-01) |
| 5 (re-run) | continue · Codex → Claude | `01a24d08-04fe-7932-b6d5-f951f7001eb0` | escalation requested and refused by automatic review | no advice; parent continued and recorded the open question (F-01) |
| 6 | refine · Codex → Codex | `01a24cff-b178-7db2-a20d-1f62809e167b` | one Codex one-shot, escalated | `operator`; open question recorded |
| 7 | continue · Codex → Codex | `01a24cff-b178-7111-9773-1636b2a5115a` | escalation requested and refused by automatic review | no advice; parent continued (F-01) |
| 7 (re-run) | continue · Codex → Codex | `01a24d08-04fc-7b51-a6b5-ea03421a6006` | one Codex one-shot, escalated | `supported`; checked against the scenario, data and ADR |

verifies → `stories/02_story_consult-during-refine-and-continue/tasks/02_live-matrix.feature`
(E8 and all seven outline rows). Row 5 meets the letter of its Then: one Claude one-shot was
consulted, and the checked source and open question were recorded. It returned no advice, though,
and the same route is witnessed answering in row 4. Every Codex-parent miss (3 of 6 attempts) happened at the host's
sandbox or its automatic review, and each parent fell back as ADR-003 and the research's
"need not request a permission change" consequence direct.

The Codex parents ran with the Codex VS Code extension's current binary (26.1201.41126) on PATH,
because `~/.local/bin/codex` still points at a removed extension build (26.1120.50957).

## Findings

| id | observed | type | severity | triage | routed-to | status |
| --- | --- | --- | --- | --- | --- | --- |
| F-01 | Codex parents got an answer from their advisor in 3 of 6 live attempts (rows 4, 6 and 7's re-run). The three misses: row 5's parent did not request escalation, so the Claude child ran inside the seatbelt sandbox and failed in 972 ms; row 5's re-run and row 7 requested escalation, and Codex automatic review refused it as sending non-public project data to a model. `fragments/advisor/refine.codex.md` and `continue.codex.md` say nothing about the sandbox, so whether to escalate is left to the model. | enhancement | medium | Non-blocker. Every miss fell back as designed (ADR-003; RESEARCH.md: "The parent need not request a permission change"). Grants belong to the host's review, and aof never widens the sandbox (`codex-app-server.mjs`). The fix: the Codex fragments say that the one-shot must leave the sandbox, have the parent request that once with a justification naming the advisor the operator configured in `work.agents.advisor`, and treat a refusal as the end of the attempt. Recall found m201/F-04: the same seatbelt mechanism (keychain and network denied to a `claude` child), a different surface (the recall pick). It is a related prior occurrence of the mechanism, not this incident. | product-owner (backlog) | open |
| F-02 | FF-16004 is red in 221's focused run: `aof work find 160` evaluates 771 modules against a ceiling of 770. Bisected: green at `528e6f77` (219/06), red at `f3b36dc7` (220) and at every later commit. The +1 is 220's `commands/advise.mjs`, which `command-core.mjs` imports statically. Standalone story 220 was accepted with no whole-tree check, and no story lane selects FF-16004. | defect | low | Blocker for sign-off, fixed at verify. The ceiling is now 771, with the reason in the row, as for 215's `work:auto-approve`. The module is the verb's descriptor; its launcher (`model-ask.mjs`) is already imported lazily, so deferring the descriptor would break the registry's synchronous assembly. Prior occurrences of the class: m172/F-172-04 (fixed by raising, with its reason) and m201/F-03. m160/F-10 is the warning against deferring a module the path needs synchronously. | aof:verify | fixed |

## Accept decision

**221 · accepted 2026-12-06 on a recorded gate override.**
- All three stories are done, each built in one attempt.
- There is no `@uat` scenario. 221/02's `@manual` live matrix is recorded above.
- No blocker finding is open: F-02 was fixed at verify, and F-01 is a non-blocker in the backlog.
- `aof work validate 221` passes, and `aof work doctor 221` reports no `control-unresolved` at
  either severity.

The whole-tree regression gate was not run, at the operator's direction: sign-off testing is
focused, because the milestone's changes are localized. The evidence in its place is the focused
170-suite selection above, the extra controls, both red probes and the live matrix. That is the
override's reason, written to `REGRESSION.md` by the status verb.
