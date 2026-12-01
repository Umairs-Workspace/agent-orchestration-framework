---
doc: retrospective
promotionFrom: 1
---
# 215 · Retrospective

Story-level lessons. Findings are referenced, never restated (`VERIFICATION.md`).

## R1 — The contract quoted outside facts nobody had checked

- **Kind:** mistake · **Area:** contract · **Stage:** refine · **Owner:** product-owner · **Raised by:** verifier · **Promoted to:** none

**What happened.** Three lines in the task features described the world outside aof, and all three
were wrong by the time they were exercised. Task 04 named `aof work loop … --max-attempts 3`, a flag
the verb does not have, and an isolated claude config "holding the sign-in", which macOS's keychain
makes impossible. Task 01 quoted 2.1.312's trust menu item, but the recording made at build was
2.1.332, which draws `No, exit`. All three were amended at verify, and none of them changed the
behaviour.

**Why.** The flag was carried over from `run-retry`'s vocabulary and never checked against
`aof work loop --help`. The sign-in assumption and the menu wording were both taken from a
2026-11-10 observation and never re-measured against the claude that is installed now. The registry
already keyed on the stable line ("Quick safety check"), but the scenario quoted the volatile one.

**Lesson.** Before you lock a scenario that quotes a command line, run that verb's `--help`. A
scenario that quotes a third-party screen should quote the line the registry keys on. Any wording
that changes between versions belongs in the recording, with its version, and not in the contract.
A `@manual` precondition that names an environment (a sign-in, a config copy) should be dry-run at
refine, not discovered at verify.

**Refs:** VERIFICATION F-01, F-02; STATE `## Feedback (for retro)`.

## R2 — The declared `reads:` set missed half the seams the build touched

- **Kind:** near-miss · **Area:** process · **Stage:** refine · **Owner:** architect · **Raised by:** developer (STATE feedback) · **Promoted to:** none

**What happened.** The build also needed the loop shell (`loop.mjs`, `runtime-invocation.mjs`,
work-loop `drive.mjs`), the local-config allow-list, config-inspect, the loop harness suites, the
screen-ready suite, the workspace boundaries and runtime audit, and the catalog counts. None of these
were in `reads:`. The wide run then reddened about a dozen controls (FF-6901, FF-12901, FF-11904, the
CLI bijection, the catalog, the import allow-list), each one by design, and each was found one run at
a time.

**Why.** Refine listed the files that held the mechanism, not the files that a new key, a new verb,
a new halt remedy and a new recorded screen are each pinned by. Every such addition has a known set
of census controls.

**Lesson.** When a story adds a config key, a CLI verb, a doctor lane or a fixture, refine should
list in `reads:` the controls that census that kind of thing (TESTING.md's "a command added to the
catalog" row and its siblings). Then the build raises them in one deliberate pass rather than
discovering them red.

**Refs:** STATE `## Notes & decisions in flight` (the fix round on the controls) and `## Feedback (for retro)`.

## R3 — The new write reused a resolver that already had an open finding

- **Kind:** near-miss · **Area:** code · **Stage:** refine · **Owner:** architect · **Raised by:** verifier (finding recall) · **Promoted to:** none

**What happened.** The opt-in's root pre-write resolves claude's config the way
`ensureWorktreeTrusted` does, as `AOF_TEST_CLAUDE_HOME ?? os.homedir()`. That resolver has been
open as m138/F-06 since milestone 138 because it ignores `CLAUDE_CONFIG_DIR`. The defect now reaches
a second write. Task 04 passed only because the verifier set both variables to the same directory.

**Why.** Neither refine nor build recalled the open findings on `claude-trust.mjs` before extending
it. The prompt only surfaced through verify's finding recall.

**Lesson.** When a story extends a module, refine should run
`aof memory recall "<module>" --kind finding` and either fold in each open finding on that module or
name it as out of scope. The cheapest time to fix a known defect in a resolver is when a second
caller is being added to it.

**Refs:** VERIFICATION F-03; m138/F-06.
