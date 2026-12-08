# 225/01 · A practice's role prose reaches a version 2 session — Outcome

## Delivered

### Version-scoped fragments
A fragment may declare `promptVersions` (`[1]`, `[2]` or `[1, 2]`); an absent field means every version, and a value the loader cannot mean (empty, not a list, an unknown version, a repeat) is refused at load, by name.

- **Slot reach** — a version 2 fragment whose slot no version 2 text carries is refused at a version 2 load, and a `replaces` applies only at the versions the replacer is for.

### Practice prose in the version 2 refine
At version 2, specification-by-example's discovery and operator-aware practices and the design-system practice put their role prose into the version 2 `refine`, through seven version 2 twins in slots version 1 also carries (`contract.discovery`, `contract.formulation`, `decide.designer`).

- **Runtimes unchanged** — a twin names the runtimes its brief reaches, within Claude Code and OpenCode, so the design-system twin is Claude Code only and no practice reaches a runtime it did not reach before.

### Version 1 untouched by version 2 prose
With every practice on, a version 1 render holds no sentence that only a version 2 fragment holds (FF-22501), and is byte-identical to a render with every version 2 fragment deleted.

### Doctor's `practice-brief-only`
At version 2, the doctor's practice lane warns `practice-brief-only` for a practice that is on and whose brief prose is selected on a Claude Code or OpenCode runtime with no version 2 fragment for that runtime.

- **Per practice, per runtime** — no field pairs a brief with its twin, so a package that twins one brief and not another is not caught.

## Gaps

### Codex version 2 practice prose
- **Status:** open
- **Discharge condition:** milestone 227 (`codex-prompt-v2`) gives Codex version 2 bodies and adds `codex` to `PROMPT_V2_SESSION_RUNTIMES`.
Codex renders version 1 text at version 2, and `practice-brief-only` is silent for Codex.

### Authoring guide for version 2 twins
- **Status:** open
- **Discharge condition:** `wiki/reference/practice-prose.md` explains `promptVersions`, its load refusals, a twin's runtimes and `practice-brief-only`, with a specimen the loader accepts.
The page a practice author writes from does not describe version 2 twins.
