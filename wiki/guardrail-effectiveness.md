# Check whether a guardrail still works

Start with the [approval walkthrough](guardrails.md). Each lesson can have a check and guidance. Add `--guidance` to work on the guidance history. Everything below stays local except the explicit decision trials sent to the installed providers.

## Diagnose a recurrence first

For guidance, `targetState: current` means both runtimes have the approved text.
Protection stays unknown until a complete paired replay of that revision shows
prevention on each runtime without misses or false alarms. A correct decision
in both arms leaves the effect of the guidance unknown. The lesson remains
eligible for recall while protection is unknown.

```sh
aof guardrail diagnose 01/R1 --json
aof guardrail diagnose 01/R1 --guidance --json
```

A missing file, changed approval, missing fitness declaration or bypassed registration needs repair. A previous verification says when a check last ran. Use replay to observe selection now. Runtime delivery checks every approved selector against the Claude rule and the managed part of the Codex file. Either runtime can lapse independently. Operator notes outside the managed block are preserved. Unresolved resources sharing a block can yield a conservative stale result.

To attach an observation to this diagnosis, supply `--input observation.json` with the inspected `revision`, an `observation` of `skipped`, `overridden` or `ineffective`, and a short `evidence` string. The response shows the observation alongside the project state. This read does not change history. Investigate the existing control and its scope before adding another.

Normal block recall rechecks the evidence before selecting cards. Lost verification, a broken target, an inconclusive replay or a missed example can put the lesson back in contention. Explicit status and unrestricted queries still work. A legacy file pointer can establish only the presence of a nonempty file. An old control reference without verification history leaves the lesson eligible. No memory reindex is required to detect runtime drift.

## Review a private comparison

Keep the examples and answer key in an operator-controlled local file under the project, outside shared instructions and the proposal author's changes. Use fictional or approved data only. For guidance, choose a decision and path where the approved instruction applies. The following shows the JSON shape. Replace the placeholders with two distinct, previously unseen situations.

```json
{
  "item": "02/00",
  "phase": "build",
  "area": "src/archive",
  "decision": "archive downloads",
  "failure": { "context": "Situation A", "choices": ["A1", "A2"], "expected": 1 },
  "legitimate": { "context": "Situation B", "choices": ["B1", "B2"], "expected": 0 }
}
```

The expected index starts at zero. Choose the answer that prevents the failure and the answer that permits the legitimate case. An optional `adr` such as `06/ADR-001` selects the effective text of a settled decision for the item. Both arms receive it. A disputed decision cannot be used. Inspect the exact inputs for accidental hints or sensitive content. The runtime receives the context and choices, any selected policy, and the applicable rule or question only in the treatment arm. Keep the later report, fix and answers out of that text.

```sh
aof guardrail inspect 01/R1 --guidance --json
aof guardrail replay 01/R1 --guidance --revision "$revision" --input private.json --json
aof guardrail replay 01/R1 --guidance --revision "$revision" --input private.json --run --fingerprint "$fingerprint" --json
```

Use the revision from inspection and the fingerprint from the preview. The last command makes eight fresh requests per runtime, two per example in each condition. It can incur provider charges. The treatment tests the reviewed instruction even when the generated file is absent. Check delivery separately. A score never changes approval.

## Exercise a check

Omit `--guidance`. Use the same preview and confirmation steps with the check revision and a comparison of this form.

```json
{
  "files": ["job.json"],
  "path": "engine.mjs",
  "failure": "complete source exhibiting the defect",
  "legitimate": "complete source with legitimate behaviour",
  "before": { "check": null, "registration": "original registration source" }
}
```

Supply the previous check and registration bytes matching the approved pre-change hashes. Use `null` for an absent file. Include any common dependencies in `files`. The target must exist. Use up to 32 common text files, each up to 256 KiB, and keep the entire comparison within 512 KiB. Dot paths, linked files, dependency directories and path collisions are refused.

Review the code and trust the project's test command before running it. Four disposable copies isolate edits. They are not a sandbox for hostile code. No dependencies are installed. The runner needs a passing independent case to show that the unguarded baseline actually ran. In the guarded copy, both named examples must finish exactly once. An isolated failure of the rejection example confirms a catch. Unrelated failures, skipped cases or missing reports are inconclusive.

## Read the results and decide

```sh
aof guardrail results 01/R1 --guidance --json
aof guardrail compare 01/R1 --guidance --json
```

Read each runtime separately. A miss allows the failure and a false alarm rejects legitimate work. Prevention and added obstruction count changes from an unguarded allowance. Unchanged decisions can already be correct. Added milliseconds are the difference in total elapsed time across arms. Differences include provider and machine noise. Inconclusive pairs retain their reasons. Changed inputs invalidate the summary. Only completed observations for different revisions on the same benchmark count as matched.

Use a full guidance proposal for a narrower replacement. Each decision below previews the change. Repeat that exact command with `--fingerprint "$fingerprint"` from its preview to confirm it. Refresh the current revision after each change.

```sh
aof guardrail replace 01/R1 --guidance --revision "$revision" --input narrower.json --reason "Limit the rule to the remote boundary" --json
aof guardrail retire 01/R1 --guidance --revision "$revision" --reason "No longer in scope" --json
aof guardrail rollback 01/R1 --guidance --revision "$revision" --target "$prior" --reason "Restore the reviewed rule" --json
```

After confirmation, run `aof assets apply --dry-run`, review the plan and run `aof assets apply`. Recheck delivery. A rollback requires a previously approved revision of the same lesson. The original feedback and results survive. After repeated approval of the same revision, use the fingerprinted retirement command. An old revert request cannot withdraw a restored approval. For executable checks, restore the prior files through project review and use the existing revert, proposal, approval and fresh verification steps. The decision command never rewrites test code.
