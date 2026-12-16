# When evidence challenges an ADR

Any role can raise a conflict during refine, build, review or verify, even after a clean
review and without a matching guardrail. Read-only reviewers and helpers pass the evidence
to the owning session to submit. Leave delivered records intact.

## Decide what to report

Record a consequential choice when you make it or first rely on it. Cite one unique clause
from the current ADR body exactly. No inventory of old decisions is required.

| `kind` | When to use it | Fields beyond the common ones |
| --- | --- | --- |
| `reliance` | The evidence supports the assumption | `assumption`, `evidence`, `overturn` (what would disprove it) |
| `request` | You need evidence to judge the choice | `question` only |
| `contradiction` | A concrete example conflicts with the objective, an approved principle or observed behaviour | All reliance fields plus `basis` (`objective`, `principle` or `behaviour`), `counterexample`, `consequence` |

Only a contradiction pauses the affected work and its owner's acceptance. Unrelated stories
can continue. Use project-relative paths for the JSON inputs and evidence files.

## Example — a peer rejects the manifest name

Suppose `06/ADR-001` passed review with two clauses.

> Call the tool by its manifest name. Keep the connector client-neutral.

Story `08/01` relies on the first clause. If the peer lists `search` and a call succeeds,
there is no conflict. If you lack the listing, ask for it. Here the listing and failed call
contradict the assumption. Report this **before proposing any change to the peer**.

Save the following as `challenge.json`. The executing owner is `08`. The decision comes
from `06`. List each affected live story under the executing owner, or the owner itself
if the entire item depends on the clause.

```json
{
  "kind": "contradiction",
  "decision": "06/ADR-001",
  "clause": "Call the tool by its manifest name.",
  "affected": ["08/01"],
  "phase": "build",
  "role": "developer",
  "assumption": "The peer exposes the manifest name unchanged.",
  "evidence": "The connector fixture lists search and accepts a call to search.",
  "overturn": "A supported peer advertises another name and rejects search.",
  "basis": "behaviour",
  "counterexample": "The peer lists only docs_search. Calling search returns unknown tool.",
  "consequence": "08/01 cannot search documents on that peer."
}
```

```sh
aof work drive decision-review 08 --challenge challenge.json
aof work drive decision-review 08 --challenges
aof work drive decision-review 08
aof work questions
```

Keep the challenge ID for reconciliation. The independent review informs the operator.
Even a clean opinion leaves the question open. Only the operator can answer using the
current question token. For this example the operator requests a successor.

```sh
aof work answer 08 '<token> return'
```

If new evidence supports keeping the clause, the alternative is
`aof work answer 08 '<token> keep <reason> | <evidence>'`. Neither answer alone releases work.

## Reconcile before resuming

For every affected ref, reconcile the current contract and check against the decision,
run the check and record the observed result. Substitute the challenge ID and real project
paths in `reconcile.json`. Include `successor` only for a return.

```json
{
  "id": "<challenge ID>",
  "work": [{
    "ref": "08/01",
    "contract": "wiki/work/08_milestone_connector/stories/01_story_search/tasks/00_search.feature",
    "check": "test/connector/search.test.mjs",
    "result": "Search succeeded with docs_search on the peer and search on the fixture."
  }],
  "successor": {
    "replacement": "Bind each tool at server level to the name advertised by that server.",
    "reason": "Peers can expose the same operation under different names.",
    "assumption": "Each supported server advertises a callable binding.",
    "evidence": "The peer accepted docs_search and the fixture accepted search.",
    "overturn": "A supported server rejects its own advertised binding."
  }
}
```

The operator publishes the reconciliation and checks for outstanding disputes.

```sh
aof work drive decision-review 08 --reconcile reconcile.json
aof work drive decision-review 08 --challenges
```

After clearance, resume the affected phase with a fresh brief. For this return, the brief
and recall should show server-level binding and the unchanged client-neutrality requirement.
The original ADR remains available as history.
