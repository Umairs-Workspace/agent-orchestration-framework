# 02 · The loop runs an item's steps from its plan — build plan

## Mechanism

The seam is one new resolver, `planSteps`, in its own work-loop module. It takes the item's type,
its plan (or none), and the run's flags, and answers the ordered step list with each step's
overrides. `decideLoopPhase` and `settleStoryCycle` consult it at the places they hard-code a
phase today:
- the story branch's "refine if no tasks, else continue";
- the code-review insertion at `cycle.mjs:1478`;
- the `unmapped-item-type` halt for chores and spikes.

The engine stays pure. The shell loads `plan.json` through the binding and hands the resolved list
in, as it hands in `refine` and `codeReview` today.

Code review stops being its own on/off input. The step's presence is the switch, and
`resolveCodeReview`'s settings and flags become the inputs that add or remove the step. The
declaration's `codeReview` key stays, so 222's resume reads every old declaration unchanged.

Per-step overrides travel as phase choices through `resolveExecution` in `runtime-selection.mjs`,
which is the only owner (FF-15402, FF-22201). They are pinned on the declaration's `execution`. A
step's budget is handed to `boundedDrive` as that step's cap.

## Verification step

Before any change, record `aof work loop 228 --dry-run --json` and the probes of two refined
stories. After the change, with no `plan.json` anywhere, the same three probes must be
byte-identical. If they differ, the default plan is not today's sequence.

Then run a scratch chore through the loop with a stand-in runtime. It must drive `build` and then
`verify`. If it halts as `unmapped-item-type`, the chore branch never reached `planSteps`.

## Out of scope

- `security-review`, `benchmark` and `approve`: 08.
- Writing or assessing plans: 00 and 01.
- The lifecycle switches: 05.

## Known traps

- About 30 loop suites pin the declaration's key order (222/D1). Append nothing that a default run
  did not already carry.
- The work-loop package's test directory has a ceiling of 11, and the loop suites' folder is
  crowded. The new suites go in the plan test folder the story declares, with its own index, and the
  budget row gains a `why`.
