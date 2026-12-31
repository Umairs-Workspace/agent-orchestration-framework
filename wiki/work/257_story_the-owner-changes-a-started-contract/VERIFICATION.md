# 257 · The owner can change what a started story is measured against, and an agent cannot — Verification

## Verification evidence

Run on 31 December 2026, on the final code.

| Checked | Result | verifies → |
| --- | --- | --- |
| `test/work/gate/work-rescope.test.mjs` | 12 of 12 | task 00, E1 to E12 |
| `test/work/work-item-status-lifecycle.test.mjs` | 75 of 75 | task 01, E1 to E8 |
| `test/work/gate/work-ratchet.test.mjs` | 22 of 22 | the ratchet's own base and readers |
| `test/arch/work/acd-in-review-runs-the-ratchet.test.mjs` | 3 of 3 | FF-22801 |
| The real commands at a pseudo-terminal, in a throwaway repository, before the review's fixes | "yes" cancelled and wrote nothing; the ref approved | task 00 E9, task 01 E3 and E4 |
| The real `--base` move from an agent's session, and both commands from a shell with no terminal | refused, exit 1, nothing written | task 00 E8, task 01 E1 |
| The key suites on a copy of this change alone, without the other uncommitted work in the tree | same results as in the full tree | the commit stands by itself |

An architecture sweep of 98 suites that name the changed files left eight red: FF-6306, FF-6602, FF-16004, FF-22906,
FF-5301, FF-12706, FF-20801 and FF-12701. Each fails the same way on a clean copy of `f634b9b0`. FF-16004 counts
modules, and this story adds two (738 to 740, over a ceiling of 727). Other suites outside the sweep were already red
on that commit: the directory budget (FF-11904), the package import list (it stops at `work-loop`), the command
inventory and the CLI bijection (both stop at `work approve`). Each was taken past the point where it stops, in a
scratch copy, and nothing of this story is behind it.

Not run: the full regression gate, which belongs to a milestone. Not checked: the story in the other project where
this was first seen, which is not on this machine.

## Findings

| ID | Observed | Type | Severity | Triage | Routed to | Status |
| --- | --- | --- | --- | --- | --- | --- |
| F-1 | After `aof work renumber`, a story's pinned contract read as empty, so a build cut from three scenarios to one was admitted. The same reader failed for a project in a folder inside its repository | defect, there before | blocker | fixed | task 00 E12 | closed |
| F-2 | A task the build deleted was approved with the ones that moved, and recorded as having gone there | defect | should-fix | fixed | task 00 E10 | closed |
| F-3 | A change made while the owner was reading was approved unseen, and one approval could overwrite another | defect | should-fix | fixed | task 00 E11, task 01 E8 | closed |
| F-4 | The owner was asked before checks that refuse the move anyway | defect | nit | fixed | task 01 E7 | closed |
| F-5 | Any git failure while reading a pin was taken as "nothing pinned" | defect, there before | nit | fixed | `work-ratchet.test.mjs` | closed |
| F-6 | A second approval's record line could land under another heading | defect | nit | fixed | `appendRecordLine` | closed |

F-1 to F-6 came from an independent read-only review of the change. F-1 was reproduced before it was fixed.

## Accept decision

Accepted on 31 December 2026. The operator asked for the story to be verified. No finding is open.
