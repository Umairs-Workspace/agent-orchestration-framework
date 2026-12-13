# 229/05 · One way to stop and one way to resume — example map

## R1 · `aof work stop` drains first, and cancels on a second request
- E1 · A start running on 229: `aof work stop 229` asks it to drain. The session in flight finishes, and the start then halts as stopped [proposed]
- E2 · A second `aof work stop 229` before the drain completes cancels the session in flight [proposed]
- E3 · With no ref and two starts running on this node, 228 and 229: refused as `stop-ambiguous`, naming both [proposed]
- E4 · Nothing running on this node: `aof work stop` answers "nothing to stop" and exits 0 [proposed]

## R2 · `aof work resume` picks up whatever was started, a range or an item
- E5 · A halted start over 228-230 whose 228 is done: `aof work resume 228-230` resumes the range, and 228 is not run again [proposed]
- E6 · A stopped start on 229/03: `aof work resume 229/03` clears the stop and resumes its loop [proposed]
- E7 · `aof work resume 229 --reclaim`, after its loop process died: every run it left running on this node is settled at once [proposed]
- E8 · `aof work resume 229 --hand-off` on a halted supervised start: writes a resume request for the supervisor, and starts nothing here [proposed]
- E9 · With no ref and exactly one resumable start: it resumes that one. With two, it is refused as `resume-ambiguous`, naming both [proposed]

## R3 · `aof work loop` keeps only what runs one item
- E10 · `aof work loop 229 --resume` is refused with the CLI's unknown-flag answer, as are `--stop`, `--reclaim`, `--hand-off` and `--hand-off-start` [proposed]
- E11 · The supervisor relaunching a halted supervised start runs `aof work resume <scope>` [proposed]

## R4 · `aof work run-retry` is the one command that re-creates a run lineage
- E12 · `aof work run-retry` with no ref lists every retryable failed run and whether it is ready, as `aof work resume` did [proposed]
- E13 · `aof work run-retry 19`, where 19's last run failed: a new run is minted in 19's lineage, as `aof work resume 19` did [proposed]
- E14 · `aof work questions` and the build prompt's re-entry step name `aof work run-retry <ref>` to re-enter a failed run [proposed]

## Questions
- Q1 · technical · defaulted ADR-006 · Where do `--force` and `--max-attempts` go? They stay on `run-retry`, which already takes both. `aof work resume` takes `--reclaim` and `--hand-off` only.
- Q2 · technical · defaulted ADR-006 · What does `aof work resume` do on a start that is still running? It refuses as `resume-running`, as `aof work loop --resume` refuses a live loop today.
- Q3 · technical · defaulted ADR-006 · Does `aof work stop` with nothing running fail? No. It answers "nothing to stop" and exits 0. Stopping nothing is not an error.
- Q4 · technical · defaulted ADR-006 · What does the old `aof work resume <ref>`, meaning "re-create the run lineage", answer now? It has the new meaning, resuming the start on `<ref>`, with no alias (STATE, 2026-12-08). When `<ref>` has no start and does have a retryable failed run, the refusal names `aof work run-retry <ref>`.
