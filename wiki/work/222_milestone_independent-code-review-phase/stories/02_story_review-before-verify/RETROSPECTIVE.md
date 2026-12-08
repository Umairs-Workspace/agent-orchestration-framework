---
doc: retrospective
promotionFrom: 1
---
# 222/02 · Require a clean independent pass before verify — retrospective

## R1 · The live witnesses found two blockers that every fixture passed

**Kind:** mistake · **Area:** code · **Stage:** verify (@manual E12/E13) · **Owner:** developer · **Raised by:** verifier (live runs) · **Promoted to:** none

**What happened:** On their first live runs, both code-review paths failed. The Codex review never
started its turn: `codex-app-server.mjs` writes the launch command into the metadata line and then
sends it again. A review's command carries the pass, the typed diff and the 11 KB installed QA role,
and the turn text measured 66,141 bytes against a 65,536-byte limit (F-03). The Claude review found
the seeded Blocker, but it wrote the change id as the after tree alone. The strict validator recorded
the whole review stale, and the loop halted `run-not-retryable` (F-04).

**Why:** The fixtures model neither condition. Their commands are one line, their QA role is one
sentence, and their review doubles copy every identifier exactly. The duplicate metadata predates 222;
it became harmful only when 222/01 made a launch command long.

**Lesson:** A change that lengthens what a runtime receives is tested at real sizes: the installed
role files and a diff at its typed ceiling (E14). An identifier a model must echo back is named whole
in the prompt, with its shape spelled out (E15). Validation stays strict. Run the live witness before
the build is called done: here it was the only lane that could find either defect.

**Refs:** ../../VERIFICATION.md F-03, F-04; ../../DECISIONS.md D24; tasks/04_codex-review-input.feature, tasks/05_review-identity.feature.

## R2 · A control that anchors across a line break fails on a CRLF checkout, and a later door broke an earlier fixture

**Kind:** mistake · **Area:** code (test) · **Stage:** verify · **Owner:** developer · **Raised by:** verifier (story suites) · **Promoted to:** none

**What happened:** FF-22202's planted-cap check anchored on a two-line snippet. It passed in the LF
lane and failed on this `core.autocrlf` checkout (F-01). 222/03 merged after 02, and its door now
refuses a story that owes a code review. The code-review fixture's verify double runs the real
`work:status done`, so the legacy-story outline row threw out of the loop (F-02).

**Lesson:** A source-text control reads LF-normalised. A double that calls a real door handles that
door's designed refusals the way the real phase does. A story that adds a refusal at `work:status`
runs the code-review fixture's suite.

**Refs:** ../../VERIFICATION.md F-01, F-02; ../../STATE.md (222/02 verify feedback).

## R3 · Setting up the witness cost sessions

**Kind:** near-miss · **Area:** process · **Stage:** verify · **Owner:** product-owner · **Raised by:** verifier · **Promoted to:** none

**What happened:** The first disposable story had no `reads:`/`files:`, so both makers stopped
without building. The loop still sent the empty change to review (F-05). After a failed review,
`--resume` did not carry `--no-repair` and started a repair session. With the F-03/F-04 re-runs, the
witnesses used about 12 full sessions and 4 cut short, against the ~8 approved.

**Lesson:** Before a paid live witness, run the disposable story's record through validate, and
dry-run the loop, then check that `files:` is declared. Pass `--no-repair` on every `--resume`. Seed
a defect by wrapping the maker's own code after its last turn, so its tests stay green.

**Refs:** ../../VERIFICATION.md (Live acceptance, earlier attempts), F-05; ../../DECISIONS.md D24.
