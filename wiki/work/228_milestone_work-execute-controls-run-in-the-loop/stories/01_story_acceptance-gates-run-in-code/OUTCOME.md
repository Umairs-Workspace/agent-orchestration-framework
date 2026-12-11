# 228/01 · Acceptance refuses unsigned @uat work and a red milestone audit — Outcome

## Delivered

### The @uat sign-off door
A story's move to `done` is refused `uat-unsigned`, naming each task, until every task holding a `@uat` scenario has a `- **<ref> task <NN> — <title>: PASS** (<who>, <date>)` bullet under `## User sign-off`. The latest bullet for a task, in document order across every sign-off block, wins.

### The milestone's scoped audit at the accept door
A milestone's move to `done` runs `aof work audit` scoped to the milestone, in process, and is refused `audit-red` on any error-severity finding. Warnings are printed with the acceptance, and a milestone with no fitness register is reported as declaring none.

### Verify and the template name the gates
The verify prompt (v1, v2 and the Codex variant) and the VERIFICATION template name both refusals and the sign-off bullet form, which `uat-signoff.mjs` exports as `SIGN_OFF_FORM`.

## Assumptions

- **An auditor record is installed** — a project with no `kind: auditor` control record raises `audit-escalation-undeclared`, which refuses every milestone acceptance; `aof work init` installs one.
