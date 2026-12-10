# 228/01 · Acceptance refuses unsigned @uat work and a red milestone audit — example map

## R1 · A story with @uat work is accepted only when each @uat task carries a PASS sign-off
- E1 · Story 228/01's task 02 holds one `@uat` scenario, and 228's VERIFICATION.md has `- **228/01 task 02 — the operator accepts the gate: PASS** (operator, 2026-12-14)`: `aof work status 228/01 done` accepts it [proposed]
- E2 · The same story with no bullet for task 02: the move is refused with `uat-unsigned`, naming `228/01 task 02`, and the story stays `in-review` [proposed]
- E3 · The bullet for task 02 ends `: FAIL`: refused with `uat-unsigned`, naming task 02 [proposed]
- E4 · The bullet for task 02 ends `: APPROVED`, the older wording 172 used: refused, because only `PASS` is a sign-off [proposed]
- E14 · The block holds a PASS bullet for 228/01 task 02 and, below it, a FAIL bullet for the same task: refused, because the later entry withdraws the earlier one [stated Q2]

## R2 · The sign-off is read from the record the story belongs to
- E5 · Standalone story 230 signs its task 01 in its own VERIFICATION.md with `- **230 task 01 — …: PASS**`: accepted [proposed]
- E6 · 228's VERIFICATION.md signs `228/02 task 02: PASS` while 228/01's task 02 is unsigned: accepting 228/01 is refused, naming `228/01 task 02` [proposed]
- E7 · A story whose tasks hold only `@executable` and `@manual` scenarios is accepted exactly as before, with no sign-off read [proposed]

## R3 · A milestone's move to done runs its own scoped audit: an error refuses, a warning is reported
- E8 · Milestone 227, whose scoped audit finds one warning (`evidence-registration-unchecked`) and no error: accepted, and the output names the warning [proposed]
- E9 · A milestone whose FF row was recorded green and whose control now fails (`evidence-contradicted`, error): refused with `audit-red`, naming the finding, and the milestone stays `in-review` [proposed]
- E10 · A milestone with no fitness register: accepted, with the `evidence-no-register` warning reported [proposed]
- E11 · An unregistered suite elsewhere in the repository (a census finding) does not refuse milestone 228's acceptance, and the move takes seconds, not the unscoped audit's ten minutes [proposed]

## R4 · The verify prompt and the VERIFICATION template describe the gates the move enforces
- E12 · The installed `/aof:verify` says the move to `done` runs the audit and has no step telling the agent to run `aof work audit` by hand [proposed]
- E13 · After `aof work update`, the installed milestone VERIFICATION template has a `## User sign-off` block showing the `<story ref> task <NN> — <title>: PASS` form [proposed]

## Questions
- Q1 · business · answered · May the operator accept a milestone over a red scoped audit by giving a recorded reason, as `--gate-override` allows for the regression gate? Answer: no override; the milestone stays unaccepted until its control or register is fixed.
- Q2 · business · answered · A task has a PASS bullet and a later FAIL bullet in the same block. Is it signed? (settles E14) Answer: the latest entry in document order wins.
- Q3 · technical · defaulted ADR-002 · Is the sign-off for a milestone-bound story read from the story's folder or the milestone's VERIFICATION.md?
- Q4 · technical · defaulted ADR-002 · Does the move run the audit through the CLI with `--strict`, or in process and read the severities?
