# @aof/cloud

`aof cloud` gives one work item to a machine in the cloud and lets it work with nobody present. There are two places,
and the command names the one you want: a session in Claude's own cloud, or a fresh VM from your own pool. The reasons for how it works are in the milestone's `ARCHITECTURE.md`
(`wiki/work/**/255_milestone_run-work-on-a-cloud-vm/`).

| Command | What it does |
| --- | --- |
| `aof cloud claude check` | Says whether this project can be worked on in Claude's cloud. Creates nothing. |
| `aof cloud claude run <ref>` | Pushes the last commit to a new branch, `aof/claude/<ref>-<run>`, and starts a Claude cloud session on it in your terminal. `--again` starts another one for an item that already has a run. |
| `aof cloud claude send <run> "<message>"` | Queues a message in the run's session, and does not wait for the reply. The message cannot start with `--`. |
| `aof cloud vm check` | Says whether this machine is ready for runs on a pool VM. Creates nothing. |
| `aof cloud vm run <ref>` | Creates a VM, prepares it, starts the item and returns. `--hours` (4, at most 12), `--vcpu` (4), `--wait-for-vm <minutes>`. `--again` starts it although the item has a run in Claude's cloud. |
| `aof cloud status [<run>]` | What each run is doing, or how it ended, in either place. Works after the VM has gone. |
| `aof cloud logs <run>` | The end of the loop's log, as last pushed. In Claude's cloud it is what the session wrote in its commits. `--lines <n>` (40). |
| `aof cloud stop <run>` | Asks the run to finish its step, save and end. In Claude's cloud this is a message to the session. |
| `aof cloud collect <run>` | For a run in Claude's cloud, see below. For one on a VM: makes the branch `aof/cloud/<ref>-<run>`, names risky changes, then removes the push key, the VM and the run's own branches from GitHub. It does that only when this machine has everything the VM had; otherwise it says what is left and how to go on, and can be run again. `--pr` also opens a draft pull request. |

All of them take `--json`. `aof cloud check` and `aof cloud run`, the names from before there were two places, start nothing and
name the new ones. A run on a VM ends as `done`, `needs-you`, `stopped`, `failed` (setup failed, no work was
started) or `lost` (the VM went away or stopped before the end; its last save is kept).

## A run in Claude's cloud

It needs no `cloud` key, no pool and no token of ours: only Claude Code signed in with a claude.ai account, `gh` signed in with an account that can push,
and a project on GitHub with `.claude/commands/aof` committed. `aof cloud claude check` looks at each of them.

- Start it in a terminal of your own. Claude starts a cloud session only from one, so a script cannot.
- The session gets the last commit. The item must be committed, and other files that are not are named as not sent.
- Your branch, index and files stay as they are.
- The [Claude GitHub App](https://github.com/apps/claude) must cover the repository, and aof cannot see whether it does. Where it does not, Claude may
  upload your folder instead, with changes to tracked files that are not committed.
- The machine is an *environment* of your Claude account. Choose your own default with `/remote-env` in Claude Code, or set
  `remote.defaultEnvironmentId` in a project's `.claude/settings.json`. The check says which one applies. With none set, Claude picks one, and
  it may be made for another project, with that project's setup script and allowed sites.
- Some tools of Claude's cloud ask for your consent, and the session waits until you answer. It is told not to call them.
- The session is asked for a first commit that says what its machine is missing. That commit names the session, and from then on `aof cloud status`
  shows the link and `aof cloud claude send` works. Until then, look for it at [claude.ai/code](https://claude.ai/code).
- A run stays in the list, and its item counts as started, until it is collected. `--again` starts the item again all the same, there or on a VM.
- When `claude` ends with an error, the run is recorded as failed and its branch is removed, unless somebody has added to it.

### How it is going

Anthropic offers no way to ask what a session is doing, so aof reads the run's branch on GitHub and nothing else. Looking sends nothing.

| `aof cloud status` says | What it means |
| --- | --- |
| `started` | It has no commit yet, and was started less than 20 minutes ago. |
| `running` | Its newest commit is less than an hour old. |
| `quiet` | No first commit for 20 minutes, or no new one for an hour. A question may be waiting, or one step takes long. Look at the session. |
| `needs-you` | Its newest commit says so, with the question. Answer it with `aof cloud claude send`. Its next commit makes it `running` again. |
| `stopped` | Its newest commit says so, or Claude answered that the session is archived (a question that was asked before that is still shown as `needs-you`). |
| `done` | The item is done on the branch. |
| `failed` | It was never started. |
| `unknown` | The branch could not be read, and what this machine saw of it last is too old to go by. |

`aof cloud stop` only asks: the session is told to push what it has and do no more. One that waits for your consent does not read that. End it on its page.

### Bringing it home

`aof cloud collect` makes the local branch `aof/claude/<ref>-<run>`, names risky changes, and then removes the branch from GitHub. Your own branch, index and files stay as they are.

- It refuses a run that is `started` or `running`, and takes a `quiet` one, because only you can know that its session is over. When that goes on after all, its
  next push puts the branch back, and `collect` brings what is new.
- The branch stays on GitHub while an open pull request uses it, when `gh` cannot say whether one does, and when a commit arrives in the meantime.
- `--pr` opens a draft from the run's branch, which then stays there. Commits of your own on the local branch are not in it.
- A session can rewrite what it pushed. Commits that aof had seen before are kept under `refs/aof/claude/`, and `collect` names them.
- Once you have worked on the local branch it is yours. Later work comes on another one beside it.
- The session pushes to the project itself, so GitHub may have run a changed CI workflow before you see it. `collect` names such files, also when a later commit
  took them out again. It cannot name what was pushed and rewritten away between two looks at the run.

## When a VM is kept

`collect` leaves the VM alone, and says so, in these cases. Run it again once you have done what it says.

| What it says | What to do |
| --- | --- |
| The VM is up but could not be asked | Get back on its network. |
| The VM has stopped, and may hold work | Start it with the pool's own command. To give that work up, destroy it with the pool's own command. |
| It has work that no save could take in | Put it right on the VM, with the `ssh` line it prints, and run `collect` again: a save that failed for a moment then works. Only if you cannot, copy what you need of it and destroy the VM with the pool's own command. It names a git repository inside the work, a file or folder git cannot read, a file kept by Git LFS, or work with the Claude token in it. Nothing in a checkout that holds the token has left the VM since its last save, so take that out first. |

Files that `.gitignore` leaves out are never saved, and `collect` does not mention them. They go with the VM.

## Setting up a machine for VMs

Add a `cloud` key to the machine's own config, `~/.aof/aof.config.json`. A project's config is never read for it,
because these commands run with your sign-ins.

```json
{
  "cloud": {
    "workRepo": "owner/private-repository",
    "claudeToken": ["security", "find-generic-password", "-s", "aof-cloud-claude", "-w"],
    "pool": {
      "create": ["yarn", "--cwd", "<infra>", "vm", "create", "-Json", "-Holder", "{holder}", "-Vcpu", "{vcpu}", "-Hours", "{hours}"],
      "list": ["yarn", "--cwd", "<infra>", "vm", "list", "-Json"],
      "destroy": ["yarn", "--cwd", "<infra>", "vm", "destroy", "{id}", "-Json", "-Holder", "{holder}"],
      "ssh": "ubuntu@{name}",
      "keepAwake": ["runner-hold", "{minutes}m"],
      "requires": ["tailscale"]
    }
  }
}
```

- `workRepo` is the private GitHub repository that runs push to, as `aof/cloud/<run>/...`. It may be the project's own.
  GitHub Actions must be off while a run is going, because a run can push a workflow file. Deploy keys must be allowed,
  and your `gh` sign-in must be able to administer it. In a project's own repository, `main` should accept pull requests
  only, because a run's key can write to any branch that is not protected. For another host, give
  `{ "url", "addKey", "listKeys", "removeKey" }`: a git address and three commands, using `{title}`, `{key}` and
  `{id}`. `listKeys` prints `[{ "id", "title" }]`, and `[]` when there are none.
- `claudeToken` is a command that prints a Claude token. Make one that is used only for VMs. A `claude setup-token` token lasts a year, and Anthropic documents no way to cancel one.
- `pool` is how to reach your VMs. `list` must give `caps.maxVms`, or `run` cannot tell that the pool is full and may destroy a stopped VM. Each command answers in JSON: `{ "ok": true, ... }`, or
  `{ "ok": false, "code": "cap" | "leased" | "not-found" | "bad-request", "error": "..." }`. `ssh` is a destination,
  or a list of SSH options that ends with one.

Then run `aof cloud vm check`.

## What a run on a VM needs

- The item and its folder are committed. The VM gets the last commit, and nothing that is not committed.
- aof runs from a git checkout. The VM gets that checkout's last commit too.
- A project that names a Node version in `.node-version` or `.nvmrc` gets it. `work.worktree.prepare`, if set, runs
  on the VM before the item starts.

## Reading what comes back

Treat the branch as a stranger's code until you have read it. An agent with open internet access wrote it alone.
`collect` names changes to files that run by themselves, and never switches branch, merges or runs anything. With `--pr` it
opens no pull request with a changed CI workflow until it has named the files once. Work from a VM is not pushed to the project before that either, because GitHub
runs such files as soon as they are pushed.

## Tests

`yarn workspace @aof/cloud test` needs nothing. On a Mac it can run out of time, because macOS may hold back each `node` the
supervisor's tests start. `yarn workspace @aof/cloud test:linux` runs the same files in a Linux container, in about a minute.

`yarn workspace @aof/cloud test:container` needs Docker: it
prepares real containers over SSH and runs the real loop in them, with a stand-in for Claude. The first run
takes about three minutes, and downloads Node and aof's dependencies. Later ones start from the machine it prepared
(the image `aof-cloud-test-vm-prepared`, about 2 GB, which you can delete at any time).
