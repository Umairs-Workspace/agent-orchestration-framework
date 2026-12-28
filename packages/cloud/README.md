# @aof/cloud

`aof cloud` gives one work item to a fresh cloud VM, lets it work with nobody present, and brings the branch
back. The reasons for how it works are in the milestone's `ARCHITECTURE.md`
(`wiki/work/**/255_milestone_run-work-on-a-cloud-vm/`).

| Command | What it does |
| --- | --- |
| `aof cloud check` | Says whether this machine is ready. Creates nothing. |
| `aof cloud run <ref>` | Creates a VM, prepares it, starts the item and returns. `--hours` (4, at most 12), `--vcpu` (4), `--wait-for-vm <minutes>`. |
| `aof cloud status [<run>]` | What each run is doing, or how it ended. Works after the VM has gone. |
| `aof cloud logs <run>` | The end of the loop's log, as last pushed. |
| `aof cloud stop <run>` | Asks the run to finish its step, save and end. |
| `aof cloud collect <run>` | Makes the branch `aof/cloud/<ref>-<run>`, names risky changes, then removes the push key, the VM and the run's own branches from GitHub. It does that only when this machine has everything the VM had; otherwise it says what is left and how to go on, and can be run again. `--pr` also opens a draft pull request. |

All of them take `--json`. A run ends as `done`, `needs-you`, `stopped`, `failed` (setup failed, no work was
started) or `lost` (the VM went away or stopped before the end; its last save is kept).

## When a VM is kept

`collect` leaves the VM alone, and says so, in these cases. Run it again once you have done what it says.

| What it says | What to do |
| --- | --- |
| The VM is up but could not be asked | Get back on its network. |
| The VM has stopped, and may hold work | Start it with the pool's own command. To give that work up, destroy it with the pool's own command. |
| It has work that no save could take in | Put it right on the VM, with the `ssh` line it prints, and run `collect` again: a save that failed for a moment then works. Only if you cannot, copy what you need of it and destroy the VM with the pool's own command. It names a git repository inside the work, a file or folder git cannot read, a file kept by Git LFS, or work with the Claude token in it. Nothing in a checkout that holds the token has left the VM since its last save, so take that out first. |

Files that `.gitignore` leaves out are never saved, and `collect` does not mention them. They go with the VM.

## Setting up a machine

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

Then run `aof cloud check`.

## What a run needs

- The item and its folder are committed. The VM gets the last commit, and nothing that is not committed.
- aof runs from a git checkout. The VM gets that checkout's last commit too.
- A project that names a Node version in `.node-version` or `.nvmrc` gets it. `work.worktree.prepare`, if set, runs
  on the VM before the item starts.

## Reading what comes back

Treat the branch as a stranger's code until you have read it. An agent with open internet access wrote it alone.
`collect` names changes to files that run by themselves, and never switches branch, merges or runs anything. With `--pr` it
does not publish a changed CI workflow until it has named the files once, because GitHub runs them as soon as they are pushed.

## Tests

`yarn workspace @aof/cloud test` needs nothing. On a Mac it can run out of time, because macOS may hold back each `node` the
supervisor's tests start. `yarn workspace @aof/cloud test:linux` runs the same files in a Linux container, in about a minute.

`yarn workspace @aof/cloud test:container` needs Docker: it
prepares real containers over SSH and runs the real loop in them, with a stand-in for Claude. The first run
takes about three minutes, and downloads Node and aof's dependencies. Later ones start from the machine it prepared
(the image `aof-cloud-test-vm-prepared`, about 2 GB, which you can delete at any time).
