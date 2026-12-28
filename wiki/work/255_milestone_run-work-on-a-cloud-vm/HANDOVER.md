# Handover: build `aof cloud`

> Kept as the record of what was asked for. Steps 1 to 5 were built on 2026-12-27. The milestone is now 255: read SPEC.md and STATE.md.

You are building `aof cloud`: hand one work item to a fresh cloud VM, let it work with nobody present, and get the
branch back. Work in `/Users/umairbutt/Source/umair/agent-orchestration-framework`, on the operator's Mac.

The operator approved the approach on 2026-12-27 and wants it **built inline**, in your session. Do not promote,
number or refine the milestone, and do not create a chore or stories. The operator will sort out the milestone from
what you build.

## Read first

1. `ARCHITECTURE.md` beside this file. It is the design. Build it, and record any change of mind there with the
   evidence for it.
2. `STATE.md` and `SPEC.md` beside this file: the open questions, and what is out of scope.
3. `wiki/work/245_spike_aof-runs-on-a-fresh-linux-machine/SPIKE.md`: what a clean Linux machine needs. Its "Design
   this gates" section is out of date.
4. `/Users/umairbutt/Source/voice-vox/voice-vox-infra/docs/handover/aof-vm-pool.md`, Part 2: the pool's rules. Its
   script is `projects/aws/scripts/vm.ps1`. Read that repository only. Never change it.
5. `wiki/work/TESTING.md` and `AGENTS.md`: how to test here.

## What the operator decided

- One new VM per run. Your machine drives it over SSH. aof knows nothing about AWS: the pool is a set of commands
  declared in `~/.aof/aof.config.json`.
- A run gets 4 hours by default and 12 at most. A VM whose final push failed waits up to 12 more.
- **Work must never depend on a VM staying alive.** The VM commits and pushes constantly, by itself.
- Later, not now: running test suites on the pool, starting jobs from GitHub or Discord, the board.

**Not confirmed yet:** the VM pushes to a private repository that holds only cloud work, and not to the project.
ADR-004 gives the reasons. Build the target as a setting (`cloud.workRepo`), so either answer works.

## The commands

| Command | Does |
|---|---|
| `aof cloud check` | Says whether this machine is ready: pool commands, AWS sign-in, SSH, work repository, token command. Creates nothing. |
| `aof cloud run <ref>` | Creates a VM, prepares it, starts the item, prints the run id and returns. `--hours`, `--vcpu`, `--wait-for-vm <minutes>` |
| `aof cloud status [<run>]` | What each run is doing, its last push, and its result. Works after the VM has gone. |
| `aof cloud logs <run>` | The end of the run's log |
| `aof cloud stop <run>` | Asks the loop to stop, saves, and ends the run |
| `aof cloud collect <run> [--pr]` | Fetches the branch, names risky changes, removes the push key, destroys the VM. `--pr` publishes a draft. |

All take `--json`. The results and their meanings are in ADR-006.

## Build it in this order

Each step ends with something that works. Write the failing test first.

1. **The pool, faked.** A new `packages/cloud`, the machine-only `cloud` config key, and the declared commands. The
   test pool is a small script that starts and removes local Docker containers running `sshd`, and answers in the
   pool's own JSON. Cover the refusals too: `cap`, `leased`, `not-ready`, and an expired AWS sign-in (exit 3, no
   JSON). `aof cloud check` works at the end of this step.
2. **Prepare a machine.** ADR-005's steps, each one skipping what is already there. A failure names its step and
   destroys the VM.
3. **Save and push.** Build this before the job itself, because it is what the operator cares about most. Test it
   against a local bare repository. It has to survive a killed container, a failing push, a lane worktree appearing
   and going, and a commit by the loop between two saves.
4. **The supervisor.** Starts the item, renews the keep-awake, saves, keeps time, and reports a result from the
   item's status and open questions.
5. **`status`, `logs`, `stop` and `collect`.** Then `collect --pr`.
6. **The live run.** One small aof story on a real pool VM, once the list below is clear.

## Things that will catch you out

- `aof work start` exits 0 when it halts. Read the item's status.
- aof commits almost nothing after refine. Under `refine_first` the building happens in lane worktrees, so saving
  only the main checkout would miss it.
- Never move HEAD or touch the index while the loop runs. `treeKey` in `packages/work/src/testing/record.mjs` already
  builds a tree through a temporary index, and `packages/work/src/contract-snapshot.mjs` shows it used for a commit.
- `claude auth status` accepts a dummy token. Only a real call proves a sign-in.
- A fresh machine stops at the onboarding, folder trust and MCP server prompts. ADR-005 step 4 answers all three.
- Pool VMs have Node 20, which has no `node:sqlite`, so aof will not run there until a newer Node is installed. Leave
  the project's own commands on the Node they expect.
- `vm create` at the pool's cap destroys the longest-stopped VM. `vm acquire` can hand you a VM someone else used.
  Never pass `-Force`, and never touch a VM whose holder is not your run.
- A VM stops itself after 30 quiet minutes, and stopping ends its lease. `runner-hold <n>m` on the VM prevents it and
  needs no AWS access.
- A holder name may contain letters, digits and `. : @ = + -`, so `253/01` becomes `253-01`.
- `yarn vm` needs the `tailscale` command, which was not on this Mac's PATH on 2026-12-27.
- `gh` does not recognise this checkout's remote. Pass `--repo Umairs-Workspace/agent-orchestration-framework`.
- A new package and new commands trip several inventories on purpose. Expect to update
  `test/bundle/yarn-installation.test.mjs`, `test/fixtures/application/command-inventory.json` and the workspace
  boundary scripts. `packages/agent-gateway-client` is the newest example. Compare any failure with a clean copy of
  HEAD first: several suites were already red on 2026-12-23.

## Rules

- Set `AOF_GLOBAL_HOME="$(mktemp -d)"` for every test and trial run. Never run the full suite here.
- Never print, log or store a token or a private key. Tests use dummy ones.
- Add no dependency without asking. Use the system's `ssh`, `git` and `gh`.
- Do not restart the desktop app or its daemons.
- Commit and push only when the operator says so. Creating repositories, deploy keys and pull requests on GitHub also
  needs their word, except for the run's own key once they have approved the live run.
- Real VMs cost money. Use containers until step 6, and destroy what you create.
- Ask in plain sentences, and only for what you cannot settle yourself.

## Needed from the operator before step 6

Steps 1 to 5 need none of this. Ask early, so nothing waits on it.

- [ ] The private work repository, with Actions off, in an account that allows deploy keys. `Umairs-Workspace` has them
      turned off.
- [ ] A Claude token used only for VMs, saved in the macOS keychain. The one from spike 245 should be cancelled.
- [ ] AWS sign-in: `yarn env:aws aws sso login` in voice-vox-infra. It had expired on 2026-12-27.
- [ ] The `tailscale` command on the PATH.
- [ ] Tailscale grants narrowed, so a VM cannot reach the laptop or the VPCs. `docs/runbooks/earshot-box.md` in
      voice-vox-infra has the change.

## Done when

- A run in a container finishes a small story with nobody answering, and its branch comes back.
- Killing that container half way loses no more than about two minutes of work, lanes included, and `status` says
  `lost`.
- The five controls in `ARCHITECTURE.md` exist, and each has been seen to fail.
- The same story has run on a real pool VM, and the VM, its push key and its lease are gone afterwards.
- `STATE.md` says what was built, what was measured and what is still open.
