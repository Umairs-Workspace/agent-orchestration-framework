# 237 · An autonomous run revises challenged decisions itself, and every halt names a command that works — example map

## R1 · An autonomous loop returns each decision finding to refine and re-reviews within its attempts
- E1 · `aof work start 406 --autonomous` with 3 attempts: review r1 reports F1 on D3 and F2 on ADR-002; both are recorded as the run's `return`, no question is parked, refine revises ADR-002 and D3 with both findings in its brief, r2 is clean, and the loop reaches build with no operator input [decided D1]
- E2 · With 3 attempts, r1 on revision A and r2 on revision B both report findings and r3 on revision C is clean: build starts, and no fourth review is launched [decided D2]
- E3 · With 2 attempts, r1 on revision A reports F1 and r2 on revision B reports F4 on D4: F4 is parked for the operator, nothing is returned, and the halt says 2 of 2 attempts are spent [decided D3]
- E4 · A loop session carrying `AOF_LOOP_RUN_ID` answers `keep` or runs `--skip-decision-review "agreed"`: it is refused, and nothing is recorded as kept or skipped [decided D1]
- E5 · An autonomous loop resumes with F4 still parked: F4 stays the operator's, and the loop halts on it again [decided D1]
- E6 · After E3 the operator answers `return` on F4: revision C gets a review counted 1 of 2, because a revision an operator's answer produced starts its own count [decided D2]

## R2 · Without `--autonomous` the operator still disposes of every finding
- E7 · `aof work start 406`, without the flag: r1 reports F1, F1 is parked, the loop halts, and nothing is returned [decided D1]
- E8 · An interactive `aof:refine 406 --autonomous` meets an outstanding review at its checkpoint: it stops before authoring tasks, as today [decided D1]

## R3 · Any halt can be resumed with the start's own flags
- E9 · `aof work start 406 --autonomous --level L2` halts at the decision gate before refine has a run: `aof work resume 406` continues the same loop run id, still autonomous, at L2 [decided D4]
- E10 · The operator answers a parked finding on 406, and the answer prints `aof work resume 406`: running that line continues the loop [decided D4]
- E11 · `aof work start 406`, without the flag, halts on a parked plan approval before its first phase run: `aof work resume 406` continues it [decided D4]
- E12 · A halt recorded before this change left 406 with no declaration: `aof work resume 406` still refuses `resume-not-started` and names `aof work start 406` [decided D4]

## R4 · A parked finding is shown once, with its answer commands
- E13 · A halt on F1 prints the finding, decision, citation, affected party, consequence and question once, each on a labelled line, followed by both answer commands and `aof work questions`; the halt line does not repeat the question [decided D5]

## Questions
- Q1 · business · decided D1 · Who may dispose of a decision finding when the loop runs with `--autonomous`?
- Q2 · business · decided D2 · How does an autonomous run count its review attempts once refine has revised the decisions?
- Q3 · business · decided D3 · What happens when the attempts are spent and findings remain?
- Q4 · technical · decided D4 · Where does the loop record its declaration so that any halt can be resumed?
- Q5 · business · decided D5 · How does a halt show a parked decision finding?
