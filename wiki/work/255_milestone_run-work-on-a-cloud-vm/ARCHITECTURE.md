---
doc: architecture
---
# 255 · Run a work item in the cloud — Architecture Decisions

ADR-001 to ADR-007 are about the pool VM. ADR-008 to ADR-010 add Claude's own cloud beside it.

The operator approved the VM approach on 2026-12-27, with one change: the VM commits and pushes its own work
throughout, so losing a VM never loses the work (ADR-004). The private work repository in ADR-004 is how that
change is met, and the operator has not confirmed that part yet.

These decisions replace the "Design this gates" section of spike 245 wherever the two differ, because the pool
that was built is not the one that section assumed.

## How one run goes

```
operator's machine                                   pool VM (new, one run only)
------------------                                   ---------------------------
aof cloud run 260
  1 check the commit, the item, the pool
  2 create a VM  ---- declared command ---->  boots, 1 to 2 min
  3 push the project and aof over SSH ----->  install, prove Claude and the push key
  4 start the job, secrets on stdin ------->  supervisor
  returns: run id                               aof work start 260 --autonomous
                                                commits and pushes every change  --> private work repo
     (the laptop can close)                     pushes the result and logs       --> private work repo
                                                lets the VM shut down
aof cloud collect <run>
  5 fetch from the private work repo
  6 check, make a local branch
  7 remove the push key, destroy the VM
```

## ADR-001: The operator's machine drives, over SSH

**Status:** Accepted. **Date:** 2026-12-27

**Context.** The pool's Lambda leases VMs and does nothing else. A VM has no AWS rights and no GitHub
credentials, and accepts SSH over the tailnet only.

**Decision.** `aof cloud` runs on the operator's machine. It leases the VM, sends the code, starts the job,
collects the result and destroys the VM. The VM pushes its work to one private repository (ADR-004). It never
calls the pool, the project's own repository or the operator's machine.

**Alternatives considered.**
- *The Lambda drives the whole job*, as spike 245 proposed. It would need GitHub tokens, a run table and a
  way for the VM to report, none of which exist. An agent on the VM would gain a path back into AWS.
- *The VM joins the mesh as a worker.* That reuses dispatch and the live terminal. But the VM would have to
  open connections to the control node, which the network rules should forbid, and it would hold a mesh
  credential and a GitHub token. This laptop's control node also listens on loopback only.

**Consequences.** No GitHub App work. Moving the driving into a Lambda later changes the caller, not the VM's side.

**Overturned if** jobs must start while no operator machine is on.

## ADR-002: The pool is a set of declared commands

**Status:** Accepted. **Date:** 2026-12-27

**Context.** aof is used by projects with nothing to do with this pool. The pool's owner allows access only
through `yarn vm`, and forbids direct calls to the Lambda or EC2.

**Decision.** The machine's own `~/.aof/aof.config.json` declares how to create, list and destroy a VM,
how to reach it over SSH, and how to keep it awake. aof fills in `{holder}`, `{vcpu}`, `{hours}` and `{id}`,
reads the JSON answer and maps refusals to its own. A project's config cannot set this key: it arrives with
a clone and would choose a command that runs with the operator's AWS sign-in. `agentGateway` (253) already
works this way.

```json
{ "cloud": { "pool": {
  "create":  ["yarn", "--cwd", "<infra>", "vm", "create", "-Json", "-Holder", "{holder}", "-Vcpu", "{vcpu}", "-Hours", "{hours}"],
  "list":    ["yarn", "--cwd", "<infra>", "vm", "list", "-Json"],
  "destroy": ["yarn", "--cwd", "<infra>", "vm", "destroy", "{id}", "-Json", "-Holder", "{holder}"],
  "ssh": "ubuntu@{name}",
  "keepAwake": ["runner-hold", "{minutes}m"]
} } }
```

**Changed while building (2026-12-27).** There is no `renew`. A run asks for its whole lease when it creates the VM:
its hours, plus 12 for fetching the work if the last push fails. With the 12-hour limit on a run, that never
passes the pool's 24 hours, so there is nothing to renew, and the VM needs no way to call the pool.

**Alternatives considered.**
- *Call the Lambda from aof.* The pool's owner forbids it, and it ties aof to one AWS account.

**Consequences.** Tests declare a pool made of local Docker containers and need no AWS. Another cloud needs
only different commands.

## ADR-003: One new VM per run, never shared

**Status:** Accepted. **Date:** 2026-12-27

**Context.** `vm acquire` may hand over a VM that another project used. A stopped VM loses its lease, and
the pool may then give it to someone else or destroy it.

**Decision.** Use `create`, never `acquire` for "any VM". The holder is `aof:<project>:<ref>:<run>`, with `/`
written as `-`. Before creating, read `list`: if a VM already holds this project and item, return that run
instead of starting another. Destroy a VM once its work is confirmed in the work repository, or when setup
failed. Destroy only the VM this run created, never with force, and leave it alone if it has since been leased to
someone else: a stopped VM loses its holder. At the cap, refuse and say who holds the VMs, or wait when
`--wait-for-vm <minutes>` is given.

`create` at the cap makes the pool destroy the longest-stopped VM. aof says so before it creates one.

**Changed while building (2026-12-27).** A `create` that fails may still have leased a VM: the pool's script leases
first, waits for SSH, and exits 3 with no JSON when that times out. So a failed setup also looks for a VM
by its holder and releases it.

**Changed after review (2026-12-28).** "Confirmed" was decided from the run's log, and a VM that was stopped, or whose lease had
run out, counted as gone. Both destroyed work that existed nowhere else. The rule is now this: *a VM goes only when this machine holds
every commit the VM has, or when the pool no longer lists it.*
- While the VM is up, `collect` asks it over SSH (`vm/hand-over.mjs`). It answers from its own processes and repository, makes a last save if
  nothing looks after the run any more, and names its commits. `collect` fetches what is missing and checks that each one arrived.
- A VM that is up and cannot be reached is kept. So is one that stopped without a confirmed end. The operator is told how to go on.
- A pool that does not answer removes nothing.
- A run recorded as `failed` may have begun, when the connection broke at the last step. The VM now starts the item only once the
  operator's machine has said go, and `collect` treats a set-up as failed only when no work can have started.
- *A full pool.* This decision had `create` destroy the longest-stopped VM after saying so. A stopped VM may now be holding work on purpose, so
  `run` refuses while one of this machine's uncollected runs has a stopped VM.
- A stopped VM whose log says it ended confirmed is destroyed on the log's word. Any run's key can write a log, so another run could forge that.
  It would have to do so in the time between that VM stopping and `collect`.

**Consequences.** Nothing leaks between projects. Each run pays for boot and setup until the image includes
them (ADR-005).

## ADR-004: The VM pushes every change to a private work repository

**Status:** Accepted. On 2026-12-27 the operator chose the project's own repository for software-factory, instead of a
separate one. See "Changed while building".
**Date:** 2026-12-27

**Context.** The operator will not rely on a VM staying up to keep its work. So the VM needs somewhere to push,
and a credential to do it. Pushing to the project itself is a poor fit:

- aof's repository is public, so half-finished work and any mistake in it would be public at once.
- Its organisation has deploy keys turned off.
- A write key can push a branch whose CI workflow file has been changed, and GitHub runs that file. aof's release
  workflow is written to use signing keys, and other projects deploy from theirs.

**Decision.**
- *Out.* Push HEAD and its history from the operator's machine to the VM over SSH. aof's own history is 45 MB.
  Uncommitted changes are not sent. Refuse when the item's own folder has any, and list the rest.
- *Where work goes.* One private repository that holds nothing but cloud work, named in the machine's config
  (`cloud.workRepo`). It has GitHub Actions turned off, no secrets and no other use.
- *The key.* Each run gets its own SSH key pair, made on the operator's machine. The public half is added to that
  repository as a write deploy key titled `aof-cloud:<run>`. The private half goes to the VM on stdin, into
  `ssh-agent`, and never touches a disk. `collect` removes the key, and `status` lists keys left by dead runs.
- *During.* Every 2 minutes the supervisor saves each working tree that changed, and pushes it. That covers the
  main checkout **and every linked worktree**, because under `refine_first` the building happens in lanes. Each
  save is a commit made through a temporary index, whose parents are the previous save and the tree's own HEAD.
  It never moves HEAD or the index, because the loop cuts its lanes from HEAD.
- *Branches.* `aof/cloud/<run>/main`, `aof/cloud/<run>/lane-<name>` and `aof/cloud/<run>/log`. The last holds the
  status, the result and the session logs. History only grows, so nothing is ever force-pushed.
- *At the end.* Whatever the loop left uncommitted is committed, whether or not the item passed, and pushed. The
  supervisor then reads the branches back from GitHub and compares commits before it calls the work safe.
- *Before every push* it searches the commit and its message for the Claude token. A match is not pushed, and the
  run ends as `needs-you`.
- *A push that fails* is retried, and shown by `status`. The work carries on.
- *Back.* `collect` fetches from the work repository with object checks on, into `refs/aof/cloud/<run>/`, and
  creates `aof/cloud/<ref>-<run>`. It needs no VM. It never switches branch, merges, or runs what it fetched.
- *Publish.* `collect --pr` pushes that branch to the project and opens a draft pull request, with the operator's
  own sign-in. Without the flag, nothing reaches the project's repository.

**Changed while building (2026-12-27).**
- *`cloud.workRepo` may be the project's own repository.* For software-factory it is. The repository is private, its
  `main` accepts pull requests only, and it holds no secrets. Two conditions replace the separate repository: deploy
  keys are allowed in its organisation, and Actions is off while a run is going, which `check` insists on.
- *`collect` removes the run's branches* from the work repository, because a project's own must not fill up with them.
  It does so last, after the key and the VM have gone. It removes only commits this machine already holds, and only
  while the branch still points at them. FF-03 checks that.
- *The branch `collect` makes is not the chain of saves.* A two-hour run makes about 60 save commits, which nobody
  can review. Each save names the commit the working tree stood on (`Aof-Head`), so `collect` makes the branch from
  the loop's own commits, plus one commit for what the loop had not committed. The saves stay under
  `refs/aof/cloud/<run>/`.
- *A lane that was not merged is named*, with its ref. It is not merged into the branch.
- *A token in a log is cut out, and the log is still pushed.* Withholding the log would hide why the run ended.
  A token in the work is not pushed at all. Either one ends the run as `needs-you`.
- *`status` keeps every commit it has seen*, not only the last. With only the last, a second `status` after a
  rewrite would have hidden it. A test caught that.
- *When the last push never arrived, `collect` fetches from the VM over SSH.* If it cannot, the VM and its key stay.
- *`cloud.workRepo` may also be `{ url, addKey, listKeys, removeKey }`*, for a host that is not GitHub. The container
  tests use it.

**Changed after review (2026-12-28).**
- *What `collect` fetches only moves forward.* It lands in `refs/aof/cloud-incoming/<run>/` first. The branch follows later work until the
  operator checks it out or changes it. After that, later work comes on a branch beside it.
- *A save tells what it could not take in* (`unsaved`) from what it could not send. A git repository inside the work, a file or folder git cannot
  read, and a file kept by Git LFS are named, and the rest is saved. Such a run is never confirmed, so its VM waits for the operator.
- *Stashes are saved*, each as a lane. *Files that `.gitignore` leaves out are not*, and go with the VM.
- *`run` refuses an unfit work repository*, as `check` does. Before, only `check` looked.
- *A push key is removed by its title*, so one whose answer was lost goes too.
- *`collect --pr` does not publish a changed CI workflow the first time.* GitHub runs it as soon as it is pushed. It names the files, and
  publishes when it is run again.

**Alternatives considered.**
- *Push straight to the project.* One step fewer, with the three problems above. `cloud.workRepo` could name the
  project if the operator accepts them, so changing course is a setting and not a rebuild.
- *A GitHub App token.* It lasts one hour, so a VM working alone would need the App's own key, which is a far
  stronger secret, or something in AWS to renew it.
- *Save only on the VM until collected*, as first proposed. The operator rejected it.

**Consequences.** Losing a VM costs at most the last couple of minutes, and the running conversation. Code from the
VM is treated as a stranger's until reviewed: `collect` names any change to CI workflows, hooks, `.aof/controls`
and install scripts. Any run's key can write to other runs' branches, so `collect` refuses a branch that no longer
contains the last commit `status` saw.

**Overturned if** the work repository cannot be created, or the operator prefers the project's own.

## ADR-005: Prove the machine before starting the work

**Status:** Accepted. **Date:** 2026-12-27

**Context.** Pool VMs have Node 20, Docker, git and build tools. aof needs `node:sqlite`, which Node 20 does
not have. aof and Claude Code are not on the image, and `node-pty` must be compiled on Linux. Setup took about
4 minutes in 245.

**Decision.** Each step skips what is already there, so moving a step into the image later needs no change:

1. Install the Node version aof needs, and Claude Code at the operator's version.
2. Send aof at the operator's own commit, install it and compile `node-pty`.
3. Run the project's `work.worktree.prepare`.
4. Mark Claude Code's onboarding done, then run `aof work auto-approve --trust` and decline every server in
   `.mcp.json`.
5. Make one small real Claude call. `claude auth status` accepts a dummy token, so it proves nothing.

6. Push a first empty save to the work repository, and read it back.

Any failure ends the run before the item starts, names the step, and destroys the VM.

**Changed while building (2026-12-27).** aof's Node goes in `~/.aof-cloud/node`, and the machine's own stays as it is.
A project's commands get the version in its `.node-version` or `.nvmrc`, or the machine's when it names none. aof's
own repository now has a `.node-version` of 22, the version its CI uses, because its tests need `node:sqlite` and the
VM has Node 20.

**Consequences.** aof must run from a checkout on the operator's machine. Installed releases come later, from
the Linux release build.

## ADR-006: A supervisor on the VM owns the job, its time and its result

**Status:** Accepted. **Date:** 2026-12-27

**Context.** The laptop may close. A VM stops itself after 30 quiet minutes, and a loop waiting on Claude can
look quiet. It also stops after 12 hours unless held. `aof work start` exits 0 even when it halts (248).

**Decision.**
- A small detached supervisor starts `aof work start <ref> --autonomous`, a command the operator could type.
- It renews a short keep-awake every 10 minutes. If the supervisor dies, the VM stops by itself within about
  two hours.
- The result comes from the item's own status and open questions, never the exit code:

| Result | Meaning |
|---|---|
| `done` | The item is accepted |
| `needs-you` | It halted, or a question is waiting |
| `stopped` | The operator stopped it, or it reached its time limit |
| `failed` | Setup failed, so no work was started |
| `lost` | The VM went away before the end. Its last pushed save is kept. Never read as failed work |

- A run gets 4 hours by default and 12 at most. 245's story took about 65 minutes.
- Once the final push is confirmed, the supervisor stops renewing the keep-awake and the VM shuts itself down.
- If the final push cannot be confirmed, the VM waits up to 12 hours, still leased, so the work can be fetched from
  it over SSH. With the run, that is the pool's 24-hour lease limit. At 4 vCPUs (about $0.23 an hour) the wait costs
  at most about $2.80. The operator agreed these limits on 2026-12-27.
- `stop` asks the loop to stop through `aof work stop`, then saves the work like any other ending.

**Changed while building (2026-12-27).** A loop that ignores `aof work stop` is asked again, then its processes are ended,
five minutes apart, so the time limit is a real one. When the pool cannot be asked, `status` says `unknown`. It says
`lost` only when the pool answers and the VM is not there.

**Changed after review (2026-12-28).** The 12-hour wait never goes past the lease, and work that holds the Claude token gets the same
wait. A status that cannot be written is logged, and the run goes on. A VM whose supervisor has died is recognised when it is asked,
and `collect` can then fetch from it.

**Consequences.** `status` reads the work repository first, so it answers after the VM has gone. It names the time
by which work must be fetched only when the final push failed.

## ADR-007: A VM holds two secrets, in memory only

**Status:** Accepted. **Date:** 2026-12-27

**Context.** The pool's rule is no secrets on a VM. An agent there cannot work without a Claude sign-in, and
Bedrock is not available. Pushing work needs a key too (ADR-004). The operator owns the pool, approved
this approach and asked for the pushes, so the pool's handover should record these two exceptions.

**Decision.**
- The machine config names a command that prints the token, such as a keychain lookup. It never holds the token.
- The token goes over SSH on stdin and lives only in the supervisor's environment. The push key goes the same way
  into `ssh-agent`. Neither is ever an argument, a file or a log line.
- Use a token made only for VMs. *Corrected on 2026-12-28:* this said "so it can be cancelled alone", but a `claude setup-token`
  token lasts a year and Anthropic documents no way to cancel one. 255/09 looks for something better.
- SSH runs without agent forwarding. No AWS, mesh or project-repository credential is sent, and no variable from
  the operator's environment.
- The supervisor searches every commit and log for the token before pushing it (ADR-004). `collect` searches again,
  and refuses `--pr` if it finds one.

**Changed after review (2026-12-28).** This decision and its test said the job has no way to the push key. That was wrong. The job runs as the
same user as the supervisor, so it can find the agent's socket and push with the key, though it can't read the key. It is only not told of it. A
second user would not help while the first can use `sudo`. What limits it is that the key opens one repository with Actions off,
that `collect` refuses a rewritten branch, and that no VM is destroyed on a log's word while it is up.

**What this does not prevent.** The agent can read its own token and has open internet access. Text it reads
could trick it into sending the token out, or into writing rubbish to the work repository. The limits on that are the
VM-only token, a key that opens one repository and is removed afterwards, the network rules in STATE.md, and a VM that
lives for one run.

**Consequences.** A restarted VM has no token, so an interrupted run cannot continue by itself.

## ADR-008: The command names the place

**Status:** Accepted by the operator on 2026-12-28.
**Date:** 2026-12-28

**Context.** `aof cloud run` means a pool VM today, and nobody has used it for real yet. There are now two places to run an item.

**Decision.**

| Command | Does |
|---|---|
| `aof cloud claude check`, `aof cloud claude run <ref>` | The same two steps in Claude's cloud |
| `aof cloud vm check`, `aof cloud vm run <ref>` | The same two steps on a pool VM |
| `aof cloud status`, `logs`, `stop`, `collect` | For any run. The run's record says where it is |

The word is `vm` and not `aws`, because the pool is a set of declared commands and could be any provider's (ADR-002, FF-01).

**Alternatives considered.**
- *`aof cloud run --on claude`.* A flag that is easy to leave out would send work to the wrong place.
- *Leave `aof cloud run` as the VM and add only `aof cloud claude`.* No rename, but the plain name would mean the place used least.

**Consequences.** `aof cloud run` and `aof cloud check` refuse and name the two new commands.

**Changed while building 255/05.** `aof cloud vm run` takes `--again` too. An item with a run in Claude's cloud is not started on a VM by accident, and nothing
can collect such a run before 255/06, so without it the item could never go to a VM.

## ADR-009: In Claude's cloud, the session does the work and aof prepares and follows it

**Status:** Accepted. **Date:** 2026-12-28, at `aof:refine 255/05`. The operator left the design to that session.

**Context.** Two items were started by hand: software-factory's 05 and voice-vox-core's 019. Both used one session with `/aof:start`.
Claude's GitHub App does the pushing, so no key or token of ours is on the machine.

**Decision.** aof uses only the documented `claude` command. The pool, the push key, the saver and the supervisor (ADR-002 to ADR-006) are not
used there.

1. *A branch for each run.* aof pushes the operator's last commit to a new branch, `aof/claude/<ref>-<run>`, on the project's own GitHub
   repository. The operator's checkout and branch stay as they are.
2. *The start needs the operator's terminal.* `claude --cloud "<message>"` refuses to run without one. aof hands over its own, in the operator's
   checkout, and refuses before it pushes anything when it has none.
3. *The first message is plain words.* It names the run's branch as the one to work on and push to, whatever the session was started on. It asks for
   a first commit that says the machine was checked and what is missing, then for aof's start command on the item, a push after every
   commit, and no push to any other branch.
4. *The branch says which session it is.* Claude Code adds a `Claude-Session: <link>` line to each commit it makes in its cloud, so nothing has
   to be read from the terminal. The early first commit makes the session known within minutes, and a silent start visible (255/06).
5. *The environment is Claude's own setting.* `remote.defaultEnvironmentId` is read from any settings file, a repository's own included, so each
   repository can have its environment. aof reports which one applies, and has no setting for it.

**What was found out**, on 2026-12-28 with Claude Code 2.1.358 and from Anthropic's documentation:

- Without a terminal: "--cloud requires an interactive terminal", exit 1.
- In a folder Claude has not been told to trust, it first asks "Trust this folder?". A new worktree would ask every time. That is why the start
  runs in the operator's own checkout.
- The commits of both sessions carry `Claude-Session`.
- When the current branch is not on GitHub, the session starts from an older pushed commit or the default branch, and says so. Hence point 3.
- When the Claude GitHub App does not cover a repository, `claude --cloud` may upload the checkout, with uncommitted changes to tracked files.
- An environment is created and edited on the website only. No command lists sessions, reads a status or stops one.
- A session with more than one repository does not load the repositories' hooks. The session starts with one, and the setup script or the agent
  clones the others.
- The machine can be reclaimed when idle, so work that is not pushed can be lost. How long a session may run is not documented.
- It has no access to a private network, and no keychain or tunnel of the operator's.

**Found out by the story's `@manual` scenario**, on 2026-12-28: `claude --cloud` prints the session's link and returns to the shell by itself, and
the session goes on without it. Nothing in the decision depends on it, because aof writes the run's record before it hands over the terminal.

That run also stopped for the operator's consent, because the session called `get_environment` and `add_repo`, tools of Claude's own cloud. The first
message now says not to call them. Anthropic documents no way for a start from the terminal to refuse such questions instead of waiting: the cloud
ignores `dontAsk` and `bypassPermissions` from settings files. A repository's allow and deny rules are read there, but whether they cover these
tools is not documented and has not been tried.

**Alternatives considered.**
- *A pretended terminal, so that a script can start one*, as aof does for its workers (m38/ADR-013). Anthropic refuses scripts on purpose. It would break with any change to the screen, and
  would have to answer the trust question for the operator.
- *A scheduled task started through Anthropic's API.* It needs no terminal, and is the way to unattended starts. It takes an environment and a token
  of its own, and starting from a schedule is out of this milestone's scope.
- *Switch the operator's checkout to the run's branch, or use a worktree.* The first disturbs their work and the second asks for trust each time.

**Consequences.** Nobody can start a Claude cloud run while away from a terminal. A project that needs our network, a bigger machine, an unattended
start or a separate session for each step uses a VM.

## ADR-010: A Claude run is judged by its branch alone

**Status:** Accepted. **Date:** 2026-12-29, at `aof:refine 255/06`

**Context.** Anthropic documents no command that lists cloud sessions, reads what one is doing, or stops one. A message can be sent to a session, and the
reply is not returned. Two sessions have stood still with nobody told: 019 waited for access to a repository, and the first real run of 255/05
waited two hours for consent (F-37). What aof does see is the run's branch on GitHub.

**Decision.**

1. *The words are those of ADR-006.* `done` is the item's own status on the branch. `needs-you` and `stopped` are what the session says of itself, in the
   line `Aof-Cloud: needs-you` or `Aof-Cloud: stopped` of its newest commit, with the question above it. Any later commit means that it is at work again. The first
   message asks for that commit, because questions in the session's chat never reach the branch.
2. *Silence is a state of its own, `quiet`.* It means 20 minutes with no first commit, or 60 with no new one. The first message asks for a push at least every 30
   minutes, so 60 is two missed. aof says how long it has been quiet and that a question may be waiting, and gives the link. It never calls such a run failed or lost.
3. *aof sends a message only when the operator does.* `aof cloud claude send <run> "<message>"` queues one with `claude -p --cloud <session>`. `status` never sends any.
4. *`stop` is a request.* It is a message that asks the session to save, push and say `Aof-Cloud: stopped`. A session that waits for consent does not read
   it, and aof says so. When Claude answers that the session is archived, the run is over.
5. *`collect` refuses a run that is at work and takes a quiet one*, because the operator is the only one who can know that a quiet session is over. It fetches the branch into
   `refs/aof/claude/<run>`, checks and names what is risky, and makes the local branch `aof/claude/<ref>-<run>`. The branch on GitHub goes last, with a lease on a commit
   that this machine holds, and stays while an open pull request uses it. Nothing can be lost by that: a session that goes on puts its branch back with its next push, and `collect` can be run again.
6. *`--pr` opens the draft from the run's own branch*, which then stays on GitHub.
7. *A branch that was rewritten is not refused, unlike a VM's (ADR-004).* No key of ours can write to it, and a session may tidy its commits. The earlier commits are kept
   under a ref of their own and named.

What both places need to bring work home (what is risky, placing the branch, opening the draft) moves to one module that knows no VM, or FF-06 cannot hold.

**Alternatives considered.**
- *Read the session through the tools a Claude session has for it.* They are not documented for scripts, each look would cost plan usage, and the answer would be a model's.
- *Tell a waiting session from a busy one with a hook in the repository.* Claude Code has a `Notification` hook for permission questions, and a session with one repository loads
  that repository's hooks. This could show a question at once instead of after an hour. Nobody has tried it in the cloud, and it belongs to what a repository needs: 255/07.
- *Send a quiet session a message to wake it.* It does not help one that waits for consent, and spends the operator's plan without being asked.

**Consequences.** A session that is one hour into a single long step looks quiet. One that ignores its first message is only ever `running`, `quiet` or `done`. A changed CI
workflow has already run by the time `collect` names it, because the session pushes to the project itself. `collect` says so.

**Overturned if** Anthropic documents a way to read a session's state.

## Fitness functions

Built on 2026-12-27, and FF-06 on 2026-12-28. Each file also runs its check on the real source with a violation planted in it, and fails
if the check stays quiet.

| id | invariant | enforced by (arch-test) | from |
|---|---|---|---|
| FF-01 | No source file under `packages/` names AWS, EC2 or a particular pool in cloud code | `test/arch/cloud/acd-cloud-pool-is-declared.test.mjs` | ADR-002 |
| FF-02 | The `cloud` key is read from the machine's config only | `test/arch/cloud/acd-cloud-config-is-machine-only.test.mjs` | ADR-002 |
| FF-03 | A VM is destroyed only when this machine holds its work, when its end was confirmed, or after a failed setup, and never with force. A Claude run's branch leaves GitHub only when this machine holds its commit | `test/arch/cloud/acd-cloud-destroys-after-push.test.mjs` | ADR-003, ADR-010 |
| FF-04 | Neither secret reaches an argument list, a file or a log | `test/arch/cloud/acd-cloud-secrets-stay-in-memory.test.mjs` | ADR-007 |
| FF-05 | A save covers every worktree and never moves HEAD, the index or a branch the loop uses | `test/arch/cloud/acd-cloud-saves-leave-the-loop-alone.test.mjs` | ADR-004 |
| FF-06 | The code for Claude's cloud uses no pool, push key, Claude token or work repository | `test/arch/cloud/acd-cloud-claude-route-holds-no-secret.test.mjs` | ADR-009 |
