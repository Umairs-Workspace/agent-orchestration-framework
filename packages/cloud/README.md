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
| `aof cloud collect <run>` | Makes the branch `aof/cloud/<ref>-<run>`, names risky changes, then removes the push key, the VM and the run's own branches from GitHub. `--pr` also opens a draft pull request. |

All of them take `--json`. A run ends as `done`, `needs-you`, `stopped`, `failed` (setup failed, no work was
started) or `lost` (the VM went away; its last save is kept).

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
  `{id}`. `addKey` prints the key's id, and `listKeys` prints `[{ "id", "title" }]`.
- `claudeToken` is a command that prints a Claude token. Make a token only for VMs, so you can cancel it alone.
- `pool` is how to reach your VMs. Each command answers in JSON: `{ "ok": true, ... }`, or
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
`collect` names changes to files that run by themselves, and never switches branch, merges or runs anything.

## Tests

`yarn workspace @aof/cloud test` needs nothing. `yarn workspace @aof/cloud test:container` needs Docker: it
prepares real containers over SSH and runs the real loop in them, with a stand-in for Claude. The first run
takes about three minutes, and downloads Node and aof's dependencies. Later ones start from the machine it prepared
(the image `aof-cloud-test-vm-prepared`, about 2 GB, which you can delete at any time).
