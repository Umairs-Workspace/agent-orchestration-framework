# 229/04 · aof work start runs a plan, across items as well — example map

## R1 · `aof work start` assesses an item only when it has no plan, runs the plan, and a dry run never calls a model
- E1 · `aof work start <chore> --dry-run` on a chore with no plan: prints "the default plan: build, verify", calls no model and writes nothing [proposed]
- E2 · A milestone with no plan: start writes the mechanical plan, runs an assess session for the judgement, then runs the loop on the plan [proposed]
- E3 · A milestone that already holds `plan.json`: start runs it, and runs no assessment [proposed]
- E4 · `aof work start <milestone> --dry-run` with no plan: prints the mechanical plan and "judgement pending: /aof:assess would run", and starts no session [proposed]
- E5 · `aof work start 229 --hand-off`: writes a start request for the supervisor, and starts nothing here [proposed]

## R2 · A range's edges come from `depends` and graph impact, and unknown coupling is sequential
- E6 · Range 228-230, where 230 depends on 229 and 229 on 228: the plan is a chain, 228 then 229 then 230 [proposed]
- E7 · Two milestones that `depends` leaves independent, whose declared `files:` graph impact finds uncoupled: two parallel branches and a join [proposed]
- E8 · The same two, where one's `files:` imports a module the other's `files:` writes: a sequential edge whose reason names both files [proposed]
- E9 · Two independent milestones, one with no stories yet: sequential, with the reason "coupling unknown: <ref> has no declared files" [proposed]
- E10 · One milestone that two others depend on: the shared upstream runs first, then the two run in parallel [proposed]

## R3 · After a spike, a decision settles whether the items that depend on it are built
- E11 · Spike 226 and milestone 227, which depends on it, started as a range: once 226 is done, the operator is asked `Build 227 after spike 226?`, with the spike's Finding and the options Go and No-go. On Go, 227 is built [stated Q1]
- E12 · The same, answered No-go: 227 is left `not-started`, the decision is recorded, and the run reports 227 as not built [stated Q1]
- E14 · The same range started with `--autonomous`: no ask is posted. A fresh session decides from the Finding and records the decision in 227's DECISIONS.md, the item it decides about, and the range follows it [stated Q1]

## R4 · A joint gate is the operator's approval of the whole set, after every member is built and reviewed and before any is accepted
- E13 · Milestones 228 and 229 under a joint gate, both built and reviewed: one ask, `Approve 228 and 229 together?`, is posted, and neither is verified until it is answered [stated Q2]
- E15 · `aof work start 228-229 --joint-gate`: the range plan holds a gate node over 228 and 229, with the reason "requested with --joint-gate" [stated Q2]
- E16 · The joint gate is answered Reject: neither member is accepted, and the range halts as `approval-refused` [stated Q2]
- E17 · `aof work status 229 done` while the range's joint gate is unanswered: refused as `plan-step-missing`, naming the joint gate and the range [stated Q2]

## Questions
- Q1 · business · answered · After a spike in a started range, who decides whether the items that depend on it are built? Answered: the operator, through the loop's ask, which shows the spike's Finding, with Go or No-go. Under `--autonomous`, a fresh session decides from the Finding and records the decision in DECISIONS.md.
- Q2 · business · answered · What is a joint gate over a range, and when does the plan include one? Answered: the operator's approval of the whole set. After every member is built and reviewed, and before any member is accepted, one ask covers them all. The plan includes it when the assessing model judges that the members must ship together, or when the operator passes `--joint-gate`.
- Q3 · technical · defaulted ADR-005 · Where does a parallel item run? In its own worktree lane from the existing dispatch, never more at once than `aof work dispatch --list` reports as the bound.
- Q4 · technical · defaulted ADR-005 · Which files does graph impact read for an item? Its stories' declared `files:`. A milestone with no stories has no declared files, so its coupling is unknown and its edge is sequential.
- Q5 · technical · defaulted ADR-005 · Does `aof work start` take `--autonomous` by default? No. It takes the loop's run flags with their defaults unchanged. `aof:autonomous` is deleted, not migrated (STATE, 2026-12-08).
- Q6 · technical · defaulted ADR-005 · What does start do when a range plan already exists and the range's members changed since? It re-assesses the range, adding only, as refine's re-assessment does (ADR-002 §6).
