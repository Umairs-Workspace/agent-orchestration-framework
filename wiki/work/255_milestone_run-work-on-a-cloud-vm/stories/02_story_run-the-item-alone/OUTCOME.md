# 255/02 · Run the item with nobody there — Outcome

## Delivered

### A run ends by itself and says how
A supervisor on the VM starts the item, saves, keeps the VM awake and keeps time. The result comes from the item's own status, not from an exit code.

### `aof cloud status`, `logs` and `stop`
They work after the laptop was closed, and `status` and `logs` after the VM has gone. A VM that has gone quiet is asked before its run is called lost.

### The two secrets are in memory only
The Claude token and the push key are in no file, argument list or log on the VM.

## Assumptions

- **Nothing on the VM is hostile to the run** — the job runs as the same user as the supervisor, so it can read its own token and can push with the key.
