# 255/00 · Lease a VM and give it back — Outcome

## Delivered

### A machine declares its own VM pool
The `cloud` key in `~/.aof/aof.config.json` names the pool's create, list and destroy commands. A project's config is never read for it.

### `aof cloud check`
It says whether this machine is ready, names each thing that is not, and creates nothing.

### One VM for one run
A VM is leased under a name made from the project, the item and the run. `aof` destroys only the VM that run holds, and never with force.

## Gaps

### The real pool
- **Status:** open
- **Discharge condition:** 255/08 has leased and given back a VM from the real pool.
The commands have been tried against a scripted pool and a pool of containers.
