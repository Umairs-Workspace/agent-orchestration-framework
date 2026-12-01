---
doc: architecture
---
# 213 · Autonomous mode — Architecture

The SPEC asks for one flag, `--autonomous`, on refine, continue, verify and the loop, under which a
session settles every question itself and stops only when it is completely blocked. Underneath that
flag sit five decisions: the name it frees (ADR-001), the record a decision leaves (ADR-002), how
the example map closes a question by such a record (ADR-003), what "completely blocked" means and
how far a block reaches (ADR-004), and how the loop carries the flag to every phase and parks a
`@uat` item instead of halting (ADR-005, ADR-006). ADR-007 is the design-mock question. ADR-008 is
the break-down.

Two questions were the operator's, asked at refine's end review on 2026-11-29 and answered there:
a policy question that nothing bears on blocks its story rather than being decided (213/01 Q1,
ADR-002 §4), and a blocked question in an autonomous loop parks its item rather than waiting in
place (213/06 Q1, ADR-006 §5).

## Memory recall: what was surfaced, and what it changed

Recall `5f0c6a52-3d1e-4b8e-9a51-2c7f0e9b4d13` (architect, "autonomous mode decides instead of
asking, records decision with evidence", area architecture) returned five records and no near-miss:

- **143/ADR-002**, "A whole-item refine is one refine drive carrying --autonomous". **Honoured,
  and renamed.** That cascade is what ADR-001 renames to `all`; its one-drive shape is unchanged.
- **20/ADR-008**, "This milestone adds NO new stop conditions — it conforms to the existing
  aof:autonomous stops (@uat, blocker, unsafe ambiguity)". **Honoured.** ADR-004's "completely
  blocked" is that same set, written down once; ADR-006 adds no member to `LOOP_STOPS`.
- **198/ADR-002**, "The session that runs refine publishes the mocks; the designer's tools do not
  change". **Honoured** by ADR-007: the autonomous approval is taken in the session that drew.
- **126/02 R2**, "Supplying a default is what turns a reader of a config key into a second home
  for it". **Honoured.** The loop's flag has one home, its declaration (ADR-005 §2), and no reader
  supplies its own default for it.
- 07/ADR-002 (the conformance review is INCONCLUSIVE without a baseline) bears on ADR-007 only as
  the reason "Later" keeps the binding checklist as the baseline. **Honoured.**

The PO recall on the milestone's title (`a7d3e1f0-6b2c-4c8e-8f15-0e9d2b6c7a41`) returned one
record that is a near-miss for this milestone in all but its label:

- **143/01 R1**, "the retry of a whole-item refine lost --autonomous". **Honoured.** A flag that
  rides only the first drive is lost on the retry, the answer re-drive and the `--resume`
  re-entry. ADR-005 §2 puts the autonomous choice on the declaration and composes every drive from
  it, and FF-21304 holds that.
- 209/05 R4, "The live run waited a whole verify pass for an approval nobody had asked for", bears
  on ADR-004 §3: verify under `--autonomous` names the one `@uat` stop at its end rather than
  waiting part-way. **Honoured.**
- 209 R2, 155's two capability records: not relevant to these decisions.

## Measured facts this document reasons from

Read at refine, 2026-11-29, on `e782b5e9`:

- The internal `autonomous` meaning "refine the whole item" lives at
  `packages/work-loop/src/cycle.mjs:543,577,597,620,645,1343`,
  `packages/work-loop/src/commands/drive.mjs:100,273-276,474-476`,
  `packages/work-loop/src/child-drive.mjs:154,192`, `packages/work-loop/src/engine.mjs:1353-1355`
  and `packages/work-loop/src/commands/loop.mjs:1993,2011,2032`. Two bundle slots share the name:
  `autonomous.milestone` and `output.autonomous` (`packages/acd/assets/commands/refine.md:297,369`,
  the Codex `workflow.md:4051,4123`, and `packages/specification-by-example/assets/bundle.json`).
  A render strips every slot marker: neither golden `refine.md` holds one.
- The worker system prompt is one constant, `WORKER_SESSION_INSTRUCTION`
  (`packages/execution/src/session-driver.mjs:199`), appended at the one attended launch
  (`:790`). Its `NEEDS_INPUT_INSTRUCTION` asks the session to stop "on a genuine judgment call".
- A resume already inherits one choice exactly the way this milestone needs: the loop's `refine`
  mode (`packages/work-loop/src/commands/loop.mjs:554,574,588`, `resolveLoopResume` at
  `packages/work-loop/src/engine.mjs:1858`): explicit wins, absent inherits the declaration.
- A `uat-gate` is decided in three places: `engine.mjs:1345` (a `uat` item), `engine.mjs:1407`
  and `cycle.mjs:1303` (a story with `@uat` tasks after verify). Every one ends the loop at
  `loop.mjs:1739`. The walk already keeps a memory of refs it will not re-offer, `setAside`
  (`loop.mjs:629-646`, `wave.mjs:523,837`), and ends through `decideReadySetExhausted` when
  nothing is left (`loop.mjs:1719-1730`).
- `map.mjs` imports nothing, and that is a delivered criterion (134/02 task 00,
  `packages/specification-by-example/test/example-map-parse.suite.mjs:402`). Core must not import
  the practice's package except through the practices registry (192/02 FF-13501).
- `mocks import --approval` takes free text and stores it verbatim in the import's README
  (`packages/design-system/src/commands.mjs:436-459`).
- The codebase graph (`aof graph build .`, built 2026-11-29T16:11:00Z, egress none, 23,279 nodes)
  puts the example-map modules and the loop modules in disjoint clusters: `map.mjs` has four
  dependents, all inside its package; `drive.mjs`, `child-drive.mjs`, `cycle.mjs`, `loop.mjs`,
  `wave.mjs` and `session-driver.mjs` each have exactly one `src` dependent, a core binding.

## ADR-001 — The whole-item cascade is called `all`, everywhere

### Context

Chore 200 renamed the operator's flag `--autonomous` to `--all` and left the internal name. This
milestone gives `autonomous` a second meaning, and two meanings in one option bag is a defect
waiting to be written.

### Decision

1. Every internal binding, key and parameter that means "refine the whole item" is renamed `all`:
   `drivePhase({ all })`, `drivePhaseInChild({ all })`, `spawnLaneDrive({ all })`,
   `ctx.loopDrive.all`, the engine's act key `{ all: true }`, and the locals in `drive.mjs`,
   `cycle.mjs` and `loop.mjs`. `isWholeItemCascade` keeps its name.
2. The two bundle slots are renamed `all.milestone` and `output.all`, in the command asset, the
   Codex variant, and every fragment and manifest entry that targets them.
3. Nothing an operator sees changes: the `--all` flag, every rendered command, every golden baseline
   and every report line are byte-identical. The `work.autonomous.*` keys, the
   `loop:autonomous-cascade` id and the mesh phase `autonomous` keep their names (SPEC).
4. The rename lands before any other story writes these files, so no story ever carries both
   meanings.

### Consequences

A record that persisted the old act key would read differently; none does: the declaration
persists `refine: "whole-item"`, never the act (`loop.mjs:765`).

**This ADR supersedes the internal names in a delivered contract.** 143/01 task 01
(`the-break-down-drive-carries-autonomous.feature`) names the act key `autonomous: true` and the
lend `ctx.loopDrive.autonomous`; chore 200 already superseded the same feature's flag spelling
(`--autonomous` → `--all`) and kept those internals. From 213/00 they read `all: true` and
`ctx.loopDrive.all`. The delivered `.feature` is not edited; the suites that carry its scenarios
(`test/loop/work-loop-phase-map.test.mjs`, `test/loop/drive-command-phase-drivers.test.mjs`,
`test/loop/loop-command-refusals.test.mjs`) assert the new names and cite this ADR.

## ADR-002 — A decision taken for the operator is a record, with its evidence

### Context

Today a `policy` question is never defaulted. Autonomous mode must settle it anyway, and the SPEC
asks that each such decision be "written down beside the question it settles, with the evidence it
rests on", so the operator can audit it. Decisions also arise with no example map at all: a
design-mock approval, a continue judgement call, a verify triage.

### Decision

1. **One register per item: `DECISIONS.md`.** It lives where `RESEARCH.md` lives: the milestone's
   folder, or a standalone story's own. It is a milestone artifact in
   `packages/work/src/artifacts.mjs`, and a template ships at
   `packages/acd/assets/templates/milestone/DECISIONS.md`.
2. **An entry is a `## D<n> · <question>` heading** with five bullet fields:
   - `- **Settles:**` the question's token (`213/03 Q2`, `213/03 E4`) or, with no map, the named
     question (`refine 213 mock approval, page m213`);
   - `- **Decision:**` the option taken;
   - `- **Evidence:**` one or more pointers, separated by `;`: a record path with its anchor
     (`SPEC.md#scope`, `ARCHITECTURE.md#ADR-002`), a finding (`RESEARCH.md F3`), the operator
     profile (`operator profile: <domain> <level>`), or the chat (`session <sessionId> <instant>`);
   - `- **Why:**` a sentence or two;
   - `- **Taken:**` `run <runId>` in a driven session, or `session <sessionId> <instant>`.
3. **The reader is pure and lives in contracts**: `packages/contracts/src/decision-record.mjs`
   exports the `D<n>` id pattern and `readDecisions(text)`, which answers each entry with its
   fields and whether it is complete. Two headings with one id resolve to neither, exactly as two
   findings with one id do. Both consumers import it: core's doctor and the practice's map lane.
4. **A complete entry names its evidence.** An entry with no `Decision`, no `Why`, no `Taken`, or no
   evidence pointer is incomplete. `none`, or any text saying nothing bore on the question, is not
   a pointer (operator, 213/01 Q1, 2026-11-29): a question nothing bears on is not decided, it
   blocks its story (ADR-004 §2).
5. **A work doctor lane judges the register**, `packages/work/src/doctor/decisions.mjs`:
   `decision-incomplete` (error) names each incomplete entry and its missing field;
   `decision-duplicate` (error) names each id written twice. An item with no `DECISIONS.md` has
   nothing to judge, and that is the normal state.
6. A decision is never a person's answer. Nothing reads a `DECISIONS.md` entry as an `answered`
   question or a `confirmed` example.

### Alternatives considered

- Decisions inline in `STATE.md`. Rejected: `STATE.md` is free prose that nothing parses, and a map
  citation needs an id that resolves.
- The reader in `map.mjs`, beside `readFindings`. Rejected: decisions outlive the examples practice
  (ADR-007's approval, continue's calls), and core may not import the practice's package.

### Consequences

The `D<n>` shape is spelt twice: in the register's reader and in the map's label (ADR-003 §1),
because `map.mjs` may import nothing. FF-21302 holds the two to the same set of ids.

## ADR-003 — The map closes a decision-owned question by a recorded decision

### Decision

1. **The grammar gains one state and one provenance**: a question in state `decided D<n>`, and an
   example labelled `[decided D<n>]`. `map.mjs` spells both, keeps zero imports, and its
   `PROVENANCE` and `QUESTION_STATES` arrays each gain `decided`.
2. **Who closes what.** `policy` and `business` close by `answered` or `decided`; `domain` by
   `answered`, `researched` or `decided`; `technical` is never gated. `defaulted` still closes no
   gated question.
3. **A decision is not a person's claim.** `provenanceClaims` (the answers a person must stand
   behind) leaves `decided` lines out, as it leaves `researched` lines out. A `decided` example is
   carried into the `.feature` exactly as a `confirmed`, `stated` or `researched` one is, and
   `example-untraced` reports one that is not.
4. **The lane anchors a decision.** The examples lane reads the item's `DECISIONS.md` through the
   story probe, as it reads the research document, and reports `example-decision-unanchored`
   (error) for a `decided D<n>` whose entry does not resolve, is incomplete (ADR-002 §4), or whose
   `Settles` names another token. The build door refuses on that code, as it refuses an unanchored
   finding.
5. **Off is still today.** With `work.examples` off, the lane yields nothing and the door refuses
   nothing, as 134/FF-13403 already holds.
6. **Every map already written reads as it did.** No delivered map holds the bracketed word
   `decided`; the builder measures that again before `EARLIER_LABEL` learns it.

## ADR-004 — "Completely blocked", once, and a block stops only the item that owns it

### Decision

1. **The flag.** `/aof:refine`, `/aof:continue` and `/aof:verify` each parse `--autonomous`. With
   it, the session asks the operator nothing unless it is completely blocked: every question it
   would otherwise ask is settled from the record, the chat and research, and recorded (ADR-002).
   Without it, each command is exactly what it is today.
2. **Completely blocked** means the session cannot go on without the operator. The set is closed:
   - access or a credential the session does not have;
   - a contradiction the record cannot settle;
   - an action that cannot be undone;
   - a `@uat` acceptance, which is a human sign-off by definition;
   - a question the operator owns that nothing in the record, the chat or research bears on
     (operator, 213/01 Q1, 2026-11-29). It is asked at the end stop, by its token.
3. **A block stops only the item that owns it.** The session sets that item aside with what blocks
   it, and goes on with every other item in its scope: a milestone's other stories, a range's other
   items. It stops once, at the end, naming every blocked item and its block. A refine leaves a
   blocked story at its Contract gate with no `tasks/`; continue leaves it where its build stood;
   verify leaves a `@uat` story `in-review`, so its milestone is not accepted.
4. **What an autonomous refine with `--all` drops** is its single end-of-run review stop. The
   hand-back still presents the whole tree, and lists every decision taken (id, question,
   decision) apart from the defaults and the researched examples.
5. **The prose has one form in each command**, written into the core command and its Codex
   variant, and into the Hyperagent refine skill. The parts that touch an example map are the
   practice's, written into its discovery fragments, both of them (`discovery` and
   `operator-aware`, Claude and Codex).

### Consequences

A loop-driven session with `--autonomous` still uses the NEEDS_INPUT sentinel for a block
(ADR-005 §5), so the loop's existing ask channel is how a block reaches the operator.

## ADR-005 — The loop carries `--autonomous` on its declaration to every phase it drives

### Decision

1. **`aof work loop --autonomous`** is a boolean flag. It is never a config key (SPEC).
2. **Its one home is the loop's declaration**: `declarationFor` records `autonomous: true` when it
   is on and records nothing when it is off. `resolveLoopResume` treats it as it treats `refine`:
   an explicit flag wins, absent inherits the declaration. A pre-213 declaration reads as off.
3. **Every drive is composed from the declaration**: the first drive, the retry, the answer
   re-drive, the `--resume` re-entry and a `refine_first` lane's drive (`wave.mjs`, which calls
   `spawnLaneDrive` directly) all read `declaration.autonomous`, never a local copy (143/01 R1).
   `drivePhase` gains an `autonomous` parameter beside `all`.
4. **The command and the argv.** `phaseCommand` appends ` --autonomous` after ` --all` for the
   phases whose commands read it: `refine`, `continue` and `verify`. `spawnLaneDrive` passes
   `--autonomous` on the child's argv. `aof work drive <phase> --autonomous` is accepted for those
   three phases and refused for `review` and `repair` with `drive-autonomous-phase`, at the door,
   before any read or mint. Repair already asks only for decisions and permissions that are the
   operator's.
5. **The worker's instruction.** The session driver gains a second producer text,
   `AUTONOMOUS_NEEDS_INPUT_INSTRUCTION`: emit the sentinel only when completely blocked, in
   ADR-004 §2's terms, and otherwise settle the question and record it. The launch selects it only
   when the drive is autonomous. A drive without the flag launches with a byte-identical argv,
   so its prompt-cache prefix is unchanged; an autonomous drive's prefix differs, which is the
   cost of the flag.
6. **`/aof:autonomous` passes `--autonomous`** to the loop it runs (operator, 2026-11-22).

### Diagram

Why a picture helps: the flag crosses three process boundaries (loop shell, child drive, worker
session) and four entry points into `drivePhase`, and the near-miss this ADR answers was a path that
dropped it.

- View: a flow from the operator's command to the worker session.
- Components: `aof work loop` (input), the declaration (store), `resolveLoopResume`, `drivePhase`,
  `phaseCommand`, `spawnLaneDrive` → `aof work drive` (child), the session driver's launch.
- Flows: launch → declaration; resume → declaration; first drive / retry / answer re-drive /
  re-entry → `drivePhase` reading `declaration.autonomous`; `drivePhase` → command suffix and child
  argv → drive door → launch instruction choice.

## ADR-006 — In an autonomous loop, a `@uat` parks its item, and the loop ends with one stop

### Decision

1. **Without `--autonomous`, nothing changes**: a `uat-gate` halts the loop where it is decided.
2. **With it, a `uat-gate` act is a park.** Wherever the loop handles a halt whose stop is
   `uat-gate` (a `uat` item, or a story whose verify passed with `@uat` tasks), it adds the ref to
   the walk's `setAside`, keeps the ref's facts (`itemType`, the `@uat` count) in a parked list,
   narrates one line, and takes the next tick. The engine stays pure: the decision it returns is
   unchanged, and the shell decides what an autonomous walk does with it.
3. **The walk ends once.** When it has nothing left to drive, and the parked list is not empty, the
   loop ends with the `uat-gate` stop, whose details list every parked item
   (`parked: [{ ref, itemType, uat }]`, `humanSignoff: "required"`). An item left
   `dependency-blocked` only because it waits on a parked item is named under that stop, not
   reported as a stop of its own. Any other end stop (`cap-exhausted` included) carries the parked
   list beside its own details.
4. **No new stop and no new record.** `LOOP_STOPS` and `OPERATOR_STOPS` are unchanged, a park
   writes nothing to the item, and a `--resume` re-offers the parked items, which park again until
   a human signs off with `aof:verify`.
5. **A blocked question parks its item too** (operator, 213/06 Q1, 2026-11-29). Under an
   autonomous declaration, the sequential shell's wait on a NEEDS_INPUT ask parks at once instead
   of waiting in place: the ask is posted as today, the run keeps its open ask, the ref joins
   `setAside`, and the walk goes on. This is the park a `refine_first` lane already makes
   (131 FF-13105), reached through the same `awaitAnswer` with an immediate wait, so
   `session-needs-input` is still spelled only in `ask.mjs`'s `parkedHalt` and no new call site
   appears. When the walk ends with a parked ask, the stop is `session-needs-input` (an answer and a
   `--resume` move it on), with the parked `@uat` items listed beside it; with none, it is
   `uat-gate`. A `--resume` re-enters the standing ask as today. Without the flag, the ask waits in
   place, unchanged. This supersedes, for autonomous declarations only, 131/ADR-004's wait in place
   in the sequential shell; FF-13104 and FF-13105 gain the autonomous case and keep every
   assertion they make today.

## ADR-007 — Under `--autonomous`, the design-mock approval is a recorded decision

### Decision

1. Refine's design-system step 4 is not asked. The session decides **Approve** when every surface,
   state and breakpoint of the scope is drawn on the system; otherwise **Later**. Revise is not
   available, because no one has said what to change.
2. The decision is an entry in the milestone's `DECISIONS.md` whose `Settles` names the page
   (`refine <NN> mock approval, page <page>`) and whose evidence names the canvas version and the
   scope it was checked against.
3. On Approve, step 5 runs unchanged, with `--approval "decision D<n>"`; the import's README then
   names the decision as its approval, which is what an auditor follows. On Later, `DESIGN.md`
   names the page as awaiting approval, exactly as today, and the binding checklist is the baseline.
4. `aof:verify --autonomous` does not put an awaiting canvas to the operator: it judges against the
   binding checklist and names the canvas in its end report as still awaiting approval.

## ADR-008 — Seven stories

| Story | Owns | Depends |
|---|---|---|
| 00 the-cascade-is-called-all | ADR-001; FF-21301 | none |
| 01 a-decision-is-recorded-with-its-evidence | ADR-002: the reader, the template, the artifact, the doctor lane | none |
| 02 the-map-closes-a-question-by-a-decision | ADR-003: the grammar, the lane, the door; FF-21302 | 01 |
| 03 refine-decides-and-asks-only-when-blocked | ADR-004 for refine, ADR-007; the practice's fragments; the two `EXAMPLES.md` templates | 00, 02 |
| 04 the-loop-carries-autonomous-to-every-phase | ADR-005 §1–§5; FF-21303, FF-21304 | 00 |
| 05 continue-and-verify-decide-and-stop-only-the-blocked-item | ADR-004 for continue and verify, ADR-005 §6, ADR-007 §4 | 01, 03, 04 |
| 06 a-uat-parks-only-its-own-item | ADR-006 | 04 |

**Where the graph put the cuts** (`aof graph impact`, on the graph above):

- `map.mjs`, `doctor-lane.mjs` and `build-door.mjs` share no dependency with any loop module, so
  the record (01, 02) and the loop (04, 06) build in parallel.
- `drive.mjs`, `child-drive.mjs` and `session-driver.mjs` each have one `src` dependent, a core
  binding, so 04 changes those three signatures additively and every binding keeps compiling.
- `engine.mjs` has fourteen `src` dependents. 06 leaves the engine's decisions unchanged
  (ADR-006 §2) and works in the shell, so none of them moves.
- 00 writes every file that carries the old name; 03, 04 and 05 write some of the same files, so
  they follow it.
- 03 and 05 both write the Codex `workflow.md`, so 05 follows 03. 05 also writes
  `/aof:autonomous`, which passes a flag only 04 makes the loop accept.

Waves: 00 and 01; then 02 and 04; then 03 and 06; then 05.

**The live run** is the milestone's `@manual` check in `STATE.md`, not a story: one
`aof work loop <NN> --autonomous` over a fixture milestone holding a `policy` question, a mock to
approve and a `@uat` story, read at the source. It needs all seven.

## Fitness functions

| id | invariant | enforced by (arch-test) | from |
|---|---|---|---|
| FF-21301 | **The cascade is spelt `all`.** In comment-stripped `packages/work-loop/src`, the `--all` argv token and the ` --all` command suffix are composed only from a binding named `all`, and no property, parameter or act key named `autonomous` carries the whole-item cascade. | `test/arch/loop/acd-loop-cascade-is-all.test.mjs`, registered in `test/arch/loop/index.mjs` — landed in 213/00 | ADR-001 §1 |
| FF-21302 | **A decision id has one shape.** The register's id pattern (`packages/contracts/src/decision-record.mjs`) and the map's `decided D<n>` state and label accept exactly the same ids over one table of spellings (`D1`, `D12`, `D0`, `D01`, `d1`, `F1`, `D1 D2`). | `test/arch/examples/acd-decision-id-parity.test.mjs`, registered in `test/arch/examples/index.mjs` — landed in 213/02 | ADR-002 Consequences, ADR-003 §1 |
| FF-21303 | **Off is today.** For a loop without `--autonomous`, every phase command `phaseCommand` composes, every child argv `spawnLaneDrive` builds and the worker launch argv are byte-identical to the same inputs before 213. | `test/arch/loop/acd-loop-autonomous-off-is-today.test.mjs`, registered in `test/arch/loop/index.mjs` — landed in 213/04 | ADR-005 §4, §5 |
| FF-21304 | **The loop's autonomous choice has one home.** In comment-stripped `loop.mjs`, `cycle.mjs` and `wave.mjs`, every `drivePhase` call and every `spawnLaneDrive` call passes `autonomous` read from a declaration, and no other expression produces it. | `test/arch/loop/acd-loop-autonomous-single-home.test.mjs`, registered in `test/arch/loop/index.mjs` — landed in 213/04 | ADR-005 §2, §3; 143/01 R1 |
