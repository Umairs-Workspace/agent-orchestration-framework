---
type: spike
number: 245
slug: aof-runs-on-a-fresh-linux-machine
title: "Can aof finish a story unattended on a fresh Linux machine, signed in with the operator's own Claude account?"
status: done
owner: architect
created: 2026-12-22
updated: 2026-12-22
depends: []
timebox: 1d
schema: 1
aofVersion: 0.1.0
---
# 245 · Can aof finish a story unattended on a fresh Linux machine, signed in with the operator's own Claude account?

## Question

On a Linux machine that has never run Claude Code, with no person present, can
`aof work start <ref> --autonomous` take one small aof story from start to a committed, verified
result, using the operator's own Claude subscription?

This is the unknown that decides whether "work on this item on a VM" can be built (see
[Design this gates](#design-this-gates)). The spike runs in Docker on the operator's laptop. It needs
no AWS account and no GitHub App.

The finding must answer each of these:

1. **Sign-in.** Does a `CLAUDE_CODE_OAUTH_TOKEN` from `claude setup-token` start an *interactive*
   Claude session with no login, onboarding or trust screen? aof drives the interactive screen, and
   the Claude Code docs do not say whether the token skips first-time login there. If a screen
   appears, which one, and what clears it without a person?
2. **Install.** What does a clean `linux/amd64` image need before aof runs? `node-pty` ships no Linux
   prebuild, so it must be compiled there.
3. **Completion.** Does the loop reach an end by itself, whether done or set aside for a person, or
   does it wait on something nobody will answer?
4. **What is left behind.** After the loop ends, what is uncommitted, and what evidence sits outside
   the repository (`~/.aof`, `~/.claude`) and would be lost with the machine?
5. **Time and size.** How long do install, the story and its checks take? What are peak memory and
   disk?

## Known before starting

- **aof removes the sign-in today.** `isSessionAttachmentKey`
  (`packages/execution/src/session-model.mjs`) strips every `CLAUDE_CODE_*` variable before a session
  starts. Measured 2026-12-22: `CLAUDE_CODE_OAUTH_TOKEN` and `CLAUDE_CODE_USE_BEDROCK` are stripped;
  `ANTHROPIC_API_KEY` is kept. The session driver, the conversation session and the model ask all use
  this rule. The spike patches it in its own throwaway copy. The shipped fix is a separate story.
- **The loop does not commit everything.** It commits its own refine writes and its lanes, and leaves
  other changes to the operator.
- **CI already runs the suite on Linux** (`.github/workflows/test.yml`), so its install steps are the
  starting point for the image.

## Timebox

- Box: `1d`. At the boundary, stop and record the best available finding. More time needs explicit
  re-scoping.
- Stop early if sign-in cannot work without a person. That alone answers the question. Record whether
  `ANTHROPIC_API_KEY`, which aof already passes through, gets further.
- Use one small story and a disposable clone. Nothing the run produces is merged. Chosen: the backlog
  story `init-config-turns-discovery-on`, which is not refined, so the run covers refine as well.
- The operator runs `claude setup-token`. The token is given to the container at run time and never
  written to the image, the repository, a log or this document.

## Investigation

### 2026-12-22: the machine and the first-launch screens, before a real token

Image: `node:22-bookworm` for `linux/amd64`, plus `build-essential`, `python3`, `git`, `jq`, `ripgrep`
and `procps`, with `@anthropic-ai/claude-code@2.1.356` and an ordinary user. The container has 12 CPUs
and 7 GB of memory. The clone is commit `8ee34709`, from a git bundle, with the sign-in patch on top.

| Setup step | Time |
|---|---|
| Clone | 12 s |
| Install (`scripts/prepare-worktree.mjs`) | 43 s |
| Compile `node-pty` | 39 s |
| Build the UI | 125 s |

aof starts there. The checkout is 577 MB and the Yarn cache 345 MB.

Interactive `claude` was started in clean homes with a dummy token, and no keys were sent:

| Home | First screen |
|---|---|
| No token | Theme picker, waiting |
| Token | Theme picker, waiting |
| Token, folder trusted (what aof writes) | Theme picker, waiting |
| Token, folder trusted, `hasCompletedOnboarding: true` | "New MCP server found in this project: hyperagent", waiting |

- **The token does not skip first-run setup.** `hasCompletedOnboarding: true` in `~/.claude.json` does.
  Nothing in aof writes that key.
- **A project's `.mcp.json` server stops a fresh machine too.** `aof work auto-approve --trust
  --decline hyperagent` is the existing answer. It writes the git-ignored `aof.config.local.json`, so
  a clone never carries it and the runner must run it. Whether it clears the prompt is for the real
  run to show.
- `claude auth status` answers `loggedIn: true` for the dummy token, so it cannot be used to check that
  a sign-in works.
- A backlog item must be promoted before `aof work start` will plan it.

### 2026-12-22: the real token

- A real `claude setup-token` token answered a one-line `claude -p` call on the fresh machine in under
  4 s. A call like this is the sign-in check the runner needs, since `claude auth status` is not one.
- `aof work start 245 --autonomous` then started its first interactive session with no person present.
  With `hasCompletedOnboarding` set, `auto-approve` run and the sign-in patch in place, no screen
  stopped it: Claude was answering within about 20 s. aof wrote the folder trust itself. **Question 1
  is answered: yes, with those three things in place.**

### 2026-12-22: the loop, first run

The container's clone numbers the test story 245 too. That is a different item from this spike.

`aof work start 245 --autonomous` ended by itself after 514 s with exit code 0, "245 — loop done" and
no open question. **The story was not built.** Only assess and refine ran. Its status was
`in-progress`, its plan still required build and verify, and the diff held planning files only.

- **Cause, and it is not Linux.** `aof work next <ref>` answers `state: done` for a standalone story
  whatever its status. The same commit gives the same answer on macOS for `not-started`,
  `in-progress` and `in-review`. `nextWork` (`packages/work/src/readiness.mjs`) walks `isDriver` items
  only, and `isDriver` (`packages/work/src/dependencies.mjs`) leaves a parentless story out. Refine
  runs because the loop finds unrefined stories another way. After it, `decideLoopPhase`
  (`packages/work-loop/src/engine.mjs`) reads `next.state === "done"` as the end of the loop.
- **Consequence for the runner.** Exit code 0 and "done" are not proof. The runner must read the item's
  own status and its remaining plan steps before it reports success or destroys the machine.
- The refine itself was sound: a contract with 15 scenarios and outlines, and three recorded
  decisions, with doctor and validate clean by the session's own report.
- Usage, at aof's list-price estimate: assess $0.54, refine $1.61. The model was `claude-sonnet-5-6`,
  the container's default, because no model is set in the repo's config.
- Memory in use peaked near 2.3 GB for the whole Docker VM. Disk grew by 5 MB.

Build and verify were then run with `aof work drive build` and `aof work drive verify`.

### 2026-12-22: build and verify

| Step | Time | List-price estimate |
|---|---|---|
| Assess and refine (`aof work start`) | 8 min 34 s | $2.15 |
| Build (`aof work drive build`) | 24 min 34 s | $4.53 |
| Verify (`aof work drive verify`) | 32 min 16 s | $2.28 |
| **Total** | **about 65 min** | **$8.97** |

Both drives finished with no person and no open question, and the story reached `done`. Memory in use
peaked at 2.5 GB for the whole Docker VM, load at 3.0, and disk grew by 532 MB. Standalone acceptance
ran 38 named suites. It did not run the whole-tree regression gate.

**Everything built was left uncommitted**: six source and test files, the verification and outcome
records, and a new backlog chore. The only commit was the loop's refine commit. Outside the repository
were 52 MB in `~/.claude`, 8 MB of it session transcripts, and 896 KB in `~/.aof`.

**Checked independently on macOS**, against a copy of `8ee34709` without the change:

- `examples-config-gate` passed 28 of 28 and `work-init-config` 24 of 24. The new case in
  `operator-aware-beat` passed.
- The run said 16 cases in six suites, plus one native case, already failed. All seven files were run
  on both copies, and each failed exactly the same cases on both. The failures are the repository's,
  not the change's. macOS shows 10 failures in `codex-ownership`, where the run listed 8.

## Finding

**Yes, aof can finish a story unattended on a fresh Linux machine signed in with the operator's own
Claude account, but not through `aof work start` today.** The driven phases delivered a correct,
tested change. Two aof defects and three machine-setup steps stand between that and a usable runner.

1. **Sign-in: works,** with three things in place: `CLAUDE_CODE_OAUTH_TOKEN` let through aof's
   environment scrub; `hasCompletedOnboarding: true` in `~/.claude.json`; and
   `aof work auto-approve` run on the machine to answer trust and project MCP servers. Prove a sign-in
   with a small real call, because `claude auth status` accepts a dummy token.
2. **Install: works.** A Node 22 image needs a compiler toolchain and Python for `node-pty`. Setup took
   3 min 40 s, most of it cacheable in an image.
3. **Completion: the loop is wrong.** For a standalone story it stops after refine and reports success
   with exit code 0. `aof work drive build` and `verify` do finish. A story inside a milestone was not
   tested.
4. **Left behind: almost everything.** aof commits nothing after refine on this path, so a destroyed
   machine would lose the whole build.
5. **Size: small.** 4 vCPU and 8 GB should hold a story of this size. A whole-tree gate was not
   measured and may need more.

One story, run once, is the whole sample.

## Outcome / Next

Before a runner is built, as separate items:

- **Fix the sign-in scrub** so `CLAUDE_CODE_OAUTH_TOKEN` and `CLAUDE_CODE_USE_BEDROCK` reach a session.
- **Fix the loop for a standalone story,** and make it impossible to report `done` while the item's own
  status or plan says otherwise.

Then the runner, which must:

- prepare the machine (onboarding flag, `auto-approve`, a real sign-in call) and fail in seconds when
  that does not work;
- judge success from the item's status and plan steps, never from the exit code;
- commit and push whatever is left, at checkpoints and at the end, whether the work passed or not;
- keep the session transcripts and logs, which no branch carries.

## Design this gates

Agreed in discussion with the operator on 2026-12-22, except where marked open. None of it is built,
and the names are proposals.

**The feature.** "Work on this item, in this project, on a VM." The machine does the work, checks what
it can, commits and pushes a branch, and is destroyed. Running several projects at once is the same
request made several times, not a separate mode.

**Who does what**

| Lambda | aof on the VM | The operator's CLI |
|---|---|---|
| Start, queue or return an existing run | Refine, build, review, verify | Run, status, logs, stop |
| Enforce VM and spending caps | Commit and push the branch | |
| Issue short-lived GitHub tokens | Report progress | |
| Open the pull request | | |
| Destroy finished, stuck or overdue VMs | | |

The operator wants as much as possible in Lambda. It manages the machine and never decides what to
build or whether work passed.

**Proposed rules**

- **One fresh VM per job in the first version.** A request for an item already running returns that
  run. A second item in the same project queues. A VM is never reused across projects. The VM asks
  Lambda for more work before it shuts down, so same-project reuse can be added later without changing
  the VM.
- **Three ways to be destroyed:** shutdown means terminate, a timer inside the VM, and a regular
  Lambda sweep for overdue or silent machines.
- **State** is a small DynamoDB table, which also stops one job starting twice.
- **Separate Lambda functions for the operator and the VM,** so an agent cannot start machines or
  touch another run. The CLI invokes Lambda directly. A public endpoint waits until jobs start from
  somewhere other than the CLI.
- **GitHub access extends the mesh's GitHub App support** (operator, 2026-12-22).
  `createGithubAppMintProvider` and `createGithubAppPushMintProvider`
  (`packages/mesh/src/clone-credential-provider.mjs`) already issue single-repository read and write
  tokens. New work: hold the App key in AWS and open the pull request, which no code does today. A
  write token can reach any branch, so `main` needs branch protection.

**Open**

- AWS account and region. Check the EC2 vCPU quota first, because a new account may not allow one
  8-vCPU machine.
- Claude sign-in for several VMs at once. They share one subscription's limits, and Anthropic's terms
  do not clearly cover it. Sign-in should be a per-run choice so Bedrock or an API key can be used.
- Which GitHub App identity to use. This laptop's aof config names none (checked 2026-12-22).
- Continuing a half-finished run on a second machine. Run records are in git, but Claude's
  conversation history is not.

**Order after this spike:** ship the sign-in fix; build the runner (clone, run, commit, push, report)
in Docker; add AWS; then a prebuilt image, same-project reuse and other ways to start a job.
