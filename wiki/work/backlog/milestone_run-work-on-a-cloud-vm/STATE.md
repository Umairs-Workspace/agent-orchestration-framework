---
doc: state
---
# Run a work item on a cloud VM — State

## Progress

Framed on 2026-12-27. The operator approved the approach the same day and chose to build it inline first, from
HANDOVER.md. Steps 1 to 5 of that list are built and work against containers. Step 6, the live run on a pool VM, waits
for the operator's list below. Numbering and refining this milestone come later, from what was built.

**Built.** `packages/cloud` holds the six commands `aof cloud check | run | status | logs | stop | collect`, with
`collect --pr`. Its `README.md` shows the config a machine needs. `ARCHITECTURE.md` says where the build changed the
design, under "Changed while building". The five controls are in `test/arch/cloud/`.

| Part | Where |
|---|---|
| The operator's side | `packages/cloud/src/`: `run`, `observe` (status, logs, stop), `collect`, `pool`, `work-repository`, `prepare` |
| The VM's side | `packages/cloud/src/vm/`: `launch`, `supervisor`, `save` |
| Tests without machines | `packages/cloud/test/`, 52 cases |
| Tests in containers | `packages/cloud/test/container/`, 5 cases, `yarn workspace @aof/cloud test:container` |

## Notes & decisions in flight

**Proposed split**, to settle at refine:

1. **Lease a VM and give it back.** The declared pool commands, the caps, and a check that says whether
   this machine is ready to use the pool.
2. **Get the machine ready.** Send the project and aof, install what is missing, prove the Claude
   sign-in, and fail in minutes when something is wrong.
3. **Run the item.** The job that survives a closed laptop, with status, logs and stop.
4. **Save as it goes.** Constant commits and pushes, across every worktree.
5. **Bring the work home.** Collect, check, clean up, and open a draft pull request when asked.

All five make the first usable version. A local Docker container can stand in for the pool, so
every automated check runs without AWS. The live check uses software-factory's milestone 05 on a real pool VM.

**The first live run** (decided 2026-12-27). It is software-factory's milestone 05, item-stages, and its work is pushed
to software-factory itself. The first run is one hour long, to prove the VM, Claude, the saves and `collect` on real
work. A longer one follows. It should end as `needs-you`, because some of the milestone's checks need the operator.
software-factory left its Linear board for files the same day: with the board link, every `aof` command on a VM stopped
at the missing Linear sign-in. A project whose board needs credentials still can't run on a VM.

**Before it** (the operator's):

- Allow deploy keys in the `Umairs-Workspace` organisation, and turn Actions off for software-factory during a run.
- Make a Claude token used only for VMs, put it in the keychain as `aof-cloud-claude`, and cancel the one made for
  spike 245.
- Sign in to AWS again. `aof cloud check` ran the real pool's `list` and got "sign-in has expired".
- Put `tailscale` on the PATH. The app is installed and the command is not.
- Narrow the Tailscale grants, so a tagged VM cannot open connections to the laptop or the VPCs. The
  October notes (`docs/runbooks/earshot-box.md`) say every device can reach every other. The live policy
  has not been checked.
- Decide on the `oauth` mode for the pool's Tailscale key. Until then a reusable key is in every VM's
  startup data, where the agent can read it.
- For the milestone: approve its mocks, and see its `[link]` check pass on the laptop.

**Answered by the build:**

- The loop works in a checkout with no `origin` remote.
- A newer Node goes beside the VM's Node 20, for aof only. A project's commands get the version it names, or Node 20.
- `gh` opens the pull request when the repository is named with `--repo`. Tested with a stand-in `gh`, not on GitHub.

**Still open:**

- No run has used a real Claude, GitHub or the real pool. The containers have a stand-in Claude, a bare
  repository over SSH and a Docker pool.
- An aof story whose tests start a terminal needs `node-pty` compiled in its checkout on Linux.
  `scripts/prepare-worktree.mjs` leaves that out on purpose, so pick a live story that does not need it, or decide
  whether a VM should compile it.
- A VM whose supervisor dies stays `running`, with "last reported N minutes ago", until its keep-awake ends
  (90 minutes) and it stops. Then it is `lost`. Nothing ends it sooner.
- On this Mac, macOS holds back new `node` processes for up to a minute when many start. The two supervisor suites take
  about a minute here and seconds on Linux, close to the runner's 90-second limit for one file.

## Verification

Measured on 2026-12-27, with containers on this Mac (x86_64, Docker, Node 20 image):

| What | Result |
|---|---|
| Preparing a machine with nothing on it | 52 to 75 s alone. With four others beside it, 114 s, and 287 s when the Mac was also busy with other tests |
| Preparing it again | 2 to 4 s |
| A run with nobody present | `aof work start --autonomous` finished a chore. The run was `done`, and its commit and its uncommitted file both came back. The VM and the key were gone. Claude was a stand-in that ran a script |
| Work lost when a VM is killed just before a save, saving every 2 minutes | 105.7 s in the main checkout and 105.7 s in a lane. `status` said `lost` |
| The same, saving every 10 s | 9.3 s and 9.3 s, and 13.3 s and 13.3 s on the busy Mac |
| A push key that stops working in the middle | The run ended `stopped`, and `collect` fetched the last work from the VM over SSH |
| A project whose own preparation fails | `failed` at `project-prepare`, with no VM and no key left |
| The real Claude Code (2.1.358) with a made-up token | It installed in about 13 s and refused the token (401). The run `failed` at `claude-sign-in`, with no VM and no key left |
| The token | In no commit of the work repository after a run |
| The five controls | Pass on the source, and fail on each of the 20 violations planted in it |
| What `aof cloud` adds to every other `aof` command | 2 modules loaded. The rest load when a cloud command runs |

The architecture, bundle and command suites were run on this work and on the last commit. Every failure that remains is
also in the last commit, or comes from running the suites in a copied tree without the built UI.
