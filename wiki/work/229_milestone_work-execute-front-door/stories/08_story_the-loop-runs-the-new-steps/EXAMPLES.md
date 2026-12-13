# 229/08 · The loop runs a security review, a benchmark and an approval — example map

## R1 · A security review runs cold, with the security lens only, and its Blocker goes back to build
- E1 · A story whose plan holds `security-review`, with a clean verdict: the verdict is recorded with `lens: security` for the story's current change, and the story goes on toward `verify` [proposed]
- E2 · The security review returns one reproduced Blocker: the story goes back to build with that finding, and the fix is security-reviewed again in a fresh session [proposed]
- E3 · Security-review Blockers that do not shrink across the shared review bound: the story halts as a code-review halt does today [proposed]

## R2 · A benchmark runs the project's configured benchmark command after every story is reviewed, and exit 0 passes
- E4 · A milestone whose plan holds `benchmark`, every story reviewed, and `work.benchmark` set to `node scripts/bench.mjs`, which exits 0: the pass is recorded on the benchmark run, and the milestone goes on to verify [stated Q1]
- E5 · The same command exits 3: the loop halts as `benchmark-failed`, naming the command and exit code 3 [stated Q1]
- E10 · The same command still running at its configured time limit of 600 s: it is stopped, and the loop halts as `benchmark-failed`, naming the time limit [stated Q1]
- E11 · A plan holding `benchmark` in a project with no `work.benchmark`: the loop refuses before any session starts, as `benchmark-unconfigured`, naming the key [stated Q1]

## R3 · An approval is a human gate that parks the run until a person answers
- E6 · A milestone whose plan holds `approve` before `verify`, with the reason "the migration drops a table": the loop asks `Approve verify for 229?` with that reason, and parks [proposed]
- E7 · The operator answers Approve: the run resumes, the approval is recorded, and verify runs [proposed]
- E8 · The operator answers Reject: the loop halts as `approval-refused`, and verify does not run [proposed]
- E9 · The same loop run with `--autonomous`: the approval is still put to the operator [proposed]

## Questions
- Q1 · business · answered · What does a benchmark step run, and what makes it pass? Answered: a configured benchmark command, `work.benchmark` (command, args and a time limit), configured as `work.rubric` is. Exit 0 passes, and a project without the key cannot run the step.
- Q2 · technical · defaulted ADR-003 · Does a failing benchmark go back to build or halt? It halts as `benchmark-failed`. Benchmark runs at item level after every story is reviewed, so no single story owns the fix, and a halt hands it to repair as any other halt does.
- Q3 · technical · defaulted ADR-003 · What does the approval ask offer? Approve or Reject, through the existing ask (`ask.mjs`).
- Q4 · technical · defaulted ADR-003 · Is a security review owed again after a fix that the code review prompted? Yes. A security review's verdict is bound to the story's current change, as a code review's is (222/ADR-003).
- Q5 · technical · defaulted ADR-003 · In what order do code review and security review run when a plan holds both? Code review first, then security review, in the vocabulary's order. A fix from either is re-reviewed by both.
