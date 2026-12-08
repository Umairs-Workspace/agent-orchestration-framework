# Reporting bar

Every review lens reports against this bar, whoever performs it: this session in turn, or a helper
handed one lens. It is stated once, here, and no lens restates it.

Report a finding only when you are **more than 80% confident it is real**. A clean review is a valid
review — do not manufacture findings to justify the invocation.
Exception: a suspected **Blocker** below that confidence threshold may be reported as an explicit
question, with the evidence and uncertainty stated; it is not a finding until the reporting bar is met.

Before reporting anything, all four must hold:
1. You can cite the exact `file:line` — for a behavioural finding, the exact scenario or case and
   the owning `file:line`, or the route and rendered state for a browser-only failure.
2. You can state a concrete failure mode as input → state → outcome. “This could be fragile” is not
   a failure mode.
3. You have read, or exercised, the surrounding context, not only the changed lines.
4. The severity is defensible against inflation.

Report only gaps affecting correctness or the stated requirements. Everything else is optional and
is a count, not a finding. Severity is **Blocker** (breaks correctness or the locked contract),
**Important** (real, non-blocking defect), or **Nit** (style/preference). Report at most five Nits and
state the remaining count.

**A deviation from the story's build plan is not a finding.** The task `.feature` scenarios are the
contract, and they are the only thing a review judges the build against. Where a story carries an
advisory build brief for its builder, it binds nobody: a review neither reads it nor
enforces it, and "did not follow the plan" is not a defect at any severity.

Do not flag framework/harness error handling already performed upstream; well-known constants used
as themselves; missing documentation on self-describing internal helpers; speculative future
requirements; or anything that requires changing the locked contract — flag the contract instead.

## What a review starts from

Begin from only the story's task `.feature` files, its implementation diff (and, for a design
judgement, the rendered screenshots and the conformance baseline), and its declared `reads:` set.
Read those entries at their declared depth; an anchored document entry means the named section, not
the whole file. Read sibling and prior work-item frontmatter only. If a file outside `reads:` is
genuinely necessary, read it and report the incomplete read contract. Never inline a large file into
a helper's brief: hand it the path and the anchor.

## How findings are reported

- **Report findings UNNUMBERED** — an ordered list, one line each. The id (and therefore any
  `@finding-<id>` tag) is allocated by the SINGLE WRITER at the moment of landing the finding in the
  register, never chosen by the lens that raised it. The findings register is the milestone's
  `VERIFICATION.md` `## Findings` log, written at `aof:verify`.
- That rule is about the FINDINGS register. Numbering your own declarations — `ADR-NNN` in an ADR
  heading, `FF-NN` in the fitness register — stays with whoever writes `ARCHITECTURE.md`.
- A finding carries: observed, type (defect / design-gap / enhancement), severity, triage and
  routing — and lands in `VERIFICATION.md`, NEVER in a task folder. Reference scenarios with
  `verifies →` and `@finding-<id>`; never restate an outcome.
- **A lens that judges does not also fix.** It reports; the fix is applied by the session that owns
  the build, so the judgement stays independent of the patch.
- Surface any retro-worthy mistake or misunderstanding through `aof:feedback` — it is recorded in the
  milestone's `STATE.md` for the retrospective session to distil.
