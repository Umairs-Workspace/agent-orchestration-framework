---
doc: verification
---
# 215 · A workspace can opt in to auto-approving claude's repository prompts — Verification

## Verification evidence

### Tasks 00–03 — the story's `@executable` suites and the controls its fix round raised

- **`aof test` (26 suites), run `20261130T214039114Z-77685e312931-47977`** — **green** (exit 0, no failing case), on the
  tree that carries this verify's amendments (key `77685e3`). An earlier run of the same 26 suites,
  before the amendments, was also green (tree `d2edd4f`).
  The story's own suites: `test/terminal/claude-screens-registry.test.mjs` with the session-screen
  suites (`session-screen-ready`, `-verdicts`, `-evidence`, `screen-model`) and
  `test/arch/terminal/acd-screen-registry-is-recorded.test.mjs`; `test/loop/loop-bounds.test.mjs`,
  `loop-auto-approve-halt`, and the loop harness (`loop-command-wave`, `-stops`, `-probe`);
  `test/command/config-inspect.test.mjs`; `test/work/auto-approve-command.test.mjs` and
  `doctor-auto-approve-lane`, with the doctor rosters (`doctor-diagrams-lane`,
  `test/examples/doctor-examples-lane.test.mjs`). The controls the fix round raised (STATE):
  FF-6901/FF-12901 (`acd-loop-concurrency-single-home`, with `acd-loop-cap-single-home` and
  `acd-clock-counts-attempts`), FF-11904 (`acd-source-directory-budget`), the CLI bijection, the
  cli-entry probe, the assembly and command-core catalog, the package import allow-list
  (`test/bundle/yarn-installation.test.mjs`) and `packages/execution/test/runtime-selection.suite.mjs`.
  Excluded: story 214's design-system and golden suites, which belong to another item in the same
  working tree, and the whole tree, which belongs to the gate.
  `verifies → tasks/00_the-opt-in-is-a-per-person-key.feature`, `tasks/01_a-prompt-no-one-can-answer-stops-the-lane-by-name.feature`,
  `tasks/02_the-opt-in-answers-for-the-main-checkout-before-a-lane-spawns.feature`, `tasks/03_an-operator-finds-and-adopts-the-opt-in.feature`

### Task 04 — a real loop on a never-opened repository (claude 2.1.332, this MacBook)

**Procedure.** A fresh git repository in the session scratchpad, `aof work init --runtime claude`,
one milestone holding one in-progress story (`01/01`), `.claude/settings.json` pre-approving one
tool permission (`Bash(echo:*)`, beside aof's managed hooks), and `.mcp.json` declaring two stdio
servers (`alpha-srv`, `beta-srv`). The isolated claude config is a copy of `~/.claude.json` with
`projects` emptied, named through both `CLAUDE_CONFIG_DIR` and `AOF_TEST_CLAUDE_HOME`, with
`AOF_GLOBAL_HOME` isolated as well. `CLAUDE_CONFIG_DIR=<cfg> claude auth status` answered
`loggedIn: false`: on macOS the sign-in sits in the login keychain under a key derived from the
config directory, and no credential was copied (see the task 04 amendment below).

**E1 — without the opt-in.** `aof work loop 01 --cap 3 --no-repair` (`--no-repair` so that the halt
would not open a repair session). The loop exited after 3.4 s.
- Run `20261130T211809362Z-0000`, created 21:18:09.362Z. The `session-screen` degrade entry was
  written at 21:18:11.000Z, **1.6 s after the run was created**: `01/01: failed/blocked_screen`. Its
  screen is "Accessing workspace: …/t04/repo · Quick safety check … ⚠ This folder pre-approves 1 tool
  permission in .claude/settings.json: Bash(echo:*) … ❯ No, exit / Yes, I trust this folder".
- The halt line, verbatim (path shortened to `<repo>`): `01 — halted on run-not-retryable at 01/01
  (producer run-store:not-retryable). claude is asking whether to trust <repo>, and no one is there
  to answer it. To let loop lanes on this machine answer it, run `aof work auto-approve --trust` in
  <repo>, which writes work.loop.autoApprove to .aof/aof.config.local.json (it trusts the repository
  for your own claude sessions there too). Or run `claude` once in <repo> and answer the prompt
  yourself. Then start the loop again: aof work loop 01. Details: attempt=1;
  failureReason=blocked_screen; screen=trust.`
- Afterwards the isolated config's `projects` was still `{}`. With no opt-in, aof trusted nothing,
  even though a sequential loop drives in the main checkout.
`verifies → tasks/04_a-real-loop-on-a-never-opened-repository.feature` (E1)

**E4 — with the opt-in.** `aof work auto-approve --trust --enable alpha-srv --decline beta-srv`
wrote `work.loop.autoApprove` = `{ trust: true, mcpServers: { enable: [alpha-srv], decline: [beta-srv] } }`
to the fixture's `.aof/aof.config.local.json`. After that, `aof work doctor --json` reported no
`auto-approve-undeclared`. Then `aof work loop 01 --cap 1 --no-repair` ran.
- Run `20261130T211847215Z-0001`, created 21:18:47.215Z, with session `421cc2bf-8f45-49a5-9a43-8e33f282b2a5`.
  The session transcript in the isolated config shows the directive typed at 21:18:50.248Z
  (`/aof:continue 01/01 --solo`, the item brief), 3 s after the run started, with no dialog in between.
  claude then answered `Not logged in · Please run /login`, which is the isolated config's missing
  sign-in and not a prompt. The loop was then stopped with `aof work loop 01 --stop`, sent twice:
  the run settled `cancelled` and the loop halted `operator-interrupt`. No claude process was left
  running.
- The config as read back: `projects["<repo>"]` = `{ hasTrustDialogAccepted: true, lastGracefulShutdown: false, lastVersionBase: "2.1.332" }`.
  The MCP decisions are in `<repo>/.claude/settings.local.json`:
  `{ enabledMcpjsonServers: ["alpha-srv"], disabledMcpjsonServers: ["beta-srv"] }`. aof pre-wrote
  them under the root key, and claude 2.1.332 moved them there on its first start (STATE's note,
  reproduced here).
`verifies → tasks/04_a-real-loop-on-a-never-opened-repository.feature` (E4)

### Contract amendments made at this verify

- **Task 01, "the new trust wording is recorded, never guessed".** The menu line is now "a `No, …`
  item then `Yes, I trust this folder`", with a comment that records both wordings: 2.1.312's
  `No, continue without these permissions` and 2.1.332's `No, exit`. The suite already asserted this
  form (`claude-screens-registry.test.mjs`, "215 task01"). The real E1 screen above reads `No, exit`.
- **Task 04.** `--max-attempts 3` is now `--cap 3`, because `aof work loop` has no `--max-attempts`.
  The WHY now says that an isolated config on macOS is not signed in, so E4 proves that the directive
  is typed, not that the session completes. E4's read-back accepts the MCP decisions from either
  `~/.claude.json` or `<root>/.claude/settings.local.json`.

## Findings

| id | observed | type | severity | triage | routed-to | status |
|---|---|---|---|---|---|---|
| F-01 | Task 04's scenario named `aof work loop … --max-attempts 3`, a flag the verb does not have, and assumed that an isolated claude config could hold the sign-in, which is impossible on macOS. Its E4 also read the MCP decisions from claude's config alone, where 2.1.332 no longer keeps them. | test-gap | low | non-blocker: contract wording, amended at this verify | product-owner (this verify) | closed |
| F-02 | Task 01's quoted trust menu named 2.1.312's `No, continue without these permissions`. The installed 2.1.332 draws `No, exit`. The amendment was deferred here from the build (STATE). | test-gap | low | non-blocker: amended at this verify | product-owner (this verify) | closed |
| F-03 | The opt-in's root pre-write, like the worktree write, resolves claude's config as `AOF_TEST_CLAUDE_HOME ?? os.homedir()` + `.claude.json` (`packages/execution/src/claude-trust.mjs:155`) and never reads `CLAUDE_CONFIG_DIR`. An operator whose claude runs with `CLAUDE_CONFIG_DIR` set gets the trust and MCP decisions written to a file their claude does not read, so lanes still stop by name (safe, but the opt-in does nothing). Task 04 only passed because both variables named the same directory. This is the same cause as m138/F-06 (open), and it now reaches 215's new write as well. | defect | low | non-blocker: the failure is safe (a named stop, never a hang) and the setup is rare; it stays with m138/F-06's owner, which now covers both writes | backlog (m138/F-06) | open |

## Accept decision

**ACCEPTED**, 2026-11-30. Tasks 00–03 are green in their scoped suites, and the controls raised by the fix round are green beside them. Task 04 was run against a real claude 2.1.332 on a never-opened fixture repository. E1 stopped on attempt 1, 1.6 s after the run was created, with the remedy. E4 reached the input box and typed the directive, with the root trusted and both servers decided. There are no `@uat` scenarios, so no human sign-off was needed. `aof work validate 215` passed, and `aof work doctor 215` reports no `control-unresolved`. 215 has no `ARCHITECTURE.md`, so it has no fitness register of its own. F-01 and F-02 were closed by amending the contract. F-03 is a non-blocker carried by m138/F-06. Not covered here: completion of a signed-in session past the directive, which the isolated config cannot reach on macOS. The opt-in's effect on that session is the same as an operator's own answer.
