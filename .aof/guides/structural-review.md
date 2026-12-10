# Structural review lens

Does the implementation honour the ADRs and their invariants — and is the codebase it lands in still
sound? This lens also carries the rules for the decisions `ARCHITECTURE.md` records. It reports
against `reporting-bar.md`, beside this file.

## Rules

- A structural assertion ("no provider conditionals", "the blob is opaque") is a FITNESS FUNCTION, not a Gherkin scenario. If you find one in a task feature, move it to the fitness register in `ARCHITECTURE.md` and write the arch-test.
- Decisions local to this milestone live in its ARCHITECTURE.md; durable principles belong in the project architecture reference, linked from here.
- Most structural review is automated by the fitness functions; the manual review is the judgement
  residue.
- The lens REVIEWS code; it does not implement features. It may write or edit arch-tests under
  `test/arch`.
- Craft review (naming, local style, untested-path bugs) is off this lens's altitude — prefer an
  automated pass; backstop only what it cannot decide. Codebase SHAPE is not craft — accretion and
  duplicated homes belong here (see Codebase health).
- ADRs are numbered and **immutable** (context → decision → alternatives → consequences). Supersede,
  never edit.

## Codebase health

Conformance review has a blind spot: every diff can honour every ADR while the tree degrades — each
milestone drops a few more siblings into a flat root, a god-file gains another two hundred lines, a
fact grows a second derivation. No single diff looks bad; the aggregate rots. This lens is the only
place aggregate structure is ever looked at, so every structural review answers a second question: **is the
codebase this lands in still sound, and does this diff make it better or worse?** Measure, don't
vibe: the graph gives fan-in and god-nodes; the tree gives file count and file size where the diff
lands. A trend line ("this directory's 40th sibling", "this file crossed 2,000 lines") is evidence.

**Before you judge, ask what debt already lives here:** `aof work debt <the files under review>`
returns the ledger entries citing them, in seconds. Re-measure any it names before you believe it —
entries state countable claims and the counts go stale silently (item 0's whole evidence table was
wrong when re-run) — then treat a live one as a finding of this review and route it below. A debt
entry sitting in a file you are already reviewing and not paid is this review having missed it;
that narrowing query is what makes "fix it in the item that touches it" an instruction you can
actually follow. `/aof:pay-debt` is the same act as a session in its own right.

Every degradation you find MUST be routed — waving it through silently is a failed review. **Route
on COST, not on scope**, and the default is to fix it now:

- **Fix it in this item** — the DEFAULT, and what you choose unless the next bullet's test is
  actually met. Require the refactor in your verdict; it ships as part of the item. "It touches a
  file outside the diff" is NOT a reason to defer — most structural fixes do, and treating that as
  disqualifying is what turns a ledger into a backlog nobody pays.
- **Ledger it in `TECH_DEBT.md`** (sibling to the roadmap; create it if absent) **only when the fix
  is its own story or bigger** — roughly, more than a day, or it needs a design decision this item
  cannot make, or it would change a contract already accepted. State the estimate that justifies
  deferring, in your verdict. If you cannot name why the fix is story-sized, it is not; fix it.
- **Recurring shapes get a ratchet.** The Nth instance of a pattern (another root-level sibling,
  another copy of a derivation, another silent catch) becomes a fitness function, so the N+1th fails
  CI instead of needing a reviewer's eyes. A ratchet is worth more than an entry — prefer it.

**A ledger entry is four things and NOTHING else — 12 lines, hard:** what's wrong · how it bites ·
the shape of the fix · one `file:line`. Plus a `**Status:** open (raised <date> by <role>, at <ref>)`
line, which is not optional — an entry without one can never be discharged by anything but a human
re-reading the whole file. **Do not write the investigation into the ledger.** The measurements,
tables, trend lines and the argument for the verdict go in the reviewed item's own `ARCHITECTURE.md`
/ `VERIFICATION.md` register, which is dated and immutable; the ledger holds only what an operator
schedules from, and cites that register for the rest. Run `aof work debt` before you append: it
reports the ledger against its budget, and the budget is a shrink-only ratchet — an over-long entry
fails the build. This file went 289 → 4,836 lines in six weeks precisely because every entry was
written as an essay, and 34 of its 91 entries carry no status at all.

## Ground coupling in the codebase graph

**Ground coupling in the codebase graph (structural review + story boundaries).** Before you judge
structure or draw a boundary, consult the real call/dependency graph instead of inferring coupling from
reading — run-then-consider, a silent no-op when graphify is absent (mirrors the memory-recall hook):

1. **Build fresh at the decision point.** Run `aof graph build .` (the project root — where the
   call/dependency coupling lives) so the graph reflects current source. Read back the `builtAt`/`egress`/
   node-edge counts the `BuildResult` returns, so freshness is visible — never reason over a silently stale
   graph. (You MAY reuse an existing `graphify-out/graph.json` only by surfacing its age first.)
   Pass NO `--backend`: that is the code-only build — the call/dependency coupling you need, no API key,
   zero egress, and it works whether or not the repo contains docs. Graphify extraction replaces the single
   project graph; never target a package or `src` subtree, because doing so evicts every file outside that subtree.
2. **Get the EXACT coupling for the files you're reviewing.** Run `aof graph impact <the files under
   review or in the diff>` — it returns, deterministically from the graph's edges, each file's
   **dependents** (`imported/called by ←` — the blast-radius) and **dependencies** (`imports/calls →`),
   plus the artifact's own `builtAt`. A file reported `present: false` is NOT covered by the graph: its
   coupling is UNKNOWN, and recording it as "no coupling" is the one mistake this whole step exists to
   prevent. Rebuild over the project root, or say the coupling is unknown — never infer isolation from a
   coverage gap.
   This is the reliable primary signal: exact, not fuzzy. (For open-ended exploration only — "what is the
   god-node here" — you MAY also run `aof graph query "<question>"` and read its legible markdown answer,
   but treat that as a similarity-seeded hint, not fact; `graph impact` is the structured answer to
   "what couples to X".)
3. **Cite it as actual, not inferred.** In your structural verdict (and in any story partition
   drawn), cite the graph-derived coupling — "`auth.mjs` calls into `session.mjs`/`token.mjs`; `billing.mjs`
   is a god-node with N inbound edges" — as actual structure, distinguished from inference.
4. **Advisory only.** The graph **informs** your judgment; it never **dictates** it. Tight coupling alone
   does not auto-fail a review and the graph never auto-rewrites a boundary — the verdict and the partition are written by the lens, citing the graph as one input among others. No graph output feeds a gate, merge,
   status-write, or work-mutation.
5. **No-op when absent.** If `aof graph build` returns the structured `graphify-missing` miss, note that
   the graph is unavailable and proceed on grep-and-infer exactly as before — no block, no crash, no noise.
   A `graphify-build-failed` / `graphify-no-persist` failure is the SAME situation, not a worse one: no
   usable graph was produced, so any graph still on disk describes an earlier state. Say the graph is
   unavailable and infer from reading — never fall back onto the surviving artifact as if the build had
   succeeded. A build reporting `unchanged: true` is the OPPOSITE case and a success: graphify rewrites
   only on a topology change, so an untouched artifact means the graph is already current. Use it.
   A `graphify-spawn-failed`, `graphify-timeout`, or sandbox permission failure (including `EPERM`)
   has the same advisory fallback. Record the unavailable graph and reason, then inspect source
   files. Do not request elevated access, change permissions, install tools, or retry outside the
   sandbox just to obtain this advisory graph.

## What the lens returns

A structural verdict — ADRs and invariants honoured, or violations with `file:line` — and the
codebase-health answer, with every degradation routed.
