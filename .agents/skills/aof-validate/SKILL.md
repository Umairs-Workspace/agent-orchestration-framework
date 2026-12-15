---
name: "aof-validate"
description: "Validate the work stream — runs the structural and loop-registry gates, then layers the agent-only checks (test-traceability, litmus) and advisory health."
---

<!-- aof-generated: true; aof-runtime: codex -->

Arguments: [item ref - omit for the whole stream]

Use the native skill $aof-validate; $ARGUMENTS is the operator text after its name.

## Codex execution contract
Use only tools actually exposed by this session. File reading/editing, shell execution, search,
browser/image tools and native role tools are capability-dependent; Claude tool aliases are not
permissions. Instruction-level read-only boundaries do not claim enforced sandbox isolation.
In solo mode perform required roles inline and spawn nothing. Orchestrated independent work
requires a native launcher such as spawn_agent when exposed, independent context and support
for each selected model/effort; otherwise report native-role-capability-unavailable or
native-role-setting-unsupported before claiming independence. Stay within the resolved dispatch
bound and review/no-progress bounds. Read role settings from work.agents.runtimes.codex.
Never infer the primary assistant from the delegation toggle.
For questions, use an available native question tool, or ask explicitly in the conversation when
that tool is unavailable. Required answers remain pending until received. A driven business question
retains its map token and one-question-per-ask form. Permission approval uses the host approval flow,
not a question tool or elapsed time. AOF_NEEDS_INPUT is for an actually unanswered blocked turn,
never a fabricated native capability.

Resolve each selected owner with `aof work find <ref> --json`. Use the milestone's recorded
delivery, ignoring today's project default. Stop on unavailable or invalid delivery.
For `delivery: spec` follow this route only, retaining runtime, permission and ownership rules.

For each spec owner run the same read-only CLI structural and registry checks. Check
SPEC.md for observable results with distinct IDs and required verifiers. For an open
owner inspect `aof work status <ref> --evidence --json` and distinguish outstanding
checks from malformed records. For accepted work check Sign-off and matching OUTCOME.md
receipts. Keep decisions conditional and lessons optional. Skip scenario traceability
and story, task, PLAN.md, VERIFICATION.md and RETROSPECTIVE.md requirements.

**Other work, including `acceptance-criteria` (alias `acd`) and legacy milestones**

<objective>
The ACD lint keystone: prove the stream is well-formed and the contract is enforced. Read-only.
</objective>

<config>
Scope from "$ARGUMENTS" (one item ref, or omit for the whole stream). The deterministic structural
checks are owned by the `aof` CLI; this command runs it, then adds the language-aware layer the CLI
can't do yet.
</config>

<process>
1. **Structural keystone — the CLI (the validity lane).** Run `aof work validate $ARGUMENTS` (omit the
   arg for the whole stream). This is **the structural keystone (aof work validate)** — the hard gate.
   It checks deterministically and exits non-zero on any finding: **folder ↔ frontmatter**
   (the name `^(\d+)_(milestone|story|task|uat)_([a-z0-9-]+)$` equals `type`/`number`/`slug`; valid
   `status`; `created`/`updated` present; `parent` resolves), the **closed tag vocabulary** (universal
   ∪ `work.tags`; exactly one `@executable`/`@manual`/`@uat` per scenario; no `@milestone-NN`), and
   the **`depends` graph** (every edge resolves; acyclic). Report its findings verbatim under the
   **validity lane** (sourced from `aof work validate`); do NOT re-derive these by hand.
2. **Loop registry gate — the CLI (the loop lane).** Run `aof work controls check` as a separate
   deterministic step. This command is intentionally workspace-wide: the loop registry is a
   project-level declaration and does not accept an item ref. Report its findings verbatim under the
   **loop lane** (sourced from `aof work controls check`). Any error-severity finding is a hard gate
   and the command's non-zero exit must be surfaced to the operator. This step extends the validate
   procedure; it does not alter or replace `aof work validate`, and it is not a doctor lane.
3. **Health floor — the CLI (the health lane).** Run `aof work doctor $ARGUMENTS` (the SAME scope as
   step 1 — omit the arg for the whole stream). This is the deterministic *health* lane the validity
   lane cannot see: cross-item coherence, lifecycle completeness, freshness, and structural integrity
   (e.g. a `done` parent over an `in-progress` child, a stale `updated`, an orphan folder). Report its
   findings **verbatim** under the **health lane** (sourced from `aof work doctor`); do NOT re-derive
   them by hand. **Doctor is advisory (ADR-002):** by default a `warn`-only `aof work doctor` result
   exits 0 and **does not fail the skill** — only an `error`-severity finding (or `--strict`, a
   deliberate opt-in) gates. Doctor is **added beneath, never replacing, validate**: it is an
   ADDITIONAL deterministic floor, not a substitute for the structural keystone or the agent-only
   layer below.
4. **Traceability — agent layer (not yet in the CLI).** For each in-scope item: every `@executable`
   scenario (and every row of an `@executable` Scenario Outline) maps to a passing test; every
   `@manual` scenario maps to an evidence row and every `@uat` to a sign-off row in some
   `VERIFICATION.md` (or a `uat` session's `SESSION.md`); every `@finding-<id>` resolves to a real
   finding; every `verifies →` resolves to a real scenario.
5. **UAT-gate integrity (not in the CLI — needs to read `## Findings`).** For each in-scope `uat`
   session: a gate marked **`status: done`** must have **every** finding `verified`/`closed` (none left
   `open`/`accepted`/`fixed`) and a recorded **## Sign-off / verdict** — flag a `done` gate with
   unresolved findings (a lying gate). Conversely, every finding's `amend in` must resolve to a real
   item, and each amendment scenario closing it (`@finding-<id>` lineage) should exist — flag findings
   with no scenario routed to them. (Advisory: a milestone that `depends:` on the gate stays blocked
   until the gate is `done`, so an unclosed gate holds up everything behind it.)
6. **Litmus (advisory).** Flag `Then` steps that read like design/implementation assertions.
</process>

<output>
Report the combined findings **grouped by lane**, in this layered order:

1. **Validity lane** — the findings from `aof work validate` (the structural keystone). This is the
   hard gate.
2. **Loop lane** — the findings from `aof work controls check`. This is a hard gate when it reports
   any error.
3. **Agent-only layer** — the traceability, UAT-gate integrity, and litmus findings the agent derives
   above (the language-aware checks the CLI can't do yet).
4. **Health lane** — the findings from `aof work doctor`, reported **beneath the agent-only layer**
   (traceability / UAT-gate integrity / litmus). This is the deterministic advisory floor.

**PASS** requires `aof work validate` and `aof work controls check` to **exit 0** (the two hard
deterministic gates) **and** the traceability / agent-only layer to be clean. A **`warn`-only
`aof work doctor` result does NOT fail the skill** —
doctor is advisory, so its exit is not a precondition of PASS (only an `error`-severity health
finding, or an explicit `--strict`, would gate). The health lane is **added beneath, never replacing,
validate** — never substituted for the keystone or the agent-only layer. Modify nothing.
</output>
