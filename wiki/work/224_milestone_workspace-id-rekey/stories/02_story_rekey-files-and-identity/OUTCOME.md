# 224/02 · The runtime files, the pins and the checkouts move a duplicate id onto the canonical one — Outcome

## Delivered

### Runtime records move to the canonical id
`createRekeyFileParticipants` renames and rewrites the workspace descriptor and every loop ask, stop, resume and start record (a start request's file name included) that names the duplicate id; where both ids hold one, the canonical record stays and the other is reported; the preview writes nothing.

### Every workspace that resolves to the duplicate is pinned to the canonical id
Each project root that `resolveWorkspaceId` answers with the duplicate is re-pinned in `.aof/aof.config.json` (a path-derived one gains its first pin), and the published repo marker names the canonical id with its own `publishedAt` kept; the identity is written after every other file.

### A managed checkout is moved and never deleted
A lone `checkouts/<duplicate>` is renamed to `checkouts/<canonical>` and re-pinned; a checkout held under both ids, or a project configured only by a root `aof.config.json`, is a blocker that refuses the apply.

### One home for the descriptor path
`workspaceDescriptorPath(workspacesRoot, id)` in `global-node-registry.mjs` is the one place a descriptor's path is built, used by both the snapshot and the rekey.

## Assumptions

- **Daemons stopped** — the file moves assume no daemon is rewriting these records during the apply, which 224/03's launcher lock guarantees.
