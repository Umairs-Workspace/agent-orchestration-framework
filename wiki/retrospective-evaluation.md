# Ask for a second opinion at retrospective time

A passing test answers the question the test asked. A print snapshot can show which
logo appeared. It cannot establish which client owned the job. An independent evaluator
can suggest a better check. The operator decides whether the underlying concern is real.

## Preview the evidence

Skip this step entirely for a human-only retrospective. To inspect what a fresh
session would receive, choose an item such as `01` or a story such as `01/00`.
Include a project-relative Markdown or plain text incident only if needed.

```sh
aof guardrail evaluate 01 --incident receipt.md --json
```

Preview returns `disabled` without calling a model. Read the packet, including the
operator's exact wording, source paths, earlier lessons and gaps. Interpretations are
separate from observations. Declared controls describe intent. Check receipts describe
what actually ran. The packet is limited to 64 KiB, including at most 16 KiB of incident
text. Use a smaller report or a narrower story if it does not fit.

## Request one fresh session

Check whether this material may be shared with the chosen provider. Remove sensitive
material at its source and preview again if necessary. Set `revision` to the preview's
digest. Passing the digest prevents a call if the evidence or criteria have changed.

```sh
aof guardrail evaluate 01 --incident receipt.md --run --runtime codex --revision "$revision" --json
aof guardrail evaluations 01 --json
```

Choose `--runtime claude` for Claude. Use a trusted local installation and review its
managed policies. Each explicit run allows one fresh process in a temporary directory
with a 90-second response limit. AOF restricts provider tools and supplies fixed criteria.
The runtime and its managed configuration remain part of the trust boundary.

| Result | What to do |
| --- | --- |
| `findings` | Check the cited observation, owner, disputed assumption, missed signal, earlier intervention and limits. |
| `no-findings` | Read the reason for leaving the design alone. Keep the original feedback. |
| `missing-evidence` | Supply the missing facts. A missing essential record can stop the call before launch. |
| `incomplete` | The provider failed, timed out or returned an invalid answer. This exits with an error. Decide whether to try again. |

The project retains packets and outcomes under `.aof/work/evaluations/` on this
checkout. Treat them as sensitive. The plural command reads them without a model.
Changes with the same approach, control, scope and change text are grouped after
trimming outer whitespace. Each opinion keeps its own evidence, disagreement, runtime
and call ID. Compare remaining alternatives yourself. A transferable idea stays here
until someone separately considers it for AOF.

## Select one opinion for ordinary review

For scenario work, first record a supported lesson such as `01/R1` in the same
owner's retrospective. Preserve operator feedback even when the evaluator disagrees.
A spec delivery retains its lessons in OUTCOME. Never reopen an accepted receipt to
create a proposal. A finding alone creates no lesson.

Choose an opinion ID from `recommendations[].opinions[].id` and set `opinion` to
that value. Inspect the existing lesson and controls. For a new check or a repair,
copy just `control`, `fitness`, `check`, `registration` and `examples` from the
[check format](guardrails.md) into your edits file. A repair must target the cited
control. Review complete file contents and both the allowed and rejected examples.

```sh
aof guardrail inspect 01/R1 --json
aof guardrail propose 01/R1 --evaluation "$opinion" --input edits.json --json
aof guardrail inspect 01/R1 --json
```

For guidance or a review question use only the [scoped guidance object](guardrails.md#guide-an-archive-contract-decision)
inside a file with one key `guidance`. Specify which phases, decisions and paths it covers,
what a check can establish and what still takes judgement.

```sh
aof guardrail inspect 01/R1 --guidance --json
aof guardrail propose 01/R1 --guidance --evaluation "$opinion" --input guidance-edits.json --json
```

Inspect the exact proposal and its linked opinion. Repeating the same edits with the
same opinion preserves its history. Selecting a different opinion, even for
identical edits, reports a conflict and preserves the original attribution. A selected opinion cannot replace an existing draft or reverse
a decision. Nothing has been installed, approved or run. Follow the [ordinary review
and verification process](guardrails.md#prove-the-approved-revision) using the
proposal revision, which is distinct from the preview digest.
