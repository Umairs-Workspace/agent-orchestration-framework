# 228/04 · Tune and the acceptor commit a proposal or are removed — example map

## R2 · The verdict is measured on this repository and recorded with its numbers
- E6 · No proposal is commit-eligible, because the reviewRounds proposal names no target value and no step, and no trial unit is declared beside it. The verdict is delete, and the story's VERIFICATION.md records tune's proposal count, each standing obstacle, and the acceptor's eligible count of 0 [proposed]
- E7 · One proposal is admissible, has at least the evidence floor of 2 distinct sources, and carries no permanent obstacle. The verdict is keep [proposed]
- E8 · accepted-items-absent stands on all 420 items tune reads, because none reaches the rounds counter as a done item with an acceptance date. If clearing it takes more than reading each done item's acceptance date, the record counts that against keeping [proposed]

## R3 · On keep, the acceptor commits a proposal and verify reports what tune can commit
- E9 · In a scratch workspace, `aof work acceptor --commit <key>` commits the eligible proposal and writes the knob's new value to that workspace's config [proposed]
- E10 · At a milestone's close, verify reports tune's commit-eligible count, for example "tune: 1 commit-eligible proposal" [proposed]
- E11 · `aof work acceptor` without `--commit` still writes nothing [proposed]

## R4 · On delete, tune and the acceptor are gone
- E12 · `aof work tune` and `aof work acceptor` each get the CLI's ordinary unknown-command answer [proposed]
- E13 · No registry record, bundle prompt or registered suite names work:tune or work:acceptor, and the loop registry still validates clean [proposed]
- E14 · The harness ruling ledger, which a surviving production module imports, keeps working after the acceptor's own modules are deleted [proposed]

## Questions
- Q1 · business · answered · Measured while writing this contract, ADR-005's two pieces of wiring cannot make tune's one knob proposal committable. Should the build still do that wiring and measure before deciding, as the SPEC says, or measure today's tune and apply the verdict directly? Settles whether R1 stays in the contract. Answer: measure today's tune, record the numbers, and apply the verdict; the wiring is not built, so R1 and its examples E1–E5 are dropped.
- Q2 · technical · defaulted ADR-005 · Which modules does the delete remove? Every module, binding, export and suite only tune and the acceptor use. A module that a surviving production module still imports, such as the ruling ledger the harness transitions write, stays.
- Q3 · technical · defaulted ADR-005 · How can one contract carry both outcomes when the build applies one? Each rule's scenarios are judged against the observable command surface (whether work:tune is registered), and the verdict recorded in VERIFICATION.md must agree with that surface.
- Q4 · technical · defaulted ADR-005 · How does verify report tune's commit-eligible count on keep? A verify step runs `aof work tune --json` at a milestone's close and prints the count. No new verb is added.
- Q5 · technical · defaulted ADR-005 · Does the arbiter's parameter-tuning declaration go on delete? No. No registry record cites work:tune or work:acceptor as an endpoint. The declaration is the arbiter's policy and stays, and only its prose about a proposer and acceptor is corrected.
