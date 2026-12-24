# AOF — Agent Orchestration Framework

AOF is a local CLI for **agent-driven delivery**. With `aof work`, agents build and verify a milestone directly from a spec or break it into stories with executable scenarios. Both methods keep the work and its evidence under `wiki/work/`. AOF also includes a code knowledge graph, recall memory, a board UI and an asset renderer.

Everything is local Markdown + JSON — no service, no database.

**Docs:** <https://umairs-workspace.github.io/agent-orchestration-framework/> — [ACD, the delivery model](https://umairs-workspace.github.io/agent-orchestration-framework/acd/) and [the loop graph](https://umairs-workspace.github.io/agent-orchestration-framework/loops/).

## Install

A signed, self-contained `aof` binary — **no Node.js, no toolchain**. One line, per-user (no sudo/admin), installs to `$HOME/.aof/bin`:

```sh
# macOS / Linux
curl -fsSL https://get.aof.dev/install.sh | sh
```

```powershell
# Windows (PowerShell)
irm https://get.aof.dev/install.ps1 | iex
```

Each installer detects your OS/arch, downloads the matching signed release asset plus its node-pty sidecar, **verifies the checksum (and, on Linux, the GPG signature against the pinned release key) before placing anything on PATH**, and refuses on any mismatch — the signature is checked, never thrown away. Open a new shell afterwards and run `aof --version`.

This is a separate, greenfield distribution path from the local dev setup below — it does not require cloning the repo or installing Node.

## Renumber an existing work item

Use `aof work renumber <ref> --to <number>` to move one live numbered item to a vacant number without shifting other work. A nested story keeps its parent. Archived items and occupied numbers are refused.

`aof work renumber 175 --to 181 --dry-run` previews the paths and references; omit `--dry-run` to apply. The verb preserves status, updates current work-document references, publishes the existing stream remap, and rebuilds the full configured memory index. Held items are refused before writing.

Recall ledgers are updated in place: every recall that names the moved item, or a lesson of it, is rewritten to the new ref, so memory accounting needs no side file and a later item that reuses the old number inherits nothing. Captured test evidence and run records are left as they were. Source-code labels and bare prose numbers are not rewritten automatically. Inspect the returned remap when integrating across branches.

If memory refresh fails after the move, the result reports `moved: true` and exits nonzero; run `aof work memory ingest` to recover. An abrupt interruption during filesystem edits requires inspecting the source and destination before retrying. Do not renumber work held by a running phase.

## Local setup

Local development uses the checked-in Yarn 4.18.1 executable and a single root `yarn.lock`.
Requires **Node ≥ 20**; release builds use Node 22.

```sh
# from the repo root
node scripts/prepare-worktree.mjs  # immutable install; lifecycle scripts skipped

# verify
node packages/core/bin/aof.mjs --help
node packages/core/bin/aof.mjs project doctor
```

CLI source edits take effect immediately. From another repository, invoke
`node /path/to/aof/packages/core/bin/aof.mjs …` with that repository as the working directory.
For an installed `aof` executable, use `node scripts/install-local.mjs`.

Use `yarn` through Corepack, or invoke `node .yarn/releases/yarn-4.18.1.cjs` directly.
Lifecycle scripts are disabled by default; version-pinned exceptions in `package.json` permit the
reviewed esbuild, node-pty, and fsevents builds. Linux native builds require Python and a C++ toolchain.
After ordinary preparation on Linux, explicitly build the reviewed native dependency with
`node .yarn/releases/yarn-4.18.1.cjs rebuild node-pty` when PTY sessions are needed.
Run `node scripts/supply-chain-audit.mjs` after dependency changes. npm lockfiles are no longer used.

The setup UI (`aof assets ui`) and the work board (`aof work ui`) serve a built front-end — build it once with `yarn ui:build` (see [Tests](#tests)).

Before installing a changed launcher, validate its complete release in temporary locations:
`node scripts/build-sea.mjs --out <temporary-build-dir>`, then
`node scripts/release/stage-release-assets.mjs --sea-out <temporary-build-dir> --stage-dir <temporary-stage-dir> --os <windows|macos|linux> --arch <x64|arm64>`, and
`node scripts/release/verify-distribution.mjs --stage-dir <temporary-stage-dir> --os <windows|macos|linux> --arch <x64|arm64>`.
Run on the target host; this verifies extracted assets, UI, audit children and real terminal I/O.
The existing `node-pty-<platform>-<arch>` archive carries all directory sidecars, including the
unmodified Node runtime used for audit children. It travels with the matching executable and checksum.

---

## `aof work` — the ACD work stream

### Choose delivery per milestone

New projects set `work.delivery` to `"spec"` in `.aof/aof.config.json`. Existing projects with
no setting keep `"acceptance-criteria"`. Run `aof work update` to refresh installed commands
and skills. Changing the default affects future milestones only.

| Method | Claude Code | Codex |
|---|---|---|
| Spec | `/aof:add-milestone Export visible rows --delivery spec --in-stream` | `$aof-add-milestone Export visible rows --delivery spec --in-stream` |
| Acceptance criteria | `/aof:add-milestone Access policy --delivery acd --in-stream` | `$aof-add-milestone Access policy --delivery acd --in-stream` |

Omit `--delivery` to use the default. AOF records the choice in `SPEC.md` at creation,
expanding `acd` to `acceptance-criteria`. Check it with `aof work find <ref> --json`.

For **spec**, agree on observable results in `SPEC.md` and run `aof work start <ref>`.
AOF builds and verifies the milestone directly. Follow progress in `STATE.md`, review
material choices in `DECISIONS.md` when present, and read the signed results in `SPEC.md`
and the delivery and any lessons in `OUTCOME.md`. See the [spec walkthrough](docs/acd.md#spec-walkthrough).

### Acceptance-criteria delivery

A **milestone** groups **stories**; each story groups **tasks** (one `.feature` each). They live as self-contained folders under `wiki/work/` with Markdown record docs and frontmatter status:

```txt
wiki/work/11_milestone_graphify-codebase-intelligence/
  SPEC.md            # why + scope (product owner)
  STATE.md           # where are we, what happened (running narrative)
  ARCHITECTURE.md    # numbered, immutable ADRs + fitness functions (architect)
  DESIGN.md          # UI/UX intent (designer, conditional)
  RESEARCH.md        # resolved unknowns (researcher, conditional)
  VERIFICATION.md    # evidence + findings (verify)
  RETROSPECTIVE.md   # carried lessons
  stories/NN_story_<slug>/STORY.md + tasks/NN_<slug>.feature
```

The unit of independence is the **story** — boundaries follow real coupling so stories build in parallel. A `depends:` graph orders the work; `aof work next` walks it.

### Keep Codex history tidy

AOF names new Codex threads by item and phase, for example `AOF · 405/05 · Review`.
Once a run finishes successfully, AOF archives its thread automatically. Build and
fix threads stay available until the item is done. A pending question, a failed
run or an extra turn outside AOF keeps the thread out of cleanup.

Run these commands from the project whose history you want to clean up.

```sh
aof sessions cleanup          # preview eligible threads and skipped entries
aof sessions cleanup --apply  # recheck and archive eligible threads
```

Both commands accept `--json`. Cleanup checks the project's saved Codex thread
and turn IDs. It skips chats it cannot match and never deletes history. You can
restore archived chats in Codex. Rerun cleanup after an interruption or archive
warning. An `unavailable` result means the current Codex installation could not
read that thread. Use the checkout and Codex profile that ran the work. Projects
without saved run records cannot recover matches from titles alone. An external
agent gateway must support thread cleanup for AOF to archive its sessions.

### Build the harness from earlier sessions

Run `/aof:build-harness` in Claude Code or `$aof-build-harness` in Codex.
The assistant checks for existing protections, asks which previous sessions
it may review, and proposes checks, guidance or decision challenges.
If a harness exists, choose **Extend**, **Review** or **Cancel**.
See the [project command guide](wiki/init-harness.md) for permissions and replay.

### Assistant commands and skills (`/aof:*`, `$aof-*`)

`aof work init --runtime claude` renders the lifecycle as Claude slash-commands into `.claude/commands/aof/`; `--runtime codex` renders native Codex skills under `.agents/skills/aof-*/` and TOML roles under `.codex/agents/`. Project hooks remain subject to native review/trust and the tested protocol profile. Drive a milestone from a planning PRD all the way to accepted:

| Claude command / Codex skill | What it does |
|---|---|
| `/aof:shatter` / `$aof-shatter` | a planning PRD → a series of framed milestone SPECs, with cross-milestone `depends` edges (the roadmap) |
| `/aof:refine` / `$aof-refine` | clarify a spec's results if needed, or break an acceptance-criteria milestone into independent stories and author task contracts via Three Amigos (PO scenarios + QA examples + developer feasibility) |
| `/aof:assess` / `$aof-assess` | assess a work item — `aof work assess` writes its plan (`execution/plan.json`) from facts it reads without a model, then the session adds the steps only the item's decisions reveal (a security review, a benchmark, an approval), each with its reason, through `aof work assess <ref> --add`, and draws the plan with `aof diagram plan <ref> plan`; replaces `/aof:loop-diagram`. `/aof:refine` re-assesses at its close. `aof work start <ref\|range>` assesses when there is no plan and runs it, a range in parallel where the work splits |
| `/aof:start` / `$aof-start` | complete one work item in the session you are in — sets a session goal that the item is accepted (or gives you the `/goal` line to paste, when the session has no goal tool), then coordinates refine, build, review and verify, handing the work to subagents. It launches no loop: `aof work start` is the same journey with a new session per phase. It commits on a branch, never pushes, and stops only for what you alone can give |
| `/aof:generate-goal` / `$aof-generate-goal` | print the `/goal` line that completes one work item with `/aof:start`, ready to copy and paste. Prints text only |
| `/aof:build` / `$aof-build` | build or resume against the spec directly or walk the ready stories and build their tasks to green, with required reviews |
| `/aof:manual` / `$aof-manual` | hand you a guide to build one story or task yourself — enters through the build door, starts the story, runs its tests once and prints the scenarios still red, the contract, the files that matter and why, and an order to take the tasks in; builds nothing, and a hand-off to an agent is written to the item's `STATE.md` for `/aof:build` to read |
| `/aof:teach` | teach you to build one story or task yourself — enters through the build door, says what you own and what AOF will write, then helps one question at a time and never writes your code on any turn; a request to write it is answered with `/aof:build` or `/aof:manual`. Supported and tested on Claude Code only: Codex and OpenCode render no teach command, and `aof work build <ref> --teach` still answers `/aof:teach <ref>` there |
| `/aof:review` / `$aof-review` | review the operator's own build — after `/aof:manual <ref>` hands you a guide and you write the code, run its tests, the gate ladder and the review lanes over your change, and hand every finding back; fixes nothing, and a clean review leaves the story `in-review` for `/aof:verify` |
| `/aof:verify` / `$aof-verify` | run the checks, obtain required human approvals, triage findings and sign off against the recorded method |
| `/aof:validate` / `$aof-validate` | validate the stream — `aof work validate` + the agent-only checks (test-traceability, litmus) |
| `/aof:retrospective` / `$aof-retrospective` | triage mistakes and blockers into RETROSPECTIVE.md for acceptance criteria. Spec captures any lessons in OUTCOME.md during verification |
| `/aof:add-milestone` · `/aof:add-story` · `/aof:add-task` · `/aof:add-uat` / `$aof-add-milestone` · `$aof-add-story` · `$aof-add-task` · `$aof-add-uat` | scaffold a milestone / story / task / cross-milestone UAT gate |
| `/aof:feedback` / `$aof-feedback` | capture a mistake, blocker, or UAT observation the instant it's noticed (any actor) |
| `/aof:recent` / `$aof-recent` | scan the work stream chronologically (catch up / filter by type, status, milestone) |
| `/aof:questions` / `$aof-questions` | read the questions a loop is waiting on — each in full, with the `aof work answer` line that replies; `--all` for every workspace on this node; read-only |
| `/aof:explain` / `$aof-explain` | say what one or more work items are for — by number or backlog folder path, briefly or with `--verbose`; read-only, nothing is written |
| `/aof:insert-milestone` · `/aof:insert-story` · `/aof:insert-chore` · `/aof:insert-uat` / `$aof-insert-milestone` · `$aof-insert-story` · `$aof-insert-chore` · `$aof-insert-uat` | insert a work item before or after an existing item while preserving stream ordering and references |
| `/aof:hyperplan` / `$aof-hyperplan` | hand planning to the Hyperagent AOF Planner over MCP — it writes the PRD and shatters it (or refines a numbered item) into a draft PR; this session relays its questions and checks the branch with `aof work integrations hyperagent check`. Plans only, never merges ([guide](wiki/hyperagent-support.md)) |
| `/aof:delegate` | set the two model decisions — toggle gpt-5.6 delegation on/off (default off), then always choose the orchestrator model (Fable 5 or Opus 4.8) |

In orchestrated mode, commands/skills use native **subagents** (rendered into `.claude/agents/` and `.codex/agents/`). `work.agents.mode: "solo"` performs the roles inline and spawns none. Role instructions describe scope; the host's tools, approval and sandbox capabilities determine enforcement:

`aof-product-owner` (SPEC, stories, finding triage) · `aof-architect` (ADRs, fitness-function arch-tests, structural review) · `aof-developer` (implements a story's tasks) · `aof-qa` (test-case design, behavioural review, Playwright browser harness, `@uat` brokering) · `aof-designer` (DESIGN.md, read-only fidelity judge) · `aof-researcher` (RESEARCH.md) · `aof-security` / `aof-compliance` (conditional tiers).

### Primary assistant and native runtime settings

Install both bundles with `aof work init --runtime claude,codex`. New execution selects
`--runtime`, then `work.loop.runtime`, then Claude. Scoped phase and role choices live
under `work.agents.runtimes.<runtime>`; installed assets and optional delegation are
separate choices. Resume retains recorded runtime/settings. See the
[Codex upgrade and proof guide](wiki/codex-support.md) for validated commands, ownership
conflicts, rollback, explicit memory choices and the limits of deterministic evidence.
Live lifecycle and repeated prompt-performance acceptance remain pending.

### Advisor for autonomous sessions

Set `work.agents.advisor` in `.aof/aof.config.json` to name one advisor, for example
`{"model":"gpt-6.2-astra","effort":"high"}` or `{"runtime":"claude","model":"sonnet","effort":"low"}`.
The setting is optional. `runtime` is inferred from a known model family when omitted, and an
existing opaque model id with no runtime stays Codex; a model two catalogues claim is a configuration
error. In a Claude or Codex session, `aof work advise --show --json` reports the selected runtime,
model, effort and route without starting anything.

| Parent session | Advisor | Route |
| --- | --- | --- |
| Codex | Codex | one bounded Codex child |
| Claude | Codex | the same Codex child |
| Codex | Claude | one isolated Claude print request that returns structured advice |
| Claude | Claude | the session's own native advisor tool; `aof work advise` starts nothing |

A child is limited to a 32 KiB brief and a 64 KiB answer, has no tools, cannot consult an advisor
itself, and returns `supported`, `check` or `operator` advice with the requested model, effort and
elapsed time. A failed or unavailable advisor returns control to the parent, which decides from its
own evidence and records the decision. The consultation needs model access and a signed-in CLI in
the calling environment.

The installed Claude and Codex `refine` and `build` procedures (and only those; OpenCode, verify and
repair keep their bodies) tell the parent when to consult: once for a decision that changes a story
boundary, an acceptance criterion or whether to park (refine), or when the code cannot meet the written
contract, the ADRs leave a design choice open, or the same check is still red after one correction
(build). Run `aof work update` to receive them; no config key is needed, so a native advisor you attached
with `/advisor` is used too. The parent checks the advice against the record, keeps grants, sign-offs and
irreversible actions with their owners, and writes what it consulted, checked and decided in DECISIONS.md.

For the native route, a loop-driven autonomous `refine` or `build` on a Claude session starts with
`claude --advisor <model>` when the advisor is a Claude model; no other launch carries it, and a session
you start yourself keeps whatever advisor you attached with `/advisor`. Claude Code drops an advisor that
ranks below the session's model without an error, so the loop checks the pair first against Claude Code's
published eligibility table and refuses a pair it cannot show to be accepted, naming both models. That needs the
phase's session model set explicitly (`work.agents.session.models.<phase>` or `--model`): a runtime default or
a model the table does not name is refused rather than guessed. The aliases `fable`, `opus`, `sonnet` and
`haiku` resolve as Claude Code 2.1.336 resolved them; name a full model id to pin a pair. A native advisor
takes a model only, so the advisor's `effort` applies to the one-shot routes, not to this one.

### Code review in the loop (opt-in)

Code review is off unless you turn it on. Add `work.agents.codeReview` to `.aof/aof.config.json` to turn
it on for every loop run: `{}` reviews with build's own model and effort, and `model`, `runtime` and
`effort` each override build's part on their own, so `{"effort":"high"}` keeps build's model and
`{"model":"claude-opus-5-5"}` reviews on Claude while a Codex model builds. `runtime` is inferred from a
known model family when omitted. For one run, `aof work loop <ref> --model code-review=<model>[:<effort>]`
turns it on, `--thinking code-review=<level>` sets its effort only when it is already on, and
`--no-code-review` turns a configured code review off. An unqualified `--model` or `--thinking` still
reaches refine, build and verify, and never turns code review on.

The loop checks the review choice against its own runtime before anything starts, pins it with the
loop's declaration, and says on its start line and in `--dry-run` whether code review is on, with its
model and effort, or how to turn it on. `aof work resume` keeps the recorded choice, and refuses a code-review
model, effort, runtime or `--no-code-review` that contradicts it. A loop recorded before code review
existed resumes with its review on the recorded build choice.

Once code review is required, a story is not accepted without one. A story owes a code review when
`work.agents.codeReview` is set, or when the loop run that built its current change had code review on.
`aof work status <story> done` (and so `aof:verify`) refuses it as `code-review-missing` until a clean
review is recorded for that change: the loop's own, `aof work drive review <story>`, or a clean
`aof:review <story>` of a story you built yourself. A later build makes an earlier clean pass stale. To
accept one story without a review, give a reason: `aof:verify <story> --skip-code-review "<reason>"`
writes it into the story's record. A skip with no reason is refused, a milestone ref cannot skip, and
neither the loop nor an autonomous verify ever skips for you.

### Planning in Hyperagent (opt-in)

Run `aof work integrations hyperagent package`: it writes the **planning** procedures — `aof-prd`,
`aof-shatter`, `aof-refine`, `aof-add-milestone` / `-story` / `-task` and `aof-validate` — as
`SKILL.md` files under `~/.aof/hyperagent/skills/`, plus `~/.aof/hyperagent/AGENT.md` instructions for
an "AOF Planner" agent, and prints the steps to upload them to your Hyperagent account. The planner researches and writes the PRD,
shatters it into backlog drivers, refines promoted milestones into stories and task contracts, and
delivers every step as a draft pull request that `aof work validate` gates on its branch. Hyperagent
never builds or verifies, and it is an integration, not a runtime. Add `"hyperagent": {}` under
`work.integrations` in `.aof/aof.config.json` and run `aof work update` to render `/aof:hyperplan`; a
project without the block renders nothing of it. From Claude Code or Codex, `/aof:hyperplan <request>` delegates that planning over
Hyperagent's MCP endpoint and checks the returned branch. The integration — its verbs and its prompts — lives in
`packages/integration-hyperagent`. See the [Hyperagent guide](wiki/hyperagent-support.md).

### Model selection (orchestrator, roles, and gpt-5.6-sol)

The **orchestrator** is the main session in orchestrated mode — it spawns the role sub-agents and does the top-level planning. Fable 5 leads on intelligence and taste; because it counts against token usage, the model is an explicit choice rather than a hard default. Both stay fully available at all times — this is a switch you can flip whenever, not a one-way fallback:

```sh
aof work orchestrator          # prompt: Fable 5 or Opus 4.8
aof work orchestrator fable    # or set it non-interactively
aof work orchestrator --show   # report the current choice
```

It writes `settings.claude.model` in `.aof/aof.config.json`, which `aof apply` projects into `.claude/settings.json` — so the next session launches on the chosen model. Switch back and forth anytime: pick Fable 5 when the extra quality is worth the token spend, Opus 4.8 when it isn't.

Each **role** ships a default model (a moving family alias), overridable per role via `work.agents.models`: the author/gate/review roles (`aof-architect`, `aof-designer`, `aof-product-owner`, `aof-qa`, `aof-security`, `aof-compliance`) default to **opus**; the execute/gather roles (`aof-developer`, `aof-researcher`) to **sonnet**. **Fable 5 is never a shipped default** — it's expensive, so it stays opt-in: choose it as the orchestrator model, or set it for a specific role via `work.agents.models` (e.g. `{ "aof-designer": "fable" }`).

When delegation is enabled (the toggle below — it's **off by default**), the developer and researcher hand **bulk / mechanical work to the configured delegation model** (default `gpt-5.6-sol`, the top-tier gpt-5.6 variant), documented by three bundled skills rendered into `.claude/skills/`: **codex-implementation** (scoped patches), **codex-review** (independent review), and **codex-computer-use** (app/UI verification). Each targets the configured model via the Codex CLI and states which model it is using; Claude stays responsible for scoping, reviewing the diff, and verifying.

**gpt-5.6 is opt-in, off by default.** One switch controls it:

```sh
aof work delegation on     # agents may hand bulk/mechanical work to the delegation model
aof work delegation off    # Claude-only (default) — agents do everything themselves
aof work delegation --show # report the toggle state and the active delegation model
```

After you flip the toggle it prompts for the **orchestrator (main-session) model — Fable 5 or Opus 4.8** — so both model decisions are made together (pass `--model fable|opus` to set it non-interactively, or `--no-model` to skip). It writes `work.agents.delegation` ("off" | "on", default off) and re-renders the three `codex-*` skills to match: **off** renders them with `disable-model-invocation: true` (Claude Code won't auto-trigger them — Claude does everything itself), **on** drops that flag so they become auto-invocable. So the toggle literally turns gpt-5.6 delegation on and off; reload the Claude Code session after flipping it. Either way you can always invoke `/codex-implementation` (etc.) by hand, and a Claude-only setup (no gpt/Codex subscription) behaves identically to `off` out of the box. The orchestrator choice (Fable 5 / Opus 4.8) is Claude-only and needs no gpt subscription — nothing here is a hard dependency on having both.

**The delegation model is a variable.** It defaults to `gpt-5.6-sol` but is set via `work.agents.delegationModel` — point it at a future Codex model without editing any bundle asset. The value is baked into the rendered `codex-*` skills and the developer/researcher agents (their `-m <model>` recipes) at render time:

```sh
aof work delegation-model gpt-5.7-codex-max   # set the Codex delegation model
aof work delegation-model --show              # report the active model
aof work delegation on --gpt-model gpt-5.6-sol   # flip the toggle AND set the model in one call
```

`--gpt-model` (the Codex/gpt side) is distinct from `--model fable|opus` (the orchestrator/Claude side) — the two never conflate. Any non-empty id is accepted, so new models work without a code change; re-render (which the command does automatically) and reload the Claude Code session to pick up the new model.

### Local issues

Capture issues from any directory, without initializing an AOF project:

```sh
aof issues log "Loop stopped unexpectedly" --details "Steps to reproduce and expected behaviour"
aof issues list
aof issues remove iss-0123456789ab
```

Each command accepts `--json`. Issues are local JSON files in `~/.aof/issues/` (or `$AOF_GLOBAL_HOME/issues/` when set). Each record includes an ID, summary, optional details, UTC creation time and originating directory. Listing shows newest first. Removal permanently deletes the named issue. Issues are not automatically shared with the mesh or indexed into work memory.

### `aof work` CLI commands

The slash-commands, the board, and automation read/drive the stream through these:

```sh
aof work init [dir]                  # render the ACD bundle (Claude agents+commands, Codex agents+skills) into a repo
aof work update [dir]                # re-render the bundle, drift-checked against the install manifest
aof work find <ref|query> [--json]   # resolve a milestone (11), story (11/02), or slug (auth)
aof work list [scope] [--json]       # the whole stream (or a subtree); --json is the board's flat-array contract
aof work next [range] [--json]       # next actionable item + its readySet, in dependency order (drives build's walk)
aof work validate [ref] [--json]     # folder↔frontmatter, tag vocabulary, depends graph
aof work doc <ref> <DOC> [--json]    # read a record doc (SPEC / STATE / ARCHITECTURE / …)
aof work tasks <ref> [--json]        # an item's task list
aof work feedback <ref> --note "…" [--actor …]   # append an attributed feedback bullet (the only CLI write)
aof memory <verb> [args] [--json]                # recall / record-recall / recurrence / ingest / reindex / status
aof work ui [--port 4180]            # serve the local board UI (built apps/ui/dist) — one origin
aof work orchestrator [fable|opus] [--show]      # pick the main-session (orchestrator) model — Fable 5 or Opus 4.8
aof work delegation [on|off] [--gpt-model <id>] [--show]   # toggle bulk-work delegation (default off), optionally set the model
aof work delegation-model [<id>] [--show]        # get/set the Codex delegation model (default gpt-5.6-sol)
aof work use-headroom | unuse-headroom           # toggle the headroom context-compression plugin
```

### The loop machinery (milestones 52 · 53 · 61 · 62 · 63 · 78 · 79)

A declared `work.rubric` must include a non-empty `command` argv array of strings, with a non-empty executable first. Doctor reports an unusable command, and loop launch (including dry-run and resume) refuses it before starting sessions. Rubrics use `shell: false`: on Windows, invoke an executable directly, for example `["node", "node_modules/vitest/vitest.mjs", "run"]`, rather than a `pnpm` or `npx` `.cmd` shim.

`aof work` runs as a set of **declared control loops** — build-to-green, review → fix → re-review, verify → triage → accept, the plan cascade — each a record in the control registry (`.aof/controls/`, shipped with the bundle) naming its reference, measurement, actuator, cadence and ceiling. The registry is read-only framework data; these verbs read it and drive it:

```sh
aof work loop <ref|NN-MM> [--level L1|L2|L3]   # stop and resume with `aof work stop` / `aof work resume [--reclaim]`; the code-owned loop shell: refine → build → verify in dependency order, gates, caps and stop-conditions enforced in code (milestone 53); `aof work stop` asks a running loop to halt from any terminal — once drains, twice cancels the in-flight session — and `aof work resume` brings it back (milestones 130, 229). A resume after a machine restart settles the dead loop's runs at once; when only the loop's process died, `aof work resume --reclaim` does the same on your word instead of waiting out the heartbeat window (15 minutes by default)
aof work controls show [--id <node-id>]   # the declared records
aof work controls map                      # the control graph as Mermaid
aof work controls check                    # the registry's checks (grounding, pairing, reference ownership, actuator arbitration, timescale), then what each record's references, measurements and actuators resolve to; exits non-zero on a validation error only
aof work controls document --write         # render the graph + health census to wiki/work/controls.md — a drift check reds when a record changes without it
aof work controls record <ref> [--write]   # the per-item loop execution record: which loops ran, their cycles against their ceilings (milestone 78)
aof work trigger [trigger] [--signal JSON]   # resolve a declared trigger (`.aof/triggers.jsonc`: cron, mesh assignment, CI signal, feedback finding) to the `aof work loop` invocation it wakes (milestone 63)
```

The loop graph and its health census are published at **<https://umairs-workspace.github.io/agent-orchestration-framework/loops/>**, projected from `wiki/work/controls.md` at build time — never copied — with the deploy gated on the same drift check the suite runs, so a stale document cannot reach the site.

### Memory & recall (milestones 05 · 10 · 14)

Agents recall prior decisions, ADRs, and lessons across milestones through a configurable backend (`memory.backend` in `.aof/aof.config.json`):

- **`local`** — a keyless, fully-local lexical index (milestone 05).
- **`graphify`** — graph-grounded recall layered on the same records (milestone 10).
- **AOF.md digest** — a recallable per-milestone summary as a memory source (milestone 14).

```sh
aof memory status
aof memory reindex                 # rebuild the derived index from the work stream
aof memory recall "pin line endings"
```

The derived index is git-ignored and re-derivable — never an authoritative second copy.

Every memory setting lives in the one `memory` node (milestone 180):

```jsonc
"memory": {
  "backend": "graphify",
  "corpora": ["work", "imports", "code", "operator"],              // absent ≡ work, imports, code
  "graph": { "share": "git-refs", "remote": "origin" },            // the code graph's sharing
  "backends": { "graphify": { "extractionBackend": "claude-cli" } }, // each engine's own settings
  "recall": { "pick": { "enabled": true, "model": "haiku", "timeoutMs": 20000 } } // absent ≡ these
}
```

`memory.corpora` names what memory serves: `work`, `imports` and `code` always, plus the optional
`operator` corpus (your Claude auto-memory notes). `memory.graph.share` and `memory.graph.remote` share
the codebase graph; `memory.backends.graphify.extractionBackend` picks graphify's extractor. No key
configures egress — `aof memory status` and `aof graph build` report it. The old spellings
`memory.sources`, `memory.graphify` and a root `graph` still read for one release with a warning in
`aof project doctor` and `aof memory status`; `aof work update` rewrites them.

`aof memory recall --block` asks `claude` once per recall to pick, from the 20 best-ranked records, the
ones that apply (at most five, or none). It is on by default and sends the query and those records'
text to the provider behind `claude`. `memory.recall.pick.enabled: false` turns it off. On a node
where `claude` cannot answer, the block is the ranker's first five and stderr says why.
`aof memory status` and `aof project show` name the setting. See [wiki/memory.md](wiki/memory.md#the-recall-pick).

### Graphify codebase intelligence (milestones 09 · 11)

The ACD agents ground structural review and story-boundary drawing in a real **code knowledge graph** (call/import/dependency edges, communities) instead of grep-and-infer. The graph commands shell out to the managed `graphify` binary — provision it once per machine:

```sh
aof project provision graphify
```

Keep the corpus code-only (so builds are keyless and local — no LLM, no egress) with a `.graphifyignore` that excludes docs/media, then:

```sh
aof graph build src                # AST-extract a code graph → graphify-out/graph.json
aof graph impact src/cli.mjs       # EXACT dependents (blast-radius) + dependencies, from the edges
aof graph query "what calls main"  # a fuzzy, similarity-seeded natural-language answer
aof graph triage                   # graphify's PR-impact ranking
aof graph export D:/carry/aof.graph   # the built graph + graphify's cache → one portable file
aof graph import /mnt/usb/aof.graph  # lay it out as this clone's graph (same project only)
aof graph fetch                    # take the graph published for HEAD on the project's remote
aof graph publish                  # publish this clone's graph there (clean default-branch builds only)
aof graph prune                    # keep only the newest 20 default-branch commits' graphs
```

`graphify-out/` is a derived, git-ignored build artifact (rebuild on demand, never committed). To reuse a graph built on another machine instead, `aof graph export <path>` writes it to one file and `aof graph import <path>` lays it down in a second clone of the same project: it reports the graph's age and how many commits it is behind HEAD, re-keys graphify's cache to the clone's line endings, and replaces an existing graph only with `--force`. `aof graph build .` runs no graphify while no file the graph was built from has changed — on the receiving clone too, whatever its line endings. To skip the carry altogether, set `"memory": { "graph": { "share": "git-refs" } }` (`memory.graph.share`) in `.aof/aof.config.json`: `aof graph build .` then takes the graph already published for HEAD on the project's own remote (`memory.graph.remote`, default `origin`) when it has no current graph of its own, and after a build from a clean tree of a default-branch commit publishes it there for the next clone, worktree or node. A commit's graph is a blob behind `refs/aof/graph/v1/<commit>`, which a plain clone never downloads. The first publish of a commit wins, nothing is ever force-pushed, and each publish prunes to the newest 20 default-branch commits. A remote that can't be reached is a warning, never a failed build, and a node without push access only fetches. A published graph stays fetchable by its hash after its ref is deleted, so publishing is opt-in per project. Only the codebase graph is shared; the memory work graph and index never are. `aof graph impact` is the **deterministic, edge-based** coupling lookup the review/refine agents consume; `aof graph query` is the fuzzier NL hint.

### Notion work-board sync (milestones 17 · 18)

The on-disk stream is the source of truth, but a team that runs its day on a **Notion board** has no view of it without manual double-entry. `aof work integrations notion sync-work` is an **opt-in, one-way bridge** that projects a milestone and its stories onto an **already-existing** Notion board — milestone → its board row/page, stories → that page's sub-tasks — pushing status so Notion reflects aof without anyone retyping it. It is **aof → Notion only**: aof never reads Notion state as authoritative; on any divergence it overwrites Notion from disk.

```sh
aof project provision notion                                  # install the managed `ntn` CLI into the tool store
aof work integrations notion sync-work 17 [--dry-run] [--json]   # push milestone 17 + its stories' status
aof work integrations notion associate 17 --board ops --parent <page-id|key|none> [--json]  # route an item
```

- **CLI, not MCP.** The sync reaches Notion through the official **`ntn`** CLI **provisioned into aof's managed tool store** (milestone 12, the npx lane) — never the Notion MCP server — so it runs head-less wherever `aof work` runs. `aof project doctor` reports its presence + version and auth reachability. Auth is an **env-var reference** (`NOTION_API_TOKEN`, the headless/CI lane) **or** a browser `ntn login` keychain session; the token never lives in config or argv.
- **Opt-in.** With no `work.integrations.notion` config the command is an **honest no-op + setup hint** — nothing about the existing work stream changes. The config is a **`boards` registry** (each board keyed, with a `default`): `dataSourceId`, `statusProperty`, the mandatory `statusMap` (aof `not-started`/`in-progress`/`in-review`/`done` → the board's options), and the `relationProperty` that nests stories as sub-tasks. aof binds to the board's **existing** schema — it never creates databases, properties, or views.
- **Per-folder routing (milestone 18).** Each item's folder can carry a committed, co-located **`.integrations.json`** declaring *which* board and *which* parent page it belongs to — so a repo whose milestones land on different boards/parents is self-describing. `… notion associate` writes/clears that descriptor (the only mutation); absent ⇒ default board, top-level, exactly as milestone 17.
- **Idempotent.** A git-ignored **`.aof/notion.work-map.json`** sidecar records the aof-item ↔ Notion-page binding (scoped per board), so re-syncs **update in place** rather than duplicating. `--dry-run` computes and prints the projected diff **without calling Notion**.

---

## Built by these milestones

The `aof work` system was itself built with `aof work` — dogfooded milestone by milestone under `wiki/work/`:

| # | Milestone | Adds |
|---|---|---|
| 00 | Work CLI | the `aof work` command surface over `wiki/work/` |
| 01 | ACD Asset Bundle | the bundled subagents + slash-commands; `aof work init` / `update` |
| 02 | Planning Init | `aof planning init` — installs the bought planner (pm-skills) with pinned-sha provenance |
| 03 | Work Board UI | `aof work ui` — a local board over the stream |
| 04 | Round-trip Proof | end-to-end proof of the loop: `aof work init` → refine → build → verify in a fresh repo |
| 05 | Work Memory | `aof work memory` — recall over prior decisions (local backend) |
| 06 | Headroom Plugin | optional, config-gated **headroom** context-compression over the board terminal's `claude`/`codex` |
| 07 | Design-Conformance | designer fidelity judge + QA Playwright browser harness wired into `/aof:verify` |
| 08 | CLI Command Core | the command registry — the UI and MCP faces are thin adapters over one CLI contract |
| 09 | Graphify Command Core | `aof graph build` / `query` / `triage` — graphify arrives as aof commands |
| 10 | Graphify Memory Backend | `memory.backend: graphify` — graph-grounded recall |
| 11 | Graphify Codebase Intelligence | `aof graph impact` + the agents grounding review in real coupling *(in progress)* |
| 12 | Managed Tool Provisioning | `aof project provision` — aof owns its external tools in the `~/.aof` home |
| 13 | External Milestone Import | `aof import milestone <repo> <selector>` — recover a milestone from another repo as recallable knowledge |
| 14 | AOF.md Digest | a recallable per-milestone summary as a memory source |
| 15 | Work Doctor | `aof work doctor` — health checks over the work stream |
| 16 | Context-Budget Lint | a `work doctor` group that flags record docs exceeding their context budget |
| 17 | Notion Work-Board Sync | `aof work integrations notion sync-work` — opt-in, one-way push of milestone + story status to a Notion board (via the managed `ntn` CLI) |
| 18 | Integration Descriptor | per-folder `.integrations.json` routes each item to its board + parent; `… notion associate` writes it |

---

## Assets (secondary)

Before the work stream, AOF was an **asset renderer**, and that surface remains: define assistant-facing assets once in a portable `.aof/aof.config.json`, then render them into runtime folders (`.claude/`, `.codex/`, `.opencode/`).

Four portable resource kinds — `skill`, `command` (Claude + OpenCode), `agent`, `rule` — plus expanded primitives (`mcpServers`, `hooks`, `projectDocs`, `settings`, workflow-backed assets). Source bodies live under `.aof/assets/`; reusable **global** assets live under `~/.aof` and are referenced (not copied) via `globalRefs`. Hooks targeting the `opencode` runtime render as **plugins** (`.opencode/plugins/aof-*.js`), the opencode analogue of Claude's `.claude/settings.json` hooks and Codex's `.codex/hooks.json`.

```sh
aof init                              # scaffold an empty .aof workspace
aof assets add skill code-review      # scaffold a file-backed source asset
aof assets apply --dry-run            # preview the render plan (creates/updates/deletes/drift)
aof assets apply                      # render runtime outputs + write .aof/aof.lock.json
aof assets ui                         # the local source-asset editor (Project / Global scopes)

aof project show | validate | doctor  # inspect / validate / diagnose the workspace
aof packages add gsd                  # declare a managed framework pack (e.g. GSD); install via `aof packages install`
```

`aof assets apply` is lock-driven and idempotent: it records every generated path + content hash in `.aof/aof.lock.json`, reports a `drift-warning` (and skips) when it sees a hand-edited generated file, and prunes only files it still owns. `--strict` promotes adapter warnings to failures for CI. The full DSL — overrides, workflow-backed assets, `{{skills.*}}` / `{{workflows.*}}` references, MCP/hooks/docs primitives, and the per-runtime adapter rules — is configured in `.aof/aof.config.json`; run `aof project validate` / `aof project doctor` to check it.

---

## Applications

Two optional applications live under `apps/`; the CLI (`packages/core`, installed as `aof`) works without either.

- **`apps/ui`** (`@aof/ui`) — the React/Vite front-end behind `aof work ui`, `aof mesh ui` and `aof assets ui`: one bundle, the surface chosen by URL path, talking to the backend only over HTTP/WebSocket. `yarn ui:build` builds `apps/ui/dist` (what a source checkout serves; installed payloads and release archives carry it as `ui/dist/` beside the launcher, resolved through the core asset seam); `yarn ui:dev` runs Vite on `127.0.0.1:4177`.
- **`apps/desktop`** (`@aof/desktop`) — the Tauri desktop app and its pure Rust core. See [apps/desktop/README.md](apps/desktop/README.md) for prerequisites and the `yarn workspace @aof/desktop test | check | build` scripts.

## Tests

Run the full suite — the canonical entry point:

```sh
yarn test            # = node ./scripts/test.mjs
```

This runs the unit + arch (fitness-function) + BDD-traceability tests, including the `work`, `graph`, and memory suites. `scripts/test-unit.mjs` is an older **partial** subset that omits the graph/work tests, so prefer `yarn test`.

Other entry points:

```sh
node ./test/integration/cli.mjs      # BDD feature tests — launch the CLI as an external process
yarn test:smoke:cli               # focused process-boundary smoke test
yarn ui:build                     # build the setup UI / board front-end (cross-platform wrapper)
yarn check                        # full closeout check
```

Integration feature files live in `test/integration/features/` and are intentionally black-box (reusable if the CLI ever moves off Node). New user-facing functionality should include BDD coverage in the relevant domain feature file.
