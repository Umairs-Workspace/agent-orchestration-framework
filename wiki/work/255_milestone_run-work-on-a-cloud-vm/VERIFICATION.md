---
doc: verification
---
# 255 · Run a work item in the cloud — Verification

## Verification evidence

All of this ran on 2026-12-28, on the source as accepted. What was run for 05 is of 2026-12-28 and 29, and for 06 of 2026-12-29.

### 00 to 04 — the cases that need no machine

- **`yarn workspace @aof/cloud test:linux`**: the 11 files of `packages/cloud/test/` in a Linux container, Node 24.14.1: 96 passed, 0 failed, 30 s.
  Linux is what a VM runs.

| Suite | Cases | verifies → |
|---|---|---|
| `check`, `settings` | 6 | `00/tasks/00` |
| `pool` | 7 | `00/tasks/01` |
| `run`, `push-key` | 11 | `01/tasks/00`, `01/tasks/01` |
| `supervisor`, `exec` | 7 | `02/tasks/00`, `02/tasks/01` |
| `supervisor-secrets` | 4 | `01/tasks/01`, `02/tasks/02`, `03/tasks/01` |
| `supervisor-keeps` | 5 | `01/tasks/01`, `02/tasks/00`, `02/tasks/02` |
| `save` | 23 | `03/tasks/00`, `03/tasks/01` |
| `collect` | 33 | `02/tasks/01`, `04/tasks/00`, `04/tasks/01`, `04/tasks/02` |

- On this Mac nine of the 11 files passed as well. In `supervisor` and `supervisor-keeps` three cases each ran out of time. macOS was holding back every
  new program: `node -e 1` alone took 149 s.

### 01 to 04 — real machines, as far as containers are real

- **`yarn workspace @aof/cloud test:container`**: 5 passed, 0 failed, 227 s. SSH, git, the installed aof, its loop and the pool's rules are real. Claude is a
  stand-in, and the pool is Docker. `verifies → 01/tasks/01, 02/tasks/01, 03/tasks/00, 04/tasks/00, 04/tasks/01`

| Measured | Result |
|---|---|
| Preparing a machine with nothing on it, beside another | 133 s |
| Preparing it again | 3 s |
| Work lost when a VM is killed just before a save, saving every 10 s | 12.0 s in the main checkout and in a lane |
| The same, once that VM was started again and collected | 1.0 s and 1.0 s |

### 05 — the cases that need no session

- **`yarn workspace @aof/cloud test:linux`** on commit `fecd63ab`: 134 passed, 0 failed, 55 and 79 in two containers side by side. `claude` and `claude-check` hold the
  scenarios of `05/tasks/01` and `05/tasks/02`, and `claude`, `check` and `run` those of `05/tasks/00`. `verifies → 05/tasks/00, 05/tasks/01, 05/tasks/02`
- **`yarn workspace @aof/cloud test:container`**: 5 passed, 0 failed, on `a5af8d19`. The VM route kept working under its new names. Later changes touch only the
  message, the check's text and the README of the Claude route.
- **`aof test … --item 255`** on the six files of `test/arch/cloud/` and `command-core-contract`: passed. `packages/core/test/application.test.mjs`: 4 passed.
- `acd-source-directory-budget` is red for three folders outside this milestone, with the same messages on a clean copy of `fecd63ab`. `packages/cloud` is within its limits.
- Three independent reviews at build, structural, behavioural and craft, found no blocker. Their findings were fixed with tests before the story went to
  `in-review`, and what is left for 255/06 is in STATE.md.

### 05 — a real session in Claude's cloud

On 2026-12-28 and 29 the operator ran `aof cloud claude run <ref>` in their own terminal, on a documentation chore in a private repository that the
Claude GitHub App covers. `verifies → 05/tasks/02, the @manual scenario`

| Looked at | Result |
|---|---|
| The start | The run's branch was pushed, and `claude --cloud` printed the session's link and returned to the shell by itself |
| The operator's checkout | Unchanged: the same commit, nothing modified |
| Which branch the session worked on | It had been started from an older pushed commit, and switched to the run's branch as the message says |
| The first two hours | Nothing was pushed. The session was waiting for the operator's consent (F-37) |
| The first commit | About half a minute after the operator had answered, "machine checked", with what was missing and a `Claude-Session` line |
| Pushing to the run's branch | Allowed. No other branch was made |
| `aof cloud status` | Shows the session's link |
| The work | The session put aof on the machine itself and accepted the item two minutes after the answer, in 4 commits, each with the link |

### 06 — the cases that need no session

All of this ran on the working tree over commit `f634b9b0`, with the fix for F-39 in it.

- **`yarn workspace @aof/cloud test:linux`**: 190 passed, 0 failed, 34 s. A bare repository stands in for GitHub, and scripts for `claude` and `gh`.

| Suite | verifies → |
|---|---|
| `claude-follow` | `06/tasks/00`, `06/tasks/01` |
| `claude-collect` | `06/tasks/02`, and one whole run from start to collected work |
| `claude`, `collect` | that 05 and the VM's `collect` still hold, now that both places share `bring-home.mjs` |

- Each scenario and each row of its Examples was traced to a case by reading both. None is missing.
- **`yarn workspace @aof/cloud test:container`**: 5 passed, 0 failed, 157 s. The VM route still works.
- **`aof test … --item 255`** on the six files of `test/arch/cloud/` and `command-core-contract`: passed. `packages/core/test/application.test.mjs`: 4 passed.
- **The security review** the plan asks for: run `20261229T171236924Z-0007`, over the whole change since `f634b9b0`: clean, no findings.
- **On a real run, looking only**: `aof cloud status` and `aof cloud logs` read the finished run of 05 from GitHub, as `done`, with its link and its commits.
- Three suites are red, with the same messages on a clean copy of `f634b9b0`: `acd-source-directory-budget` (`packages/work/src/guardrails`, `packages/core/src/application`),
  `yarn-installation` (`drive.mjs`) and `acd-record-doc-map-one-home` (two files of `packages/work`). None names the cloud package. The import check of `yarn-installation` stops at its first failure, so
  it was run for the cloud package alone: it passed, and failed once an undeclared import was planted.

- **Again on commit `5d21329b`**, 2027-01-01, after the story was committed and another branch merged: `test:linux` 190 passed, `test:container` 5 passed, and the controls, the
  command contract and `application.test.mjs` passed. `packages/cloud` is as it was reviewed.

### 06 — a real session in Claude's cloud

On 2026-12-30 the operator started `aof cloud claude run` in their own terminal, on a documentation chore in the private repository that 05 used. Nobody answered anything in
the session. `verifies → 06/tasks/02, the @manual scenario`: **not passed yet**. The run ended as `needs-you` and not as `done` (F-40).

| Looked at | Result |
|---|---|
| `aof cloud status` | `started`, `running` 48 seconds later with the session's link, and `needs-you` after 7 minutes with the whole question |
| `aof cloud claude send` | Queued 8 seconds after the first commit was seen. The next commit did what it asked, and says that it did so because of a message |
| Consent (F-37) | The session did not call the tools that ask for it, and never waited |
| The first message | It pushed to the run's branch only, rewrote nothing, and asked its question in a last commit with `Aof-Cloud: needs-you` |
| The item | The work is finished. It could not be accepted, because the machine has no `aof` |
| `aof cloud collect` | On 2027-01-01: 4 commits on the local branch, the question shown, the run's branch gone from GitHub, and the operator's commit, branch, index and files unchanged |

A second try on 2027-01-01, in the repository's own environment: **not passed either**, and again nobody answered anything. `aof` and every tool but a running Docker were there. The message was queued
after the first commit, and the next commit followed it. Seven minutes after that first commit the run was `needs-you`: two boxes of the chore could not both be met, because the whole work
stream had to be valid, no other file could change, and an older item names a file that has moved. That was a mistake in the chore, which was written for this check, and not in `aof cloud`. It is corrected, and a
scratch clone of the run's work was accepted with the corrected box.

**The third run, on 2027-01-01: passed.** Run `0101-0108-8038`, the same chore with the corrected box, in the same environment. Nobody answered a question.

| Looked at | Result |
|---|---|
| `aof cloud status` | `started`, `running` within about a minute, and `done` after 7 and a half minutes |
| The message | Sent once with `aof cloud claude send`, 11 seconds after the first commit was seen. The next commit follows it and says why |
| The item | Written, reviewed by the session and accepted with aof, in 4 commits that each name the session |
| `aof cloud collect` | 4 commits on the local branch. The run's branch is gone from GitHub, and the operator's commit, branch, index and files are unchanged |
| After it | The run is not listed any more, and `aof cloud status <run>` still says `done`, and when it was collected |

The second run was collected as well, as `needs-you`, with the same result.

### 00 to 04 — the controls and the rest of the product

- **`aof test … --item 255`** on the five files of `test/arch/cloud/` and `test/command/command-core-contract.test.mjs`: passed.
  `node --test packages/core/test/application.test.mjs`: 4 passed.
- `test/arch/testing/acd-source-directory-budget.test.mjs` and `test/bundle/yarn-installation.test.mjs` fail, each for one cause that a clean copy of commit
  `2a80ee46` has too: `packages/work/src/guardrails` holds 11 files with a limit of 10, and `packages/work-loop/src/commands/drive.mjs` imports
  `node:child_process` and `node:util`. Neither is in this milestone's code. Both have to be settled before 255 itself can be accepted.

## Fitness functions

| id | enforced by | result | red probe |
|---|---|---|---|
| FF-01 | `test/arch/cloud/acd-cloud-pool-is-declared.test.mjs` | GREEN | Wrote `runner-hold` into the supervisor in place of the declared command: "vm/supervisor.mjs:… names runner-hold" |
| FF-02 | `test/arch/cloud/acd-cloud-config-is-machine-only.test.mjs` | GREEN | 3 plants. Read the `cloud` key from the project's config in `run.mjs`: "run.mjs: reads a "cloud" key" |
| FF-03 | `test/arch/cloud/acd-cloud-destroys-after-push.test.mjs` | GREEN | 31 plants, the reviewer's among them. Trusted a confirmed log without asking the VM: "collect.mjs: calls work safe because row.confirmed". Added `-Force`: "pool.mjs: uses -Force". Ten more plants at 06, for the branch of a Claude run, among them a removal without the check of its commit and one before the work is here |
| FF-04 | `test/arch/cloud/acd-cloud-secrets-stay-in-memory.test.mjs` | GREEN | 4 plants. Gave the push key to `ssh-add` as an argument: "vm/supervisor.mjs: exec() is given pushKey" |
| FF-05 | `test/arch/cloud/acd-cloud-saves-leave-the-loop-alone.test.mjs` | GREEN | 5 plants. Wrote a save to a branch: "writes refs/heads/${name}". Dropped `--no-optional-locks`: "lets git status write an index" |
| FF-06 | `test/arch/cloud/acd-cloud-claude-route-holds-no-secret.test.mjs` | GREEN | 8 plants. Loaded the pool in `claude/start.mjs`: "claude/start.mjs: loads pool.mjs". Gave `claude` a token: "names CLAUDE_CODE_OAUTH_TOKEN". Five more plants at 06. Opened the pool for `claude send`: ""claude send" opens the pool" |

## Findings

F-01 to F-15 come from an independent review of stories 00 to 04 on 2026-12-28. The reviewer demonstrated F-01 to F-04 with scripts. F-16 and
F-17 turned up while those were being fixed. F-18 to F-29 come from a second independent review, of the fixes, and F-30 to
F-32 from a third look by the same reviewer, and F-33 to F-35 from a fourth. F-36 is from the container suite, F-37 and F-38 are from the real session of 05, and F-39 is from the third security review of 06. What the
other reviews of 06 found was fixed during its build, and is in STATE.md. No earlier finding in the stream has the same cause.

| id | observed | type | severity | triage | routed-to | status |
|---|---|---|---|---|---|---|
| F-01 | `collect` destroyed a VM whose saves were failing, and said its work had been fetched | defect | high | blocker | 255/04, 255/03 | closed |
| F-02 | A VM that was stopped, stopping or pending, or whose lease had run out, counted as gone and was destroyed with work that was never pushed | defect | high | blocker | 255/04, 255/02 | closed |
| F-03 | A second `collect` kept the old branch, left out the later work and destroyed the VM | defect | high | blocker | 255/04 | closed |
| F-04 | A second `collect` replaced work fetched from the VM with older work from the work repository | defect | high | blocker | 255/04 | closed |
| F-05 | A run whose work held the Claude token gave up its VM at once, while its status promised 12 hours. The promise could also outlast the lease | defect | high | blocker | 255/02 | closed |
| F-06 | The supervisor died silently when it could not write its status | defect | high | blocker | 255/02 | closed |
| F-07 | A git repository inside the work was saved as an empty pointer, and reported as saved | defect | high | blocker | 255/03 | closed |
| F-08 | `run` did not check that the work repository is private and has Actions off. Only `check` did | defect | medium | blocker | 255/01 | closed |
| F-09 | `collect --pr` pushed a changed CI workflow, which GitHub runs, before anybody had seen its name | defect | medium | blocker | 255/04 | closed |
| F-10 | The job can use the push key through the agent's socket. The scenario and ADR-007 said it could not | design-gap | medium | the claim is corrected, and what limits the risk is written down | ADR-007, 255/02 | closed |
| F-11 | A push key whose id was never recorded was never removed | defect | medium | blocker | 255/01, 255/04 | closed |
| F-12 | Another run can write this run's log, and a log that said "ended" was enough to destroy a VM that was at work | defect | high | blocker | 255/04 | closed |
| F-13 | A command that ran out of time left what it had started running, and its caller waited for that | defect | medium | blocker | 255/02 | closed |
| F-14 | Part of the token could reach the status when a line was cut. Terminal codes from a VM were printed. A branch named `constructor` broke `status`. Risky files in an unmerged lane were not named | defect | low | fixed with the rest | 255/02, 255/04 | closed |
| F-15 | A run was called failed just after it had started. A moved item passed as committed. Ctrl+C did nothing while waiting for a VM | defect | low | fixed with the rest | 255/01, 255/02 | closed |
| F-16 | One file that git could not read stopped the whole checkout from being saved | defect | high | blocker | 255/03 | closed |
| F-17 | The container suite started five machines at once, and all five cases ran out of time | test-gap | low | two at a time | 255/01 | closed |
| F-18 | When the connection broke at the last step of set-up, the run was recorded as failed while the VM started the work. `collect` then destroyed that VM without asking it | defect | high | blocker | 255/04, 255/01 | closed |
| F-19 | A log that said `failed` was enough to destroy a VM that was at work: F-12 by another way | defect | high | blocker | 255/04 | closed |
| F-20 | Stashed work and a folder git could not open were neither saved nor named. A file kept by Git LFS was saved as a pointer | defect | high | blocker | 255/03 | closed |
| F-21 | `run` on a full pool let the pool destroy a stopped VM that held uncollected work | defect | high | blocker | 255/01, ADR-003 | closed |
| F-22 | One unanswered question to the pool made `collect` trust the log about a VM that was up | defect | high | blocker | 255/04 | closed |
| F-23 | Two hand-overs at once could leave a run that no later `collect` accepted | defect | medium | blocker | 255/03, 255/02 | closed |
| F-24 | `collect --pr` could publish the older branch and not mention the later work | defect | medium | blocker | 255/04 | closed |
| F-25 | A run without a readable status was `running` for ever. `collect` said to stop a run that `stop` called ended | defect | low | fixed with the rest | 255/02 | closed |
| F-26 | A key list that could not be read counted as empty, so a key could be left behind | defect | medium | fixed with the rest | 255/01 | closed |
| F-27 | Terminal codes still reached the terminal through a refusal. Once the token was replaced, nothing kept work that held the old one from being published | defect | medium | fixed with the rest | 255/04 | closed |
| F-28 | The control for ADR-003 passed with six of the reviewer's seven violations planted | test-gap | high | blocker | FF-03 | closed |
| F-29 | Smaller points: a failing `ps` read as "nothing runs", the lease counted from before the wait for a VM, a VM's new address was dropped, and a timeout could end a stranger's process | defect | low | fixed with the rest | 255/01, 255/02 | closed |
| F-30 | The warning about a Git LFS file in a stash or a removed lane was forgotten by the next saver, and the VM was destroyed. A file with its real content in it was taken for a pointer, and the advice was to remove it | defect | high | blocker | 255/03, 255/04 | closed |
| F-31 | When only the VM knew that its work had held the token, a later `collect --pr` published it | defect | high | blocker | 255/04 | closed |
| F-32 | A stash of new files was shown as "0 files changed", and its risky files were not named | defect | medium | fixed with the rest | 255/04 | closed |
| F-33 | When the hand-over was the first to find the token in the work, nothing remembered it. Once the token was replaced, `collect --pr` published the old one | defect | high | blocker | 255/04 | closed |
| F-34 | A save that had failed for a moment was reported with the advice to destroy the VM, though running `collect` again brings the work home | defect | high | blocker | 255/04 | closed |
| F-35 | Smaller points: one `git` started for each small changed file, a Git LFS pointer named when it had only moved, a repository named after its lane had gone, and a go that could arrive as the VM gave up waiting | defect | low | fixed with the rest | 255/03, 255/02 | closed |
| F-36 | Two container cases failed because macOS held back the `node` of the stand-in pool for more than two minutes. `aof cloud` said the VM was still there and to run it again | test-gap | low | the stand-in pool answers inside the suite | 255/01 | closed |
| F-37 | The session called `get_environment` and `add_repo`, tools of Claude's cloud that ask the operator for consent, and waited two hours for the answer. Nothing told the operator | defect | high | the first message says not to call them. Showing a silent run is 255/06 | 255/05, 255/06 | closed, and seen in the second real run on 2026-12-30: no wait for consent |
| F-38 | With no default environment set, Claude picked one made for another project, so this repository's setup script never ran. The check said only that Claude picks one | defect | low | the check and the README say so. Setting it is 255/07 | 255/05, 255/07 | closed |
| F-39 | A VM run whose status gives a reason that is not text ended `collect --pr` in a bare TypeError, after its branch was pushed | defect | low | fixed at verify, with a case that failed before it | 255/06 | closed |
| F-40 | The second real run could not accept its item. No default environment was set, so Claude picked one made for another project, and `aof` was not on the machine. `aof cloud claude check` said so only as a note. The same cause as 255/F-38, where the session could still install aof | defect | medium | not a blocker for 06, whose commands showed it as it was. Setting the environment is 255/07. The `@manual` scenario waits for a run in the right one | 255/07 | open |

Every finding is closed by a fix with its own scenario, except these. F-10 was a wrong claim, now corrected in ADR-007 and in 02's scenario. F-17
and F-36 were in the container suite. F-28 was in control FF-03, which now fails on all the planted violations. F-37 rests on what the session is told, and the second real run showed that it works. F-40 is open. F-29 and part of F-35 have
no scenario of their own.

## Accept decision

- **255/00 to 255/04: accepted**, 2026-12-28, at the operator's request to verify them. Every scenario has passing evidence, and the last review
  found no way for `aof` itself to destroy the only copy of work.
- **255/05: accepted**, 2026-12-29, at the operator's request to verify it. Every scenario has passing evidence, the real session among them. The operator chose
  not to wait for a second real run after the fix for F-37.
- **255/06: accepted**, 2027-01-01, at the operator's request to verify it. Every `@executable` scenario has passing evidence. Two real runs ended with a question, for a wrong environment (F-40) and for a mistake in the chore they were given. The third went from start to end without one, and was brought home.
- **255: open.** 07 is not refined yet, and 08 and 09 are not started. No VM run has used the real pool, a real Claude or GitHub: that is 08.
