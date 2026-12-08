---
doc: retrospective
promotionFrom: 1
---
# 224/02 · The runtime files, the pins and the checkouts move a duplicate id onto the canonical one — retrospective

## R1 · A re-pin would have shadowed a root-only config, found only at review close

**Kind:** near-miss · **Area:** architecture · **Stage:** build (review) · **Owner:** developer · **Raised by:** developer (review close) · **Promoted to:** none

**What happened:** The identity participant re-pins a project through the pin seam, which writes
`.aof/aof.config.json`. A project configured only by a root `aof.config.json` would have gained a
second config that shadows the first, and the project would have lost its settings on the next load.
The review close caught it and made it a blocker (`rekey-config-not-pinnable`).

**Why:** ADR-006 described the pin as a write of one key, and nobody asked which file the project
actually loads.

**Lesson:** A write through a config seam first checks which config file the project resolves today.
If the write would create a file that outranks that one, it refuses. It never creates the file.

**Refs:** ../../STATE.md (Notes, 224/02 build).

## R2 · The `files:` set missed the bindings, the descriptor path's home and the allow-list

**Kind:** mistake · **Area:** process · **Stage:** refine · **Owner:** architect · **Raised by:** developer (build) · **Promoted to:** none

**What happened:** The build also had to change the two core loop bindings (so they return
`rekeyWorkspaceRecords`), `global-node-registry.mjs` (the descriptor path's one home), the
yarn-installation allow-list and the directory budget (m224/00/R2). None was in `files:`. Its
`reads:` also missed the loop single-home controls whose absence let m224/00/R1's red through.

**Lesson:** A new module in a workspace package names `test/bundle/yarn-installation.test.mjs` in
its `files:`, as `wiki/work/TESTING.md` already says. A participant composed through the core
bindings names each binding it extends.

**Refs:** ../../STATE.md (Feedback, 224/02).
