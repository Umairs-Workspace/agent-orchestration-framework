# 01 · /aof:assess adds the steps that need judgement and draws the plan — build plan

## Mechanism

There are two seams, and both follow existing shapes.

`--add` extends `work:assess` (00). It reads the additions file, merges it into the current plan
and runs `validatePlan`. It also applies one extra rule that `validatePlan` cannot know: the merged
plan must contain the old plan, step for step, with every `required`, `source` and `reason`
unchanged (`plan-weakened`). Only then is the plan written. Re-assessment is the same merge, run
with the signal table instead of a model's file. `assessed` gains the ADR ids and the presence of
`SECURITY.md`, so the next run can tell "new decisions" from "same decisions".

The diagram follows `aof:loop-diagram` exactly. `aof diagram plan <ref> loop` becomes
`aof diagram plan <ref|range> plan`:
- the plan's brief is built from `plan.json` (and, for a milestone, from `planLoopWaves` for the
  build step);
- the generator's instructions name `execution/plan.html`;
- export writes `plan.png`.

The `loop` subject and its paths in `layout.mjs` go. A range resolves its folder under
`work.dir/execution/<first>-<last>/`.

The command asset is `add-diagram.md`'s shape: plan, stop on a stop, draw, export, report. It runs
the mechanical half first, so a session never re-derives a signal.

## Verification step

With a fixture generator, run `/aof:assess` on a scratch story whose milestone has an ADR that
changes authentication. The plan must gain `security-review` with `source: model` and a reason
that cites the ADR, and `execution/plan.png` must exist. Then run `aof work assess` on it again. It
must answer `judgement: not-needed` and change nothing. If it answers `needed`, `assessed` is not
recording the ADR ids.

## Out of scope

- `aof work start` driving `/aof:assess` as a session: 04.
- Writing a range plan: 04. This story only draws one.
- Renaming `continue` in refine's text: 06.

## Known traps

- The autonomous shell-out prompt suite and the memory learning-edge arch test both name
  `loop-diagram`. Retarget them, and do not delete them.
- `acd-diagram-generator-named-once` holds the generator's name to one home. The new subject must
  reach the generator through it.
