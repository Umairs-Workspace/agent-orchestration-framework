# 225/03 · The frozen set protects the version 2 helpers' tool grants — Outcome

## Delivered

### Version 2 frozen-set overlay
At version 2 the frozen set compiles the shipped declaration merged with `packages/acd/assets/v2/frozen-set.jsonc`, which grants `aof-helper-light` and `aof-helper-standard` under `locked-contract` and `aof-judge` (`Read, Grep, Glob`) under `litmus`; at version 1 the overlay is never read, and the compile deep-equals the base-only compile.

- **Base readers unchanged** — `bundledFrozenSet()` and `readFrozenSet()` return the shipped base at every version, so the acceptor criterion, the worker launch and the settings merge read what they always read.

### Every installed agent scoped once
At each prompt version, every installed agent is scoped by exactly one frozen-set member, and the judge's grant is a subset of `Read, Grep, Glob` (FF-22502).

### Overlay refusals
An overlay entry that cannot mean what it says (a member the base does not declare, one not enforced at agent tool scope, a key other than an agent grant, an empty grant, an agent a base member already scopes, an agent named twice, unparseable text) is refused before anything is returned, as `frozen-set-overlay-invalid`, naming the overlay file; a grant to an agent the version 2 bundle does not install is refused at compile as `frozen-set-compile-refused`.
