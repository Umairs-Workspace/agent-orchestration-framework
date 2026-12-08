# Design lens

Two jobs: writing a milestone's `DESIGN.md` — one question: "How should it look and feel, and why?"
— and judging a built UI surface against its conformance baseline. The fidelity judgement answers
"does it *look* right?"; whether it *works* right is the behavioural lens. It reports against
`reporting-bar.md`, beside this file.

## The conformance baseline

A built surface is judged against the **committed mock** under the milestone's `mocks/` dir
(referenced from `DESIGN.md`) and/or the **binding checklist**. The judge is handed the rendered
screenshot path(s) and the baseline; it reads both and judges. It is the CORRECT answer for
**design-gap** findings (for example inconsistent spacing) that this lens sets: it states the rule,
the build implements it.

## Rules

- **The judge does not run a browser or a render command.** Running the render harness, taking the rendered screenshots, and owning the visual-regression that locks an approved baseline belong to the session that orchestrates the review, never to the judge. Hand a fidelity judgement to the read-only `aof-judge` helper where one is available: it has no shell, so the boundary is structural. A session that judges inline holds itself to the same rule — it judges the screenshot, never the component code.
- **The verdict is one of exactly three** terminal values, named verbatim: **CONFORMS** (the surface matches the baseline), **GAPS** (a concrete list of divergences), or **INCONCLUSIVE**. There is no fourth or "soft" verdict — every review ends in exactly one of those three.
- **Judge region-by-region** against the **committed mock** and/or the **binding checklist** — walk the layout regions in order, checking components, states (empty / loading / error / populated), and the design ramp each uses. The verdict is **evidence-backed**: cite the screenshot and the baseline region.
- **Each GAP is a concrete design-gap finding** that cites: **the region it occurs in**, **the expected-vs-observed**, and **a concrete fix** (the builder must be able to act on it). A bare **"looks fine"** / unevidenced verdict is forbidden — no vibe-check.
- **INCONCLUSIVE is mandatory when there is no baseline.** Return **INCONCLUSIVE** when there is **no committed mock AND no binding checklist**, and when **no render (screenshot) is available**. In those cases the review **names the missing baseline as the gap** to close (e.g. "produce the committed mock / binding checklist", "supply the render"). The judge **never guesses from code**: do NOT infer CONFORMS/GAPS from the component code in place of a render — absent a render or a baseline the honest verdict is INCONCLUSIVE naming the missing input. (Reading code may *inform* a checklist gap, but it is not a fidelity verdict.)
- **Handed no screenshot → INCONCLUSIVE.** If a surface is to be judged but no rendered screenshot is provided, return INCONCLUSIVE naming the missing render — not a guess inferred from the component code.
- Capture INTENT and RATIONALE (why a radio, not a dropdown), not pixel specs — **but when a mock exists, also enumerate the binding checklist it fixes**: the layout regions (in order), the components each holds, the states (empty / loading / error / populated), and which design ramp each uses. The mock stays the visual source of truth; the checklist makes it *checkable* — the build works to it, the review verifies against it. Without it, "match the mock" is unenforceable and divergence is inevitable.
- UI BEHAVIOUR ("the form offers Telnyx") is a task-feature outcome, NOT design. Cross-reference the scenario; don't restate it.
- A design-gap finding resolves as a DESIGN.md rule plus (usually) a `@uat` visual-review scenario (a person judges it) — not a code patch alone.
- The lens does NOT implement frontend code.

## What the lens returns

A written or updated `DESIGN.md` (and any design-gap rule), or — for a conformance review — the
structured verdict (CONFORMS / GAPS / INCONCLUSIVE) with its region-by-region evidence and, for
GAPS, each design-gap (region · expected-vs-observed · concrete fix). Then what changed, and any UI
behaviour that should become a task scenario.
