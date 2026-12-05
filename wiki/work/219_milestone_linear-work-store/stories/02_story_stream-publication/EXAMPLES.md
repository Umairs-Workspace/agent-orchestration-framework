# 219/02 · Stream publication — example map

## R1 · The dry run lists every create, link and verify in publication order, and writes nothing
- E1 · The stream holds milestone 16, milestone 17 with stories 17/00 and 17/01 (17/01 depends on 17/00), chore 18 depending on 17, and backlog item dark-mode. The dry run lists 16, 17, 17/00, 17/01, 18 and dark-mode, each as a create, with 17/01's parent 17 and dependency 17/00. The board receives reads only [proposed]
- E2 · Milestone 17 was already published when its refinement completed. The dry run lists 17 as a verify of its board ID and 17/00 as a create [proposed]
- E3 · Milestone 16 depends on milestone 19. The dry run lists 19 before 16, and every other item in stream order [proposed]

## R2 · What the board cannot represent is reported before anything is written
- E4 · Item 18 is a spike and the definition maps no spike type. The dry run reports 18 as an unmapped type, and the real run is refused before any write, naming 18 [proposed]
- E5 · Milestone 17 depends on milestone 12, which is archived and outside the published set. The dry run reports the dependency, and the real run publishes 17 without it and lists it as left off [stated Q1]
- E6 · On the Linear board, story 17/01 depends on milestone 16, an issue on a project. The definition's dryRun reports the relation as not representable, and the real run publishes 17/01 without it and lists it as left off [stated Q1]

## R3 · An interrupted or repeated run publishes each item exactly once
- E7 · A run stops after 17/00's create was sent and before its reply was saved. The rerun finds 17/00 by its correlation key, links it, goes on with 17/01, and the board holds one item for each ref [proposed]
- E8 · A second complete run verifies every item and creates none [proposed]
- E9 · Between runs a teammate retitles 17 on the board and the stop is recorded. The rerun stops at 17 with work-board-conflict and publishes none of the items after it [proposed]

## R4 · Backlog items publish without a rank, and promoting one updates its board item
- E10 · Backlog item dark-mode publishes with backlog membership and no rank. "aof work promote dark-mode" makes it 20, and its board item, still the same ID, is verified with ref 20, active membership and rank 20 [proposed]
- E11 · "aof work promote dark-mode --at 17" makes it 17 and shifts 17, 17/00, 17/01 and 18 up by one. Every linked item's ref and rank is updated and verified on the board [proposed]

## Questions
- Q1 · business · answered · When an item depends on something the board cannot carry (an archived item outside the published set, or on Linear a story that depends on a milestone), should the run publish the item without that dependency and list it as left off, or refuse that item, and every item after it, until the operator drops the dependency? Answer: publish the item without that dependency and list it as left off. The local documents keep it.
- Q2 · technical · defaulted ADR-005 · What does an unmapped type or status do to the run? The real run checks everything first and is refused before any write. The fix is the definition's mapping, so nothing is half published.
- Q3 · technical · defaulted ADR-005 · What does an item the run cannot verify do? The run stops there, as publication at the refinement close does. A rerun resumes from the journal.
- Q4 · technical · defaulted ADR-005 · Does the real run ask for confirmation? No. The dry run is the preview, and the verb is run deliberately.
- Q5 · technical · defaulted ADR-005 · What does the verb do in local file mode? It answers a skip and writes nothing, as publish-board does.
