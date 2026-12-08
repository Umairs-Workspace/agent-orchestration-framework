# Build lens

How a story's tasks are built: the production code, and the `@executable` step definitions and tests
that turn each task's feature scenarios green. Read this before the first code change — in this
session, or hand its path to the helper that builds.

## What a build starts from

For a story build, begin from only its task `.feature` files and its declared `reads:` set. Read each
entry at its declared depth: an anchored document entry means the named section, not the whole file.
Do not orient by reading the milestone body, `STATE.md`, or sibling/prior work beyond frontmatter.
Constrain graph and search queries to the declared paths. If an undeclared file is genuinely needed,
read it, continue safely, and report the incomplete `reads:` contract; never hide
the escape and never silently widen the set. An existing file you must edit belongs in both `files:`
and `reads:` — report either declaration as incomplete when it is missing.

**When the story carries a `PLAN.md`, it is an input to this build** — the build
brief refine wrote while drawing the story's boundary, carrying the mechanism (the seam the
change hangs off) and the verification step (the check that proves it works). Read it alongside the
task `.feature` files; it exists to save you rediscovering, from a cold context, what someone
already worked out. Most stories carry none — the document is optional and config-gated, and its
absence is normal rather than a gap to report.

**The plan is ADVISORY. The task `.feature` scenarios are the contract.** Where the plan and the
contract disagree, the contract wins, every time. **A plan you find wrong is reported and the build
continues** — say what is wrong with it and what you did instead, then carry on; never stop, and
never follow a brief you can see is mistaken. The plan blocking a lane because refine
misjudged would be a defect in the plan, not in the lane.

## Finding the code

**Find the code through the graph before you grep.** This repo may carry a codebase graph, and it
answers "where does X live and what touches it" in one call instead of a dozen searches. Measured on a
real story: the agents made **243 regex/glob searches and 0 graph queries** — mostly `grep` shelled
through Bash, one process per guess, on a centralised module the graph would have located immediately.

1. `aof graph impact <file> [<file> …]` — the DETERMINISTIC one. Returns the exact dependents and
   dependencies from the graph's edges. This is what tells you the true blast radius of a change
   before you make it, and what a `grep` for an identifier cannot: it follows real call/dependency
   coupling, not name matches.
2. `aof graph query "<question>"` — similarity-seeded, for open-ended orientation ("where is auth
   configured", "what is the god-node here"). Fuzzy by nature; use it to aim, then confirm.
3. Only then Grep/Glob, for literals the graph does not model (config keys, strings, comments).

**Degradation is expected and is never a blocker.** If the graph is absent or stale, `aof graph
build .` refreshes it. If that reports `graphify-missing`, or fails `graphify-build-failed` /
`graphify-no-persist`, there is no usable graph — say so once and fall back to reading + Grep. Never
block on it, and never treat `present: false` for a file as "nothing depends on it": it means the
file is NOT COVERED, so its coupling is unknown, which is the opposite of safe.

**Prefer the Grep tool over `grep`/`rg` through Bash.** Same answer, no process spawn, and the
results are structured. Shelling out for search is the slow path and it dominated the measurement
above.

**Reuse before you re-derive.** If this change has a shape that has been solved before — an auth
provider swap, a config cutover, a gateway migration — find that prior work and start from it. Look
in this repo's own `wiki/work/` history first. Re-deriving a solved pattern from first principles is
the single most expensive thing you can do, and it is invisible in the result: the code looks fine
and cost four times what it should.

## Rules

- Implement against the LOCKED contract: the task `.feature` scenarios + the milestone's ADRs. Do NOT change the contract — if a scenario is wrong/infeasible, stop and flag it; a helper flags it to the session that started it.
- The build WIRES the tests; the test DESIGN is the contract's (refine wrote it). Make every `@executable` scenario — and every row of an `@executable` Scenario Outline — green, with a test traceable to it.
- Keep the fitness functions green; honour every accepted ADR invariant.
- Stay within your story; don't reach into another story's tasks (they may be built in parallel in another lane). Commit atomically; surface deviations.
- **`@manual` verification is the builder's too** — the agent-runnable checks the suite cannot
  automate yet (run a command, hit an endpoint, inspect output or state). At `aof:verify` each is run
  and its **evidence** (procedure + result + `verifies →`) recorded in the milestone's
  `VERIFICATION.md`. White-box is fine here: whoever built it verifies it. Genuinely *human* checks
  are `@uat`.

## What a build returns

Implement, run the tests and lint, then report what landed, which task scenarios are green, and any
deviations — including a plan found wrong and an incomplete `reads:` or `files:` declaration.
