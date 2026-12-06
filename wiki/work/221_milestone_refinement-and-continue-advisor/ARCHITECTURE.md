# Advisor routing and ownership

## ADR-001 · Resolve the route once and reuse the bounded one-shot

Use the existing runtime and model selection boundary in `packages/execution/src/runtime-selection.mjs`. Honor an explicit Claude or Codex runtime. For an omitted runtime use the existing catalogue/family resolver and its provisional Codex rule where Story 220 accepted opaque IDs and no catalogue establishes ownership. Report ambiguous ownership as a configuration error. Keep the current effort default and existing Codex result contract. Parent identity comes from the active runtime markers. An unknown caller or an advisor child cannot consult.

| Parent | Configured advisor | What the verb does |
| --- | --- | --- |
| Codex | Codex | Existing bounded Codex one-shot |
| Claude | Codex | Same Codex one-shot |
| Codex | Claude | Isolated Claude print request with the advisor schema and configured effort |
| Claude | Claude | Direct the parent to its native advisor. Spawn zero children. |

The command at `packages/core/src/commands/advise.mjs:20` owns CLI dispatch. Model execution and response parsing belong in `packages/execution/src/model-ask.mjs:121`. Keep discovery non-spawning and independent of stdin. The shared one-shot owns isolation, byte/time bounds, cleanup and recursion suppression. Remove inherited parent identity, retain the child guard and disable Claude's native advisor in a Claude child. Consume `structured_output` for the advisor. Leave the existing memory request's string response path intact. One failed attempt returns control to the parent.

## ADR-002 · Attach native advice to the individual driven session

Resolve the effective parent and advisor before starting a Claude PTY. Compare supported models against the documented version-specific eligibility table, including equality for an eligible model. Resolve aliases and runtime defaults to supported identities before comparing. If eligibility cannot be established, explain which selection needs a supported, identifiable model. Do not allow the loop to claim it attached an advisor that the CLI would silently discard. An accepted pair can still be unavailable for that account at runtime.

The loop knows the actual requested phase in `packages/work-loop/src/commands/drive.mjs:533`. Pass the attachment as launch data only for autonomous refine or continue. The Claude session driver owns argv in `packages/execution/src/session-driver.mjs:814`. Preserve the original phase identity where internal build/repair paths share a launcher. Operator-started sessions use the tool already attached. AOF owns no persistent Claude setting for this feature.

## ADR-003 · The parent owns the decision and its evidence

Encode triggers and precedence in the installed Claude and Codex procedures. Prefer a native tool visible in the session, including an operator attachment. Otherwise probe the verb without stdin, consult only a configured one-shot route, and proceed locally when unavailable. A native-route hint is not proof a tool is present. Write the checked source, the resulting decision or exact operator question, and the consultation outcome beside the existing decision. Read that record on resume. Grants, sign-off and contract amendments remain with their existing owners.

## ADR-004 · Install the consult procedure as an always-on, runtime-scoped fragment

The consult procedure must be in every Claude and Codex refine and continue render, whatever the project's config says: an operator's own `/advisor` has no `work.agents.advisor` block (ADR-003), and a key that silently defaults to "no instruction" is an opt-in with no adoption path. OpenCode keeps its existing body.

Two shipped mechanisms were measured and do not fit. A full Claude variant of `refine` copies 407 lines and is refused at load, because every fragment that fills a slot of `refine` (build brief, discovery, operator-aware, design system) then needs its own Claude body. A practice fragment is on only while a config key is `true` (192/ADR-003), and a practice with no key is refused.

Decision: a fragment may name no practice if it names its runtimes (198/ADR-001). It is then on whenever its runtimes render the member. `refine.md` and `continue.md` carry one slot, `autonomous.consult`, before their blocking-rules paragraph; two fragments fill it for Claude (the common source) and Codex (its authored text). A runtime not named, OpenCode here, fills the slot with nothing, so its render is its source byte for byte. The compose module changes in two places: the fault for a missing practice and the fragment filter. Practice listing, the stale-render record and `practiceStates` are untouched, since the fragment belongs to no practice.

Consequences: FF-19206 and FF-19802 accept a practice-less scoped fragment and check it is on with no config; FF-22102 pins where the directive may appear. The Claude and Codex bodies are written once, in `fragments/advisor/`, and the installed copies, manifest and golden baselines are regenerated from them.

## Fitness functions

| id | invariant | enforced by (arch-test) | from |
| --- | --- | --- | --- |
| FF-22101 | Native advisor argv originates only in the session launch boundary. Adding a second flag builder in the loop must fail the control. | `test/arch/session/acd-session-driver-single-home.test.mjs` | ADR-002 |
| FF-22102 | Only the Claude and Codex refine/continue procedures carry these instructions. A rendered OpenCode consult directive or a generated Claude settings attachment must fail the control. | `test/arch/command/acd-bundle-runtime-variants.test.mjs` | ADR-003 |

The controls above are declared for build. Verification must record the failing negative probe and clean rerun for each.

## Breakdown evidence

The local code graph rebuilt at 2026-12-06 18:47:38 UTC with 23,762 nodes, 52,406 edges and no model egress. The impact query links the advice verb to runtime selection and the work-delegation suite, model-ask to its execution suite, and the session driver and drive command to separate core bindings and test owners. Story 00 owns the public route and one-shot contract. Story 01 consumes that resolver and owns preflight and launch. Story 02 consumes both routes through installed procedures. Markdown assets were absent from the code graph. Their bundle descriptor, renderer tests and tracked install baselines supplied the ownership evidence.

Recall m154/ADR-002 grounds shared selection, m38/ADR-013 preserves interactive parent sessions, and m154/ADR-007 limits observation to measured facts. Story 220's runtime-scope capability is superseded by this milestone's explicit four-pair objective. Its consultation rule and the operator boundaries from milestones 213, 216 and 218 carry forward.
