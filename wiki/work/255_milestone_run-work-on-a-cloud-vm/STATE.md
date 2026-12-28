---
doc: state
---
# 255 · Run a work item in the cloud — State

## Progress

Framed on 2026-12-27, and the VM route was built inline the same day from HANDOVER.md. On 2026-12-28 the operator promoted it as 255,
asked for the finished VM work to be written up as stories, and for Claude's own cloud to be added beside it. The VM route is kept and
improved.

- **00 to 04** are the VM route as built, in commit `223e8783`. They are `in-progress` until this
  milestone is committed, because review needs a commit that holds their contracts. Then `in-review`, then `aof:verify`.
- **05 to 07** are Claude's cloud. They have no contract yet. Next: settle ADR-008 and ADR-009, then `aof:refine 255/05`.
- **08 and 09** improve the VM route.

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
- Decide on the `oauth` mode for the pool's Tailscale key. Until then a reusable key is in every VM's
  startup data, where the agent can read it.

**Done for it:**

- The `Umairs-Workspace` organisation allows deploy keys.
- `tailscale` is on this Mac's PATH.
- The tailnet policy lets only `autogroup:member` devices open connections (`grants`), and `acls` is empty. Checked
  from this laptop on 2026-12-28: no tagged device and no AWS address may connect to it, and it still reaches both VPCs.
  A VM sits in the dev VPC, so it can still reach what accepts the whole VPC there, such as the internal load balancers.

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

Run again on 2026-12-28, on the same source: the 52 cases that need no machine, and the ten cases of the five controls, all pass. One case each
in `pool` and `collect` failed when seven files ran at once on a busy Mac, and passed when run alone. The five container cases were not run again.
