---
doc: state
---
# 225 · A version 2 project loses nothing a version 1 project has — State

## Progress

Broken down 2026-12-08 into six stories. ADR-001 to ADR-005 are in `ARCHITECTURE.md`.

- **00 (PR #31): done.** Assimilated 2026-12-08 from `d9e44161`. Its Blocker (the version 2
  `verify`, `continue` and `review` lacked milestone 222's code review) was fixed the same day by
  `aof:continue 225/00`, and the story was accepted by `aof:verify 225/00` the same day.
- **01, 02: contracted 2026-12-08** (`aof:refine 225/01-02`), three tasks each, with a build brief.
- **03, 04: contracted 2026-12-08** (`aof:refine 225/03-04`): 03 has two tasks, 04 has three, and
  each has a build brief. Neither example map applies.
- **05: not started.** No contract yet.
- **06: added 2026-12-08** at 02's Contract, by the operator's answer to `225/02 Q1`. Not refined.

## Notes & decisions in flight

- 2026-12-08, 225/04 Contract: **the prompt audit reads every OpenCode agent's grant as empty.**
  The OpenCode rendering writes a `permission:` block in place of `tools:`, and rule one reads only
  `tools:`. Measured by rendering this bundle: 6 false warnings at version 1 (the OpenCode architect,
  whose block allows `bash`) and 3 more at version 2 (both build helpers). ADR-004 §3 routes the
  helpers as agents at version 2 orchestrated, which is also the version 2 default, so those 3
  would be errors on every default version 2 project with OpenCode. ADR-004 §2 already requires the
  grant read per runtime, so 04 ratifies the fix in its own Contract as task 01, not as a new ADR.
  The three new map rows find nothing in PR #31's version 2 text.
- 2026-12-08, 225/03 Contract: ADR-002 §3's "an agent the base member already scopes" is read as
  any base member, which the "exactly one member per agent" invariant needs. Every overlay refusal is
  coded `frozen-set-overlay-invalid`. `acd-bundle-membership` joins 03's `files:`, because it fails on
  the new overlay file until it is listed as bundle machinery.

- 2026-12-08, 225/02 Contract: **the miner counts every transcript row, and Claude Code repeats a
  message's `usage` on each of its rows.** Agent output in `aof work observe` is 2 to 5 times too
  high, and run records' `spend` and cost are too (story 00's run: 80,019 output tokens recorded,
  about 23,960 counted once per message). Measured over 60 recent transcripts: rows sharing a
  `message.id` always carry identical usage. 02 counts each message once in the report (ADR-003 §6,
  amended). The operator chose a new story, 225/06, for the run records (`225/02 Q1`).
- 2026-12-08, 225/01 Contract: ADR-001 §3 amended. A twin names its brief's runtimes within
  `claude` and `opencode`, so the design-system designer twin is Claude-only and no practice's
  reach widens. `practice-brief-only` is per practice and runtime, a technical default recorded in
  01's Notes. 01's example map is not applicable. 02's has one business question, answered.
- 2026-12-08, 225/01 Contract: two existing controls must learn the version,
  `acd-runtime-scoped-prose` (it loads every scoped fragment at version 1) and possibly
  `acd-fragment-lands-on-every-runtime`. Both are in 01's `files:`.

- 2026-12-08, refine: the SPEC's "inert keys" premise does not hold while the role agents are
  installed. At version 2, `work.agents.productOwner` is still read by `shatter`, `add-milestone`,
  `insert-milestone`, `add-story` and `insert-story`. ADR-005 reports these keys as narrowed, naming
  what each still reaches, rather than as inert.
- 2026-12-08, refine: 00 must be assimilated from `d9e44161`. `aof:assimilate-code --committed` reads
  `HEAD`, so run it before anything else is committed on `feature/prompt-version-2`, or the
  assimilation reads the wrong commit.
- 2026-12-08, refine: `docs/prompt-version-2.md` is deleted in the working tree, and its text now lives
  at `wiki/planning/work-prompts-v2/prompt-version-2.md`. 225/01 updates that copy.
- 2026-12-08, refine: graph grounding. `aof graph build .` (code-only, egress none, built
  2026-12-08T18:05:45Z, 24,095 nodes). `aof graph impact` confirmed that the four seams are separate:
  `observe.mjs` has no dependents outside its binding and tests, `prompt-layer.mjs` none outside its
  binding and `audit.test.mjs`, and `frozen-set.mjs` and `bundle-compose.mjs` meet only in `bundle.mjs`.
  That shared file is why 01 and 03 are built one after the other.
- 2026-12-08, refine: memory recall. The architect recall honoured 198/ADR-001 (ADR-001 mirrors its
  `runtimes` field) and m55 ADR-004 (ADR-002 keeps the frozen set a compiled declaration that refuses
  what it cannot compile). It honoured the 193/04 near-miss R2 as FF-22501's content leg. The product
  owner recall returned the 219/05 near-miss R3 (an installed file never receives a fix). It was
  judged irrelevant, because the frozen-set overlay is read from the package and never installed.
- 2026-12-08, refine: no UI surface (the observe report is CLI text), so no DESIGN.md and no mocks.
  No blocking unknown, so no RESEARCH.md. Security and compliance do not apply, because nothing here
  touches personal data or adds an attack surface.

- 2026-12-08: framed from PR #31 and the role-agent audit (`wiki/planning/work-prompts-v2/`). The
  operator confirmed Codex is part of the work (`codex-prompt-v2`), the default flip waits on the
  spike, and the spike runs in target repos the operator names, not this one.

## Feedback (for retro)

- 2026-12-08, 225/00 continue: **story shape (operator).** 222's code review prose now lives in two
  hand-kept copies, the version 1 lifecycle texts and the version 2 ones, and nothing ties a version 1
  edit to version 2. That is how finding 1 happened: #30 edited version 1 while #31 was open. The new
  `prompt-version` case pins 222's words only, so the next version 1 change can drift the same way.
  The story would state: a change to a version 1 lifecycle command that the overlay replaces fails a
  control until the version 2 text is reviewed against it (for example, the overlay records the
  version 1 hash it was last reconciled with).
- 2026-12-08, 225/00 continue: **recorded Nit.** `config-inspect.mjs` passes the validated version
  through a closure variable (story finding 2; RETROSPECTIVE R2). Unchanged.
- 2026-12-08, 225/00 continue: **recorded Nit, outside this story.** `verify.md`, in version 1 and
  version 2 alike, has its "Testing step" block spliced into the middle of a sentence in the
  spike/chore paragraph ("never through the `<process>` … ` steps below"). The source asset carries
  it, so every rendered verify does too.
- 2026-12-08, 225/00 continue: **read set incomplete.** The build needed the version 1 pins of 222's
  prose, which `reads:` does not name: `test/loop/autonomous-shell-out-prompt.test.mjs`,
  `test/work/story-context-contract.test.mjs` and the 222/01 case in
  `packages/core/test/bundle-runtime-variants.suite.mjs`, plus `wiki/work/TESTING.md`.
- 2026-12-08, 225/00 continue: `aof test --failed` once reported `prompt-version` failed on tree
  `3dc2893` while `scripts/test-shard.mjs` ran it 21 of 21 green, and a `--fresh` named run then
  answered green on the same tree. Its output named no failing case.

- 2026-12-08, 225/01 continue: **wrong scenario, flagged and not edited.** Task 01's "A twin does
  not widen the runtimes a practice reaches" says design-system "reaches Claude Code and Codex at both
  versions" and that an OpenCode-only version 1 project with it on "is still told
  `practice-no-effect`". Neither is true before or after this story: design-system ships a template
  variant (`design-system-design-template`), which reaches every runtime, so `practiceRuntimes`
  reports no runtimes for it (no shipped practice reports any) and the doctor never tells
  `practice-no-effect` for it. The case holds the scenario's intent instead: the twins change no
  shipped practice's runtimes at either version, the OpenCode-only project is told exactly what it
  was told without the twins, and a Claude-only twin on 198's scoped "notes" practice leaves it
  Claude-only and still `practice-no-effect` on OpenCode.
- 2026-12-08, 225/01 continue: **declared sets short.** `files:` lacked two package suites the twins
  necessarily touch, because each enumerates its practice's fragments exactly:
  `packages/specification-by-example/test/discovery-fragments.suite.mjs` and
  `packages/design-system/test/practice.suite.mjs`. It also lacked what FF-7106 requires of a story
  adding a bundle member, which is `packages/acd/assets/manifest.json` and
  `.codex/aof/workflows/workflow-contract.md` (both regenerate unchanged, because this repo renders
  version 1). All four are now declared. `reads:` lacked
  `packages/core/src/application/bindings/work-audit/prompt-layer.mjs` (the audit's import seam for
  task 01's duplicate-sentence case). This is 127/01 R3's species again, found by the build this time.
- 2026-12-08, 225/01 continue: **controls amended.** FF-19802 loads each fragment at a version it is
  for. Its "deleted" render drops a `replaces` that points at the deleted fragment. Its on-leg turns
  off a replacer's practice, and its off-leg turns off every practice sharing the fragment's keys
  (operator-aware's keys hold discovery's). None of those cases arose before, because no
  runtime-scoped fragment was replaced or shared a practice's keys until the twins.

- 2026-12-08, 225/01 review close: **story (operator).** `wiki/reference/practice-prose.md`, the
  page a practice author writes from, does not say how to write a version 2 twin (`promptVersions`,
  its load refusals, that a twin names the runtimes its brief reaches, and what `practice-brief-only`
  means). The page is at 149 of its 150-line budget, and 192/198's cases pin its sections. The story
  would state: the page answers how a fragment names its prompt versions, with a specimen the loader
  accepts, and its refusals list names the `promptVersions` refusals, within a budget the story sets.
- 2026-12-08, 225/01 review close: **recorded finding.** `PROMPT_V2_SESSION_RUNTIMES`
  (`packages/core/src/work/bundle-compose.mjs`) names the runtimes whose session reads version 2
  text, `claude` and `opencode`. When codex-prompt-v2 (227) gives Codex its version 2 bodies, it must
  add `codex` there, or `practice-brief-only` stays silent for a Codex project whose practice prose
  reaches only briefs.
- 2026-12-08, 225/01 review close: **fixed.** Both architect twins said again, in their own words, the beat's rule
  that only a `technical` question takes a documented default; that sentence is gone, and the twins
  carry the ADR rule alone. `contributionFaults` defaulted `promptVersionNames` to `[1, 2]`, a second
  copy of `PROMPT_VERSIONS`; it now defaults to `[]` as `runtimeNames` does, and the loader hands the
  list in.

- 2026-12-08, 225/02 continue: **E9's expected figure contradicts R3; flagged for verify, neither
  edited.** E9 expects story 00's session to give about 23,960 inline output tokens across 37
  messages. That is the whole session. R3 and task 01's window outline count only the messages inside
  the run's start and end (a message at 09:59 for a run from 10:00 counts 0). Measured on this
  MacBook (`aof work observe 225/00 --json`): `inlineOut` 21,420, which is the 32 messages between the
  run's mint (18:32:27) and its close (18:38:10). The other 5 messages, 2,540 tokens, are the minute
  before the mint and the report after the close. The rows add to 82,119, so the per-message rule
  holds. Verify decides whether E9's figure or the window rule stands. A window that covers the whole
  session would contradict R3's boundary rows.
- 2026-12-08, 225/02 continue: **declared write set changed.** `files:` named the native
  `test/work/lifecycle/work-observe.test.mjs`, which the array runner deliberately leaves unregistered
  (the m43/04 `UNREGISTERED_BASELINE`), so a case there would gate nothing. The story's cases are in a
  new registered suite, `test/work/lifecycle/work-observe-tiers.test.mjs`, spread by
  `test/work/lifecycle/index.mjs`; both are now declared. `STORY.md` Notes also repeated the line
  "Shares no file with any sibling story", which is now removed.

- 2026-12-08, 225/02 review close: **recorded Nit.** `createWorkObserver` now returns `AGENT_TIERS`,
  `collectInlineOutput` and `inlineMessages`, but core's assembled observer
  (`packages/core/src/application/bindings/work/observe.mjs`) lists its pass-through names by hand
  and does not carry the three. The story's suite reads them from `@aof/work/observe` directly. No
  reader of the assembled observer needs them yet.

- 2026-12-08, 225/03 build: **the declared read set was incomplete.** A new file under
  `packages/acd/assets/` meets the tree census in `test/bundle/bundle-asset-manifest-complete.test.mjs`,
  which reads the git index: an untracked bundle file is a red there. Neither `reads:` nor `files:`
  named the census, and the build found it by its failure. The overlay is marked intent-to-add
  (`git add -N`) so the census sees it ship; it is committed with the story. The census was also
  answered from its content record after the index changed, since the index is not part of the
  recorded content, and was re-run with `--fresh` for that reason.

- 2026-12-08, 225/04 build: **the declared write set was incomplete, by three files.** Telling a
  helper from a role in `resolveRoleRouting` needs the helper list on the command's factory, which
  core assembles: `packages/core/src/application/bindings/work-audit/prompt-layer.mjs` and
  `.../bindings/commands/audit.mjs` (both in `reads:`) now pass `HELPER_AGENTS` through. And the
  routing's new `@aof/contracts/agent-mode` import is pinned by the package import allow-list in
  `test/bundle/yarn-installation.test.mjs`, named by `TESTING.md` and by neither list. The helper
  list is a `HELPER_WORDS` block that `ROLE_WORDS` spreads, so no id is spelled twice; the
  role-map control admits that one block, as PLAN.md offered.
- 2026-12-08, 225/04 build: the OpenCode grant is read from the `permission:` block of any agent
  document with no `tools:` key, not only one under the OpenCode root. Naming the runtime would put
  `.opencode` in `prompt-layer.mjs` through `RUNTIMES.opencode`, which
  `acd-duplication-rule-states-its-blindness` forbids. Only the OpenCode rendering writes that
  block, and Codex agent documents are `.toml`, which the corpus does not read.
- 2026-12-08, 225/04 review close: **fixed.** The OpenCode permission reader read every indented
  line, so a hand-written per-tool pattern map (`bash:` over its own `"*": deny`) overwrote the
  block's `"*"`. It now reads only the block's own level, and counts a tool whose entry is a pattern
  map as granted, so the rule under-reports there. Pinned by a 225/04 task 01 case.
- 2026-12-08, 225/04 build: **process slip.** The near-miss recall ran after the build, at the
  review close, not before it; the recorded observation's verdicts are judged against the finished
  build (`10/R1`, a guard contradicting an ADR's need, was met and reconciled in-build).
- 2026-12-08, 225/05 build: **the declared read and write sets were incomplete, by three files.**
  (1) `aof project validate`'s text face printed only a warning COUNT for a valid config, so the
  task 00 `@manual` ("each warning names its key … the commands it still reaches") could not pass:
  `packages/core/src/application/bindings/commands/validate-shared.mjs` now prints each warning as
  `warning: <path> <message>` under the count, the shape its invalid branch already used; pinned by
  a 225/05 case in `test/command/config-inspect.test.mjs`. (2) Editing `config-inspect.mjs` left
  its two audited child-process stamps stale in `scripts/workspace-runtime-audit.json` (199 04 cases
  in that same test file); re-stamped, both calls byte-identical. Neither file is in `reads:`/`files:`.
- 2026-12-08, 225/05 review close: **recorded** (Important). The narrowed-key pass reads the
  project's runtimes from `raw.runtimes`, defaulting to `["claude"]` as PLAN.md says. A project
  initialised with `--runtime codex` and no `runtimes` key records its runtimes only in the lock, so
  its productOwner warning is judged on Claude Code's render. Harmless today (productOwner's lists
  agree across runtimes, and a role entry is judged on the runtimes it is applied to), but the lock
  is the truer source. Shape if wanted: a story to read the installed runtimes from the lock.
- 2026-12-08, 225/05 build: **process slip, the same as 225/04's.** The near-miss recall ran after
  the build; its verdicts (225/00 R2 honoured: the pass reads the version from `raw`, not from
  `validatedVersion`) are judged against the finished build.
- 2026-12-08, 225/06 build: E2 (`@manual`, agent-run on this MacBook): a scratch run settled from a
  copy of transcript `8b19308b` stamps 23,960 output, 37 turns, 50 tool calls and $2.0556
  (`price-table-2026-08-v1`), against the 80,019 output / $5.66 225/00's record carries. The new
  cases were red against HEAD's `spend.mjs` (9 of 11; E3 and the read case are guards that pass
  either way), green with the fix. For `VERIFICATION.md`.
- 2026-12-08, 225/06 review close: **recorded** (Important). "Count a message once by its
  `message.id`" now has two homes: `packages/work/src/observe.mjs` `messageKey` (225/02) and
  `packages/execution/src/spend.mjs` `parseTranscriptText`. They agree today; one shared helper in
  `@aof/contracts` would keep them agreeing. Shape if wanted: a story to move the rule there.
- 2026-12-08, 225/06 review close: **recorded** (Nit). A message whose rows straddle a resume
  snapshot is counted by both the run before the snapshot and the resumed run, since the slice
  carries no ids from before it. Rare (the snapshot is taken between turns).
- 2026-12-08, 225/06 continue: the story's run minted with no session (`sessionId: null`); 225/05's,
  minted seconds earlier in the same session, captured it. Unattributed rather than misattributed,
  the 210/02 R1 / 165/03 R3 family; the recall's process slip is the same as 225/05's.

## Verification

- [ ] `@executable` suite green
- [ ] Fitness functions green
- [ ] `@manual` signed off
