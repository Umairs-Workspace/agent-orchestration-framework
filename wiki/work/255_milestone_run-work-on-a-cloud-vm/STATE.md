---
doc: state
---
# 255 · Run a work item in the cloud — State

## Progress

Framed on 2026-12-27, and the VM route was built inline the same day from HANDOVER.md. On 2026-12-28 the operator promoted it as 255,
asked for the finished VM work to be written up as stories, and for Claude's own cloud to be added beside it. The VM route is kept and
improved.

- **00 to 04** are the VM route, built in commit `223e8783` and accepted on 2026-12-28. Reviews that day found ways to lose work, and all of them were
  fixed first. VERIFICATION.md has the findings.
- **05** is accepted, on 2026-12-29, after one real session. **06** is accepted, on 2027-01-01, after three real runs. **07** has none yet.
- **08 and 09** improve the VM route.

**Built.** `packages/cloud` holds `aof cloud claude check | run`, `aof cloud vm check | run`, and `status | logs | stop | collect` for any run, with
`collect --pr`. Its `README.md` shows the config a machine needs. `ARCHITECTURE.md` says where the build changed the
design, under "Changed while building". The six controls are in `test/arch/cloud/`.

| Part | Where |
|---|---|
| The operator's side | `packages/cloud/src/`: `run`, `observe` (status, logs, stop), `collect`, `pool`, `work-repository`, `prepare` |
| Claude's cloud | `packages/cloud/src/claude/`: `check`, `start`, `message`, `status` (what a run is, and its log), `send` (a message, and `stop`), `collect` |
| Both places | `packages/cloud/src/bring-home.mjs`: what is risky, placing the branch, the draft pull request |
| The VM's side | `packages/cloud/src/vm/`: `launch`, `supervisor`, `save`, `hand-over` |
| Tests without machines | `packages/cloud/test/`, 190 cases, `yarn workspace @aof/cloud test:linux` |
| Tests in containers | `packages/cloud/test/container/`, 5 cases, `yarn workspace @aof/cloud test:container` |

## Notes & decisions in flight

**Built at 255/06** (2026-12-29).

- A run that was collected once is not refused as `running` when its session goes on: "later work can be collected too" would otherwise wait an hour.
- `collect` takes a run whose branch has gone from GitHub in any state, because nothing more can arrive there.
- `collect --pr` after a plain `collect` puts the run's branch back on GitHub first, only if there is none.
- Only the run's own line of commits is read. A merge of the main branch brings commits with other sessions' links.
- A link must look like a session (`session_` or `cse_`). `claude --cloud` takes any other text as the start of a new session.
- The record now holds the project's work folder. A run started before this has none, and `wiki/work` is taken for it.
- `claude` answers a refused message with `is archived` in its words, and the build goes by that. It was read in Claude Code 2.1.358, and no archived session was tried.

**Built at 255/05** (2026-12-28).

- A `claude` that was left with Ctrl+C or a signal is not a failed start, and its branch stays: a session may be at work. Only an error of its own is one.
- Work on the run's branch says more than how the command ended. `status` calls such a run started, whatever the exit code was.
- A session may push to the run's branch although it was started on another one. The `@manual` scenario showed it.
- **For 255/06:** a session that waits for the operator's consent looks the same as one at work: "started", with no new commit (F-37). Also, two starts of one item within the seconds of the check both pass; `status` moves its copy of the branch (`refs/aof/claude/<run>`) also when the
  session has rewritten it; and a failed start stays in the list until something can collect it.

**Asked at refine 255/06** (2026-12-29). *A real attack surface?* No new one: it reads a branch that the operator's own session wrote, runs nothing of it, and sends only what the
operator typed. *Regulated or personal data?* None. Defaults taken: quiet after 20 minutes without a first commit and 60 without a new one, a push asked for every 30 minutes, and
`collect` refuses a run at work and takes a quiet one. Two starts of one item within the same seconds stay possible, and both are listed.

**For 255/07:** a `Notification` hook in the repository could show a waiting consent question at once. Claude Code documents the hook, and nobody has tried it in the cloud.

**Asked at refine 255/05** (2026-12-28). *A real attack surface?* No new one: the route adds no secret and uses the operator's own `claude` and `gh` sign-ins, and
FF-06 holds it to that. *Regulated or personal data?* None. The code graph is older than `packages/cloud`, so the boundary was drawn from the source.

**Claude's own cloud, by hand** (2026-12-28).

| | software-factory 05 | voice-vox-core 019 |
|---|---|---|
| Setup script | 34 s, all of it passed | Passed except for cloning voice-vox-web, which the GitHub App did not cover yet |
| Machine | Docker, Postgres and a second signed-in `claude` worked | Docker worked: 14 Temporal tests and 5 Postgres tests passed |
| Result | Built and reviewed. Not accepted: its live check and the pages are the operator's | Started, and refining at 15:24 UTC |

A Claude cloud session needs no long-lived Claude token, no AWS or Tailscale access and no deploy key.

**The first live VM run** (255/08). It needs a new item: software-factory's 05, chosen on 2026-12-27, went to Claude's cloud instead. What was
decided then still holds. The run pushes to the project's own repository. The first is one hour long, to prove the VM, Claude, the saves
and `collect` on real work, and a longer one follows. A project whose board needs a sign-in, such as Linear, can't run on a VM: every
`aof` command there stops at the missing sign-in.

**Before it** (the operator's):

- Choose the item, and turn Actions off for its repository during a run.
- Make a Claude token used only for VMs, put it in the keychain as `aof-cloud-claude`, and stop using the one made for
  spike 245. It cannot be cancelled (255/09).
- Sign in to AWS again. `aof cloud check` ran the real pool's `list` and got "sign-in has expired".
- Settle the pool's own network key with its owner, in voice-vox-infra.

**Done for it:**

- The `Umairs-Workspace` organisation allows deploy keys.
- This Mac has the tools the pool needs, and its network rules were narrowed and checked on 2026-12-28. The details are the pool
  owner's, and are not kept in this public repository.

**Answered by the build:**

- The loop works in a checkout with no `origin` remote.
- A newer Node goes beside the VM's Node 20, for aof only. A project's commands get the version it names, or Node 20.
- `gh` opens the pull request when the repository is named with `--repo`. Tested with a stand-in `gh`, not on GitHub.

**Still open:**

- Deploy keys are for now (255/09). The operator would rather use a GitHub App (2026-12-28). An app token lasts one hour, so a VM
  working alone needs something to renew it without holding the app's private key. aof already mints such tokens for
  mesh clones (`packages/mesh/src/clone-credential-provider.mjs`). Settle it with ADR-004.
- No run has used a real Claude, GitHub or the real pool. The containers have a stand-in Claude, a bare
  repository over SSH and a Docker pool.
- An aof story whose tests start a terminal needs `node-pty` compiled in its checkout on Linux.
  `scripts/prepare-worktree.mjs` leaves that out on purpose, so pick a live story that does not need it, or decide
  whether a VM should compile it.
- A VM whose supervisor dies says "last reported N minutes ago" for ten minutes. After that `status` asks the VM, and calls the run `lost`.
- On this Mac, macOS can hold back a new `node` for minutes when many start. The supervisor suites then run out of time. On Linux they take seconds.

## Verification

VERIFICATION.md has the evidence of 2026-12-28. What only the first build measured, on 2026-12-27:

| What | Result |
|---|---|
| Work lost when a VM is killed just before a save, saving every 2 minutes | 105.7 s in the main checkout and 105.7 s in a lane |
| The real Claude Code (2.1.358) with a made-up token | It installed in about 13 s and refused the token (401). The run `failed` at `claude-sign-in`, with no VM and no key left |
| What `aof cloud` adds to every other `aof` command | 2 modules loaded. The rest load when a cloud command runs |

## Feedback (for retro)

- 2027-01-01, verify 255/06: the chore for the real run was checked with `aof work validate 07` only, while its last box asked for the whole stream, which was red before it. It cost a real run. Try an item's own checks before giving it away.

- 2026-12-29, build 255/06: red here and before it, and not the cloud package's: `acd-source-directory-budget` (6 cases, all `packages/work/src/guardrails`) and
  `yarn-installation/extracted kernels ...` (`drive.mjs`). The cloud rows of both were run alone and are green.
  Also `arch/FF-16801 (acd-record-doc-map-one-home)`, for `decision-challenges.mjs` and `guardrails/evaluation-packet.mjs` in the work package.
- 2026-12-29, build 255/06: the story's `files:` leave out `packages/cloud/scripts/test-linux.sh`, which names each suite, and `packages/cloud/src/collect.mjs` is missing from its `reads:`.
- 2026-12-29, review 255/06: three independent reviewers, no Blocker. Two of them found that `--pr` checked the operator's local branch for risky files and published the run's own.
  Both VM and Claude `collect` missed a workflow that was moved away, because git shows a moved file under its new name only. All of it is fixed.
- 2026-12-29, security review 255/06: no Blocker, two findings, both fixed. A CI workflow that was pushed and later taken out was never named, although GitHub may have run it. And the
  session's question went into the pull request as the operator's own words.
- 2026-12-29, second security review 255/06: no Blocker, one finding, fixed. A file's name can hold a line break and a backtick, so it could still put a mention or a "Fixes #12" of the session's into
  the draft pull request. The reason a VM run gives had the same hole. All text that is not aof's own is now indented there, and a name is always shown on one line.
- 2026-12-29, third security review 255/06: no Blocker, one Nit, fixed at verify (F-39). `openDraft` in `packages/cloud/src/bring-home.mjs` splits the reason into lines, so a VM run whose `status.json` gives a reason that is
  not text ends `collect --pr` in a bare TypeError, after the branch was pushed. aof's own supervisor always writes text.
- 2026-12-29, build 255/06: `aof` takes any argument that starts with `--` for an option, so a message cannot start with one. The refusal says so.
- 2026-12-28, build 255/05: `yarn-installation`'s import check stops at its first failure, the one in `drive.mjs`. Behind it, the cloud package had been failing
  too since it was built: three rows were missing from the allow-list. They were found by running the check for that package alone, and are fixed.
- 2026-12-28, build 255/05: a backlog item was accepted by `aof cloud run`, although its refusal was written. The view answers a backlog item by its name.
- 2026-12-28, build 255/05: red here and on a clean copy of `b1e2a271`, with the same messages: `acd-source-directory-budget` (`packages/work/src/guardrails`,
  `packages/core/src/application` and `test/loop/plan`, one file over each), `yarn-installation` (`drive.mjs`), and two cases of `application-assembly`.

- 2026-12-28, verify: two suites in this milestone's test plan are red for reasons outside it. `packages/work/src/guardrails` is one file over its limit, and
  `packages/work-loop/src/commands/drive.mjs` imports two Node modules its allow-list does not name.
- 2026-12-28, verify: `yarn workspace @aof/cloud test` gives the whole package 90 seconds, which is too short on this Mac. `test:linux` is not held to that.
