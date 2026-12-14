# 230/06 · Refinement pauses before contracts and every build checks the current review — Outcome

## Delivered

### The decision checkpoint inside refine
When decision review is owed, refine stops after Decide, or before formulation for a story with no separate Decide stage. This holds for interactive, `--all`, autonomous and loop refines. No contract writer starts until the owner's current decision revision is covered, retained or skipped, and a cleared checkpoint resumes the remaining scope once without replaying Decide.

### The build gate on the current review
Every build route refuses `decision-review-missing` while the owner's current decisions are unreviewed. That covers direct drives, resumed lanes and wave dispatch, and the check runs again in the checkout the build uses. The refusal names the owning item and the `aof work drive decision-review <owner>` remedy, or shows the parked question and its answer command.

### Installed decision-review assets on both prompt versions
`aof work init` and `aof work update` install the Claude and Codex decision-review workflows as managed files on prompt versions 1 and 2. The golden init, update and project-init trees hold them.

## Assumptions

- **An installed decision-review workflow** — the checkpoint's review launches only after `aof work init` or `aof work update` has installed the current workflow.

## Gaps

### Carrying a kept answer across a re-review
- **Status:** discharged
- **Discharge condition:** the operator decides m230/F-22, and the answer either follows the unchanged decision or the SPEC's operator check is revised.
ADR-010 carries a kept answer to a re-review for one unambiguous match on decision content, citation, affected party and consequence, whatever the question's wording (230/05 task 05). The earlier one-turn input bound (m230/F-20) and the Claude trust screen (m230/F-19) no longer limit the live flow.
