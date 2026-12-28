---
type: milestone
delivery: acceptance-criteria
number: 255
slug: run-work-on-a-cloud-vm
title: "Run a work item in the cloud"
status: in-progress
owner: product-owner
created: 2026-12-27
updated: 2026-12-28
schema: 1
aofVersion: 0.1.0
depends: []
---
# 255 · Run a work item in the cloud

## Objective

One command hands a work item to a machine in the cloud, which refines, builds, reviews and verifies it with nobody
present. It pushes its work as it goes, so losing the machine never loses the work, and the operator can close the laptop.

There are two places to run an item, and aof keeps both:

| | Claude's cloud | A pool VM |
|---|---|---|
| Command (ADR-008) | `aof cloud claude run <ref>` | `aof cloud vm run <ref>` |
| Cost | The Claude plan's limits. No charge for the machine | The VM by the hour, and the Claude plan's limits |
| Secrets on the machine | None of ours | A Claude token and a push key |
| Size and network | Fixed: about 4 CPUs and 16 GB. No access to a private network | Chosen for each run. Inside our own network |
| How the item runs | One session with `/aof:start` | The whole loop, `aof work start --autonomous` |
| State | Works by hand, used twice. No command yet | Built, and proven in containers only |

## Scope

In scope:

- **Start.** One command checks, starts the item in the chosen place and returns.
- **Follow.** Status and logs say what a run is doing, and whether it finished, needs the operator, or lost its machine.
- **Stop.** End a run and keep the work done so far.
- **Save as it goes.** The machine pushes its work all the way through.
- **Collect.** Bring back the branch, name what to check in it, and clean up. It works after the machine has gone.
- **Publish.** The collected branch can be opened as a draft pull request, with the operator's own GitHub sign-in.
- **Several at once.** Each run has its own machine, up to the plan's or the pool's limit.
- **Set up once.** aof writes and checks what a repository needs to run in Claude's cloud.
- **Any project, any pool.** The commands that lease and destroy VMs are declared in the machine's own aof config. aof
  itself knows nothing about AWS or one company's pool.

Out of scope:

- Running only a test suite on a pool VM. That is a separate idea, items 1 to 4 of the pool's handover.
- Starting jobs from GitHub, Discord or a schedule.
- A VM that takes a second item, or is shared between projects.
- Continuing a half-finished conversation on another machine. The work is kept, the conversation is not.
- Showing cloud runs on the board and the fleet.
- Bedrock on a VM. Pool VMs have no AWS rights.
- Anthropic's Managed Agents. Their environments can be created by an API, but they are charged by token and by the hour on top of the plan.

## Stories

The VM route, written after the build from commit `223e8783`:

- [x] `00_story_lease-a-vm-and-give-it-back` — Lease a VM and give it back.
- [x] `01_story_get-the-machine-ready` — Get the machine ready.
- [x] `02_story_run-the-item-alone` — Run the item with nobody there.
- [x] `03_story_save-as-it-goes` — Save the work as it goes.
- [x] `04_story_bring-the-work-home` — Bring the work home.

Claude's cloud, to be refined next:

- [ ] `05_story_start-in-claudes-cloud` — Start an item in Claude's cloud.
- [ ] `06_story_follow-a-claude-cloud-run` — Follow a Claude cloud run and bring it home.
- [ ] `07_story_set-up-a-repository-for-claudes-cloud` — Set up a repository for Claude's cloud once.

Improving the VM route:

- [ ] `08_story_the-first-real-vm-run` — The first run on a real pool VM.
- [ ] `09_story_vm-credentials-that-expire` — VM credentials that expire by themselves.

## Dependencies

- Spike 245, and stories 247 and 248: an unattended run works on a fresh Linux machine.
- Story 246: `/aof:start` completes an item in one session.
- The VM pool in voice-vox-infra: `docs/handover/aof-vm-pool.md` there.

## Testing

Regression: targeted
Rationale: The change is one new package and its six controls. The rest of the product meets it in four places: the list of commands, the assembled application, the installed package and the source folder budget. Each of those has a suite.
The package's own tests are native `node:test` files, which `aof test` does not select, and its container suite needs Docker. Both are run
directly, with `yarn workspace @aof/cloud test:linux` and `yarn workspace @aof/cloud test:container`, as is `packages/core/test/application.test.mjs`.
VERIFICATION.md records them.

- Suite: test/arch/cloud/acd-cloud-claude-route-holds-no-secret.test.mjs
- Suite: test/arch/cloud/acd-cloud-config-is-machine-only.test.mjs
- Suite: test/arch/cloud/acd-cloud-destroys-after-push.test.mjs
- Suite: test/arch/cloud/acd-cloud-pool-is-declared.test.mjs
- Suite: test/arch/cloud/acd-cloud-saves-leave-the-loop-alone.test.mjs
- Suite: test/arch/cloud/acd-cloud-secrets-stay-in-memory.test.mjs
- Suite: test/arch/testing/acd-source-directory-budget.test.mjs
- Suite: test/command/command-core-contract.test.mjs
- Suite: test/bundle/yarn-installation.test.mjs
