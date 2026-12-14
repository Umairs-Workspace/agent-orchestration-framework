# 230/06 · Refinement pauses before contracts and every build checks the current review — Outcome

## Delivered

### The decision checkpoint inside refine
When decision review is owed, refine stops after Decide, or before formulation for a story with no separate Decide stage. This holds for interactive, `--all`, autonomous and loop refines. No contract writer starts until the owner's current decision revision is covered, retained or skipped, and a cleared checkpoint resumes the remaining scope once without replaying Decide.

### The build gate on the current review
Every build route refuses `decision-review-missing` while the owner's current decisions are unreviewed. That covers direct drives, resumed lanes and wave dispatch, and the check runs again in the checkout the build uses. The refusal names the owning item and the `aof work drive decision-review <owner>` remedy, or shows the parked question and its answer command.

### Installed decision-review assets on both prompt versions
`aof work init` and `aof work update` install the Claude and Codex decision-review workflows as managed files on prompt versions 1 and 2. The golden init, update and project-init trees hold them.

## Assumptions

- **A small enough decision set** — the live flow completes only while the owner's decisions fit the reviewer's one-turn input bound (m230/F-20).
- **A trusted checkout for a Claude reviewer** — a Claude decision reviewer starts only where Claude already trusts the folder (m230/F-19).

## Gaps

### Carrying a kept answer across a re-review
- **Status:** open
- **Discharge condition:** the operator decides m230/F-22, and the answer either follows the unchanged decision or the SPEC's operator check is revised.
A kept answer carries forward only when the reworded finding is identical, and live reviewers reword it on every pass, so the operator answers the same challenge again after each revision.
