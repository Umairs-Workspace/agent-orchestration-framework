import { workspaceTestInventory } from "../../../scripts/workspace-tests.mjs";
import { workspaceSourceRoots } from "../../../scripts/source-inventory.mjs";
// Fitness function: FF-11904 (119/ADR-009; TECH_DEBT items 10, 63, 78) —
//
//   "Every flat layer is a row in ONE table, and the next sibling is a decision."
//
// ── WHY ONE TABLE AND NOT THREE ───────────────────────────────────────────────────────────
// Three ledger entries ask for a count ratchet and each names a different directory. Item 78
// names why three would fail, and it is the whole argument for this file: item 10's
// measurements walk `packages/core/src/` root and stop, item 63's walk `test/arch/`, and THE FASTEST-GROWING
// FLAT DIRECTORY IN THE TREE IS THE ONE NEITHER ENTRY CAN SEE. `packages/core/src/commands/` was 18 siblings
// on 2026-07-01 and 99 on 2026-09-06. Three separate ratchets would have rebuilt that blind
// spot three times over; one table with a row per layer cannot, because leg 2 below refuses to
// pass while a layer has neither a row nor a declared exemption.
//
// ── AND WHY IT LANDS NOW, WITH THE FIRST CUT ──────────────────────────────────────────────
// 49/ARCHITECTURE bad cut 4: a ratchet authored AFTER the growth it was meant to question
// RATIFIES that growth. So the table lands in the diff that moves 71 modules and counts the
// files that land with it. Item 78 is equally clear about the other half — a count-only cap
// with NO admitted decomposition is item 61's measured failure — which is why this control was
// not admissible until ADR-002 ruled that a `packages/core/src/<name>/` family is one module and ADR-005 took
// the partition. The cap and the decomposition arrive together or neither is honest.
//
// ── THE MODEL IS `acd-ui-directory-budget`, ONE TOOLCHAIN OVER ────────────────────────────
// 49/ADR-001 already built exactly this instrument for `apps/ui/src`, and this file is deliberately
// its shape rather than a second invention: a NAMED table with a per-entry ceiling and a `why`
// that names what the next growth should do instead; every allowance declared and every one 0;
// a BOTH-DIRECTIONS sweep, because a table naming three of four layers passes silently on the
// fourth; non-vacuity, so a rename REDS a row instead of emptying it; and a budgeted subject
// that no longer exists is a FAILURE, never a skip.
//
// ── THE EXEMPTION LIST IS RULED, NOT CURATED ─────────────────────────────────────────────
// "An exemption list that grows a member instead of a row whenever a layer becomes
// inconvenient" is the named way to quietly undo this, so an exemption here is not a judgement
// about a directory — it is a claim about its SIZE, and the claim is checked. A layer with more
// than FLAT_LAYER_THRESHOLD direct children owes a ROW; one at or under it may be exempt, and an
// exempt layer that crosses the threshold FAILS naming the row it now owes. The list cannot
// absorb growth, because growth is the one thing it is measured against.
//
// ── PLANTS NEVER TOUCH THE REAL TREE ─────────────────────────────────────────────────────
// No lane may `mkdir src/<plant>`: it races every other suite reading the same tree, and a
// crashed run leaves the plant behind so every subsequent run is red for the wrong reason.
// Plants are SYNTHESIZED LISTINGS handed to THE SHIPPED DETECTOR — never a copy of it (49's own
// review found a plant fed to a locally re-implemented detector, so the shipped one was never
// once driven to a violation). Every plant asserts it LANDED before the detector is asked, and
// the clean listing is shown quiet in the same lane.
import assert from "node:assert/strict";
import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..", "..");

// ── THE COUNTING RULE, DECLARED ONCE ─────────────────────────────────────────────────────
// One rule produces BOTH the ceiling and the sweep, which is the only way the two can be
// compared at all. A subdirectory is never a member of its parent's row: `packages/core/src/mesh/worktree.mjs`
// counts toward `packages/core/src/mesh/` and never toward `packages/core/src/`, which is what makes the partition a
// REDUCTION rather than a relabelling.
//
//   root-mjs         — direct children ending `.mjs`      (the `packages/core/src/` root: item 10's own metric)
//   test-suites      — direct children ending `.test.mjs` (the `test/` root: `test/installer-shell.mjs`
//                      is a HARNESS, not a suite, and is excluded by this rule — the ceiling below
//                      was produced by this same predicate, so the two cannot disagree)
//   direct-children  — every direct child file
export const COUNTING_RULES = Object.freeze({
  "root-mjs": (name) => name.endsWith(".mjs"),
  "test-suites": (name) => /\.(?:test|suite)\.mjs$/u.test(name),
  "direct-children": () => true,
});

// A layer holding more than this many direct children owes a ROW. At or under it, a declared
// exemption is admitted — and re-checked on every run.
//
// WHY 8, since FF-11902 requires an admitted literal to carry its reason: it sits in a real gap
// in this tree rather than at a round number. The largest exempt layer is `packages/core/src/work-acceptor/`
// at 6 and the smallest row is `packages/core/src/work-audit/` at 10, so 8 has slack in both directions — a
// layer has to grow by a third before it changes category, and no existing layer sits on the
// boundary where a single file would flip it.
export const FLAT_LAYER_THRESHOLD = 8;

// How deep a layer has to be before it stops being one. Three path segments: depth 1 is the two
// roots, depth 2 is `packages/core/src/commands/` and `test/arch/` and their siblings, and depth 3 is where
// the next two stories of this milestone put their partitions — `packages/core/src/commands/mesh/` (119/02)
// and `test/arch/<subject>/` (119/03). Those are the layers that must not be able to appear
// unmetered, and they are the reason this bound is 3 rather than 2: the first cut of this table
// stopped at 2 and would have let every one of them in unbudgeted, which is item 78's blind spot
// rebuilt one level down inside its own remedy. One level deeper is a leaf of a leaf — a single
// skill's own directory — where a row would meter nothing this milestone is about.
export const LAYER_DEPTH = 3;

// A layer whose SUBTREE this table has no mandate over. One member, and it is the milestone's
// own scoping rather than this control's preference: 119's SPEC puts the bundled prompt layer
// (TECH_DEBT item 79) explicitly out of scope — "flat and repetitive for the same reason, but it
// is prose, not modules, and its consumers are agents rather than importers". `packages/acd/assets/` still
// carries its own row for its four direct children; what is declined here is metering the prose
// beneath it, which is a different milestone's subject and a different argument.
const SUBTREE_OUT_OF_SCOPE = new Set(["packages/acd/assets", "packages/core/assets"]);

// ── THE NAMED TABLE ──────────────────────────────────────────────────────────────────────
// Measured 2026-09-06 in the working tree by the predicates above, in the diff that delivers
// the counts. Every ceiling EQUALS its measured count and every allowance is 0.
export const SOURCE_DIRECTORY_BUDGETS = Object.freeze([
  Object.freeze({ directory: "test/arch/examples", counts: "direct-children", ceiling: 9, allowance: 0, why: "213/02 adds decision id parity (FF-21302) to the eight existing example-map control files. It compares the map grammar with the decision register across package boundaries." }),
  Object.freeze({ directory: "packages/work/src/testing", counts: "direct-children", ceiling: 7, allowance: 0,
    why: "210/01: 6 -> 7 adds importers.mjs, the fresh importer/helper/path-mention scan. Promoted from the below-threshold exemption to an explicit budget with no allowance; this leaf owns selection without a graph. 210/04 (210/ADR-008): 7 -> 6 removes select.mjs and declared.mjs with the old selection and adds suites.mjs, the suite predicate they held. 210/05 (210/ADR-006): 6 -> 7 adds baseline.mjs, the work's base measured in a prepared tree of its own." }),
  Object.freeze({
    directory: "packages/foundation/src",
    counts: "direct-children",
    ceiling: 9,
    allowance: 0,
    why: "The shared awake clock added in 052dc1df supplies sleep-aware elapsed time to loop recovery. Its ninth module takes foundation above the small-layer threshold.",
  }),
  Object.freeze({ directory: "packages/execution/test", ceiling: 25, allowance: 0, counts: "direct-children", why: "201/01: 24 -> 25 for `model-ask.suite.mjs`, the one-shot model ask (201/ADR-004) against its stand-in: the launch argv, the scrubbed environment, the working directory, every outcome a `claude` can come to and the time limit that ends the child. A new subject rather than cases on `conversation-session.suite.mjs`, which proves a long-lived stream-json session with tools. 142/09 established execution's eighteen owned suite entries. 154/00 adds runtime-session.suite.mjs for the shared boundary's ordered persistence and Claude compatibility, separate from the existing launch driver suite. The ceiling equals the delivered nineteen entries with no allowance. Further boundary cases belong in this suite; a new runtime subject must state its own ownership before adding a sibling. 154/01 adds runtime-selection.suite.mjs for selection/provenance and malformed-record refusal, a policy subject distinct from the native transport lifecycle. Future policy cases belong here. 154/02 adds codex-app-server.suite.mjs for the native lifecycle; fixture data lives beside its owner. 154/08: runtime-events.suite.mjs proves replay, ownership and unavailable measurements through the run writer; a distinct observation subject. 22 -> 23 for codex-discovery.suite.mjs (c9d0a0ca): the Windows discovery of installed Codex binaries in codex-executable.mjs (editor registrations, the Store package, the npm launcher) and the App Server readiness probe that selects among them; discovery is a subject of its own module rather than of the lifecycle that codex-app-server.suite.mjs proves. 23 -> 24 is 172/00, conversation-session.suite.mjs: the headless stream-json conversation (172/ADR-001) — its pure reader and its per-key turn queue and idle end, driven against the stand-in claude in fixtures/. A new subject rather than cases on the launch driver suite: the loop's driver types into an interactive PTY, this one writes stream-json to a print-mode process. Further conversation cases belong in this suite." }),
  Object.freeze({ directory: "packages/mesh/test", ceiling: 36, allowance: 0, counts: "direct-children", why: "142/06: mesh owns its native and domain array suites; independent and aggregate executed counts are checked. No growth allowance. 142/09 ownership moves added seven suites (14 -> 21): the enrollment device flow, the launcher lock, two registry suites and three relay suites, each building its subject from @aof/mesh factories; the ceiling rose with the suites that arrived, not as headroom. 142/09 ownership moves (second wave) added fifteen suites (21 -> 36): presence, sessions, the node registry, terminal mirroring, the stream client and server, fleet query and UI serve, each measured to execute only @aof/mesh and built from its factories through support/mesh-services.mjs; the ceiling rose with the suites that arrived, not as headroom." }),
  Object.freeze({ directory: "packages/work/test", ceiling: 58, allowance: 0, counts: "direct-children", why: "208/00 adds work-item-store.suite.mjs for workspace provider selection and portable snapshots (57 -> 58). 142/06: work owns its native and domain array suites; independent and aggregate executed counts are checked. No growth allowance. 142/09 moved 4 more owned suite(s) in (37 -> 41); growth is the owner gaining the tests it proves, stated rather than assumed. 142/09 ownership moves (second wave) added eleven suites (41 -> 52): discovery, readiness, the doctor, the observer and the acceptor ledger and rule, each measured to execute only @aof/work and built from its factories through support/; the ceiling rose with the suites that arrived, not as headroom. 135/01: 52 -> 51, example-map-parse.suite.mjs moved to @aof/specification-by-example with the grammar it proves (135/ADR-001). 148: 51 -> 53, two suites owned by @aof/work for the memory vocabulary it now homes — 148/02's memory-vocabulary.suite.mjs (the enums, readers and normalisers of memory-vocabulary.mjs) and 148/04's lesson-meta-hold.suite.mjs (validate's hold on a live lesson and doctor's archived lesson-meta lane), each a new subject rather than a case on an existing suite. 154/08: runtime-observe.suite.mjs proves the native observation reader and runtime-separated reports beside the unchanged Claude miner suites. 153/03: 54 -> 56 for memory-accounting.suite.mjs (the accounting read model: observations, recurrence stamps and diagnostics over a disposable stream) and memory-effectiveness.suite.mjs (doctor's memory-effectiveness lane through the real engine) — two subjects of the one new work-owned reader, each proving a different module (memory-accounting.mjs, doctor/memory-effectiveness.mjs) rather than a case on an existing suite. 163: 56 -> 57 for work-questions.suite.mjs, work:questions' own selection and render rules over injected seams (commands/questions.mjs), a new module's suite. 164/00: 57 -> 58 for local-change.suite.mjs, the rules of the new local-change.mjs leaf (what a fingerprint covers; a missing baseline is never a change); a new module's suite. diagrams package: 58 -> 57, diagram-layout.suite.mjs moved to @aof/diagrams with its subject; a ceiling that shrinks with the tree is the ratchet working, never headroom." }),
  Object.freeze({ directory: "apps/ui/test/support", ceiling: 18, allowance: 0, counts: "direct-children", why: "142/09: the UI test harnesses (mini React, DOM simulation, the esbuild-bundled .tsx entries) that only @aof/ui suites and the guards over them use, moved from test/support with their importers rewritten. No growth allowance; a new harness belongs beside the surface it mounts." }),
  Object.freeze({ directory: "packages/core/test", ceiling: 46, allowance: 0, counts: "direct-children", why: "192/03: 45 -> 46 for `practice-render-lane.suite.mjs`, the suite of what a render records and the work doctor's practice-render lane (192/ADR-006, ADR-007): its cases run the update and the doctor over scratch installs, a subject of its own beside `work-update.suite.mjs`, which proves the update's classification. No allowance. 192/00: 44 -> 45 for `bundle-compose.suite.mjs`, the suite of the slot-and-fragment composition (192/ADR-001, ADR-002): its fixture practice packages are imported by the three `test/arch/practices` controls, so it is a subject of its own rather than cases on `bundle.suite.mjs`, which proves the shipped bundle. No allowance. hyperagent-planning-runtime: 44 -> 45 for the core-owned Hyperagent runtime suite (opt-in default set, planning-subset mapping, render, init/update), with zero allowance. 165/02: 43 -> 44 for planning-cowork-planner.suite.mjs, the suite for the pinned pm-skills packager (a second subject of packages/core/src/planning/, with its own fixture trees and clone seam), with zero allowance. 165/01: 42 -> 43 for planning-cowork-plugin.suite.mjs, the suite for the aof Cowork plugin renderer and its stored-zip writer (a new core subject, packages/core/src/planning/), with zero allowance. 154/05: 41 -> 42 for the core-owned runtime-variant/role-routing suite, with zero allowance. 154/04: 40 -> 41 for core-owned Codex shared-file ownership and migration checks; subsequent ownership cases extend that suite, with zero allowance. 154/03: 38 -> 40 for native Codex asset rendering and typed asset-reference suites, owned by core; no growth allowance. 142/09: core owns its native and domain array suites; independent and aggregate executed counts are checked. No growth allowance. 142/09 ownership moves added twelve suites (26 -> 38): the assets namespace (DSL, config inspection, config editing, work init) is core's own logic, so its suites build it from core's assemblers; the ceiling rose with the suites that arrived, not as headroom. diagrams package: 44 -> 43, diagram-generator.suite.mjs moved to @aof/diagrams with its subject; a ceiling that shrinks with the tree is the ratchet working, never headroom." }),
  Object.freeze({ directory: "packages/knowledge/test", ceiling: 20, allowance: 0, counts: "direct-children", why: "201/00: 19 -> 20 for `memory-recall-pick.suite.mjs`, the four task features of the recall pick (201/ADR-002, ADR-003, ADR-005) through both doors over the real ranker with a stub picker, and the contract leaf's own units. A new subject rather than cases on `memory-recall-block.suite.mjs`, which proves the block's render over a result it is handed; this proves which records reach that render. 179/01: 18 -> 19 for `engine.suite.mjs`, the package suite of the knowledge-engine port (179/ADR-001): four verbs routed by declared corpora over stub backends, the structured miss and the construction refusals. A new subject, the port, rather than a case on any memory suite, which each prove one backend or one verb. 178/03: 17 -> 18 for `memory-record-origin.suite.mjs`, the in-process half of 03's two task features (origin carried, resolved, counted, shown and never scored) over both backends; its cases share one fixture that no existing suite builds, and folding them into `memory-meta-normalised` would put a second milestone's contract in a 148 suite. 142/06: knowledge owns its native and domain array suites; independent and aggregate executed counts are checked. No growth allowance. Was an exemption below the flat-layer threshold; 142/09 ownership moves (scope flags, graphify posture, memory hooks, the recall block, gap discharge) took it to 10, over the threshold, so it is a row: the ceiling is the delivered count. 148: 10 -> 12, two suites on the retrospective parser knowledge owns — 148/02's memory-meta-normalised.suite.mjs (the meta line normalised on read, on both backends) and 148/03's story-retrospectives-indexed.suite.mjs (every item's RETROSPECTIVE.md read, path-driven). 154/09: 12 -> 13 for memory-backend-config.suite.mjs, the explicit extractor/diagnostic subject, with zero allowance. Further selection cases extend this suite. 153/02: 13 -> 14 for memory-recurrence.suite.mjs, the registered suite for the recurrence decision (153/ADR-002): `aof work memory recurrence` through the real seam on both backends, memory off and an empty or ADR-only index. A new subject rather than a case on memory-meta-normalised.suite.mjs, which proves the parser; this proves a verb over a backend's recall. 153/03: 14 -> 15 for memory-effectiveness.suite.mjs, `memory status` reporting observed effectiveness through the real seam on local, graphify and none (153/ADR-003). A new subject rather than a case on memory-recurrence.suite.mjs, which proves a verb over a backend's recall; this proves status composing the work-owned accounting. 157/01: 15 -> 16 for episodic-records.suite.mjs, the units of the new episodic leaf (157/ADR-001) — the walk's record order, the injected readers' absent and refused answers, a headerless register row and the JSON pointer. A new subject rather than a case on story-retrospectives-indexed.suite.mjs, which proves the retrospective leg; this proves a leaf with readers of its own. 159/01: 16 -> 17 for claude-auto-memory.suite.mjs, the suite for the opt-in operator auto-memory leaf (entry grammar, containment, bounded diagnostics) that knowledge homes; the ceiling rose with the suite that arrived, not as headroom." }),
  Object.freeze({ directory: "packages/work-loop/test", ceiling: 11, allowance: 0, counts: "direct-children", why: "142/09: work-loop owns its native and domain array suites; independent and aggregate executed counts are checked. No growth allowance. 142/09 ownership moves added the trigger level-ceiling suite (10 -> 11), built from createTriggerDeclarations; the ceiling rose with the suite that arrived, not as headroom." }),
  Object.freeze({ directory: "apps/ui/test", ceiling: 37, allowance: 0, counts: "direct-children", why: "142/09: @aof/ui owns its UI-only array suites (33 suites plus the index); independent and aggregate executed counts are checked. No growth allowance. 135/03: 34 -> 35 for board-rule-groups.suite.mjs, the task card's rule headings (135/ADR-005) mounted through the board app harness beside the surface it proves; the ceiling rose with the suite that arrived, not as headroom. diagram route: 35 -> 36 for diagram-address.suite.mjs, the headless suite for the `/diagram` route (its row, the nav that lists it under no item, its address vocabulary and its dock mount) — a new subject with its own modules, not a case on board-diagrams.suite.mjs, which proves the figure. 167/02: 35 -> 36 for poll-cadence.suite.mjs, the suite for apps/ui/src/lib/poll-cadence.mjs (the one scheduler every UI poll runs through, 167/ADR-004): a new module's suite, driven by an injected clock and visibility rather than a mounted surface." }),
  Object.freeze({"directory":"packages/core/src/commands","counts":"direct-children","ceiling":8,"allowance":0,"why":"220 adds the Codex advisor CLI. 183/ADR-001 adds exactly one module for the global issue store or its command adapter, with zero allowance. 142 Plan 06 preserves the explicit budget of this command or work family after its implementations move. Its ceiling shrinks to the actual remaining composition files; growth must name the owning API rather than consume a freed slot."}),
  Object.freeze({"directory":"packages/core/src/commands/assets","counts":"direct-children","ceiling":1,"allowance":0,"why":"142 Plan 06 preserves the explicit budget of this command or work family after its implementations move. Its ceiling shrinks to the actual remaining composition files; growth must name the owning API rather than consume a freed slot."}),
  Object.freeze({"directory":"packages/core/src/work","counts":"direct-children","ceiling":11,"allowance":0,"why":"192/00 (192/ADR-001 §6): 10 -> 11 for `bundle-compose.mjs`, the one pure module that holds the slot grammar, decides which practices are on and composes a text; it reads no file, so it cannot live in the loader. 142 Plan 06 preserves the explicit budget of this command or work family after its implementations move. Its ceiling shrinks to the actual remaining composition files; growth must name the owning API rather than consume a freed slot."}),
  Object.freeze({"directory":"packages/core/src/application/bindings/commands/assets","counts":"direct-children","ceiling":8,"allowance":0,"why":"142 Plan 06 preserves the explicit budget of this command or work family after its implementations move. Its ceiling shrinks to the actual remaining composition files; growth must name the owning API rather than consume a freed slot."}),
  Object.freeze({"directory":"packages/core/src/application/bindings/commands/graph","counts":"direct-children","ceiling":10,"allowance":0,"why":"142 Plan 06 preserves the explicit budget of this command or work family after its implementations move. Its ceiling shrinks to the actual remaining composition files; growth must name the owning API rather than consume a freed slot. 166: 4 -> 6, the composition bindings of the two verbs that carry a graph between clones, graph:export (export.mjs) and graph:import (import.mjs). 174: 6 -> 9, the composition bindings of the three verbs that share a graph through the project's own remote, graph:fetch (fetch.mjs), graph:publish (publish.mjs) and graph:prune (prune.mjs) — the same family, each owning one verb's wiring. 179/02: 9 -> 10, impact.mjs, graph:impact's composition binding: the command became a factory over the port's `relations` (179/ADR-002), so it is wired like its siblings rather than imported by the registry."}),
  Object.freeze({"directory":"packages/diagrams/src","counts":"direct-children","ceiling":13,"allowance":0,"why":"@aof/diagrams' root was founded as an exemption on a size claim; milestone 170 took it past the threshold (7 -> 9) with `scene-view.mjs` + `.d.mts` (170/ADR-010: the stored Excalidraw scene projected into the Mermaid view, pure so the server and the editor run the same rules) beside `mermaid-profile.mjs` + `.d.mts` (the view's language), `layout.mjs`, `generators.mjs`, `generator-diagram-design.mjs`, `doctor-lane.mjs` and `contribution.mjs`. The ceiling equals the delivered file count, with no allowance. 9 -> 11 is 171 story 03, the house style (171/ADR-004): `house-style.mjs` + `.d.mts`, the one reader of the style guide's semantic-roles table — pure, so the scene command (which loads it only when a palette is asked for) and the editor run the same rules. 11 -> 13 is 172/00, `review-session.mjs` + `.d.mts` (172/ADR-002 §2): the `/aof:diagram-review` invocation and the architect session's tools, spelled once (FF-17202), imported by the scene command's `session` action and the editor alike. A new subject rather than a member of `layout.mjs` (the store's paths) or the scene command (a node verb the browser cannot import)."}),
  Object.freeze({"directory":"test/diagrams","counts":"direct-children","ceiling":9,"allowance":0,"why":"Was an exemption on a size claim (milestone 133's diagram suites). 172/00 took it past the threshold (8 -> 9) with `diagram-conversation-api.test.mjs`: the board's conversation route and the session's events on the diagram's stream (172/ADR-002), driven through the real face over the real scene command with a recording port. A new suite rather than cases on `diagram-scene-api.test.mjs`, which owns the scene and events routes with no session port; the next conversation case belongs in this one. The ceiling is the delivered count, with no allowance."}),
  Object.freeze({"directory":"test/arch/diagrams","counts":"direct-children","ceiling":9,"allowance":0,"why":"Was an exemption on a size claim (133's FF-13301..03, 170's FF-17001, 171's FF-17101/17102). 172/00 took it past the threshold (7 -> 9) with the two controls 172's ARCHITECTURE declares at these paths: FF-17201 `acd-architect-session-never-bypasses-permissions` and FF-17202 `acd-diagram-review-session-one-home`, each with its own red probe. The ceiling is the delivered count, with no allowance; a further diagram control is a case on the control that owns its subject unless its ADR names a new one."}),
  Object.freeze({"directory":"packages/diagrams-ui/src","counts":"direct-children","ceiling":20,"allowance":0,"why":"@aof/diagrams-ui's root, the browser half of diagramming, was founded as an exemption on a size claim (seven members: `ExcalidrawEditor.tsx`, `editor-state.mjs` + `.d.mts`, `fonts.mjs` + `.d.mts`, 170's `compile.mjs` + `.d.mts`). Milestone 171 story 00 took it past the threshold (7 -> 10) with the canvas overlay (171/ADR-001): `canvas-anchor.mjs` + `.d.mts`, the one pure module that places anything on the canvas (FF-17102), and `CanvasOverlay.tsx`, the one overlay layer every on-canvas affordance is a component of. The ceiling equals the delivered file count, with no allowance; the next on-canvas affordance is a component of the overlay, not a second layer. 10 -> 13 is 171 story 01, Find in libraries (171/ADR-002): `library-search.mjs` + `.d.mts`, the pure filter and the panel-item insertion, and `LibrarySearch.tsx`, aof's one tab in the SDK's default sidebar. A new subject rather than a member of an existing module: neither the editor's state nor the overlay owns the libraries. 13 -> 15 is 171 story 02, the pushed review records (171/ADR-003): `review-stream.mjs` + `.d.mts`, the pure reducer that says what a stream event means for the editor. A new subject rather than members of `editor-state.mjs`, which keeps the poll rule and now asks the stream state of it. 15 -> 18 is 171 story 05, a note as a thread beside its shape (171/ADR-006): `note-threads.mjs` + `.d.mts`, the pure pin model and reply flow, and `NoteThread.tsx`, the pin and its thread as components of the one overlay — never a second layer. 172 story 01 (172/ADR-003) keeps the count at 18: `conversation-model.mjs` + `.d.mts` took over `note-threads.mjs` + `.d.mts` (the threads, their states and proposals, and the pins and replies), and `ConversationPanel.tsx` took the retired popover's place, its pin moving into `CanvasOverlay.tsx`. 18 -> 20 is 172 story 02 (172/ADR-002 §3, ADR-003 §2): `conversation-stream.mjs` + `.d.mts`, the pure reducer from the events stream's `conversation` events to the session's state and each note's live turn. A new subject rather than members of `review-stream.mjs`, which says what a record or draft event means and reads no session, or of `conversation-model.mjs`, which reads records and merges the live turn the reducer keeps."}),
  Object.freeze({"directory":"packages/contracts/src","counts":"direct-children","ceiling":12,"allowance":0,"why":"142 Plan 06 exempted this layer on a size claim (eight members: the pure contracts every package may import — commands, command-extensions, loop-bounds, agent-mode, error, and the three provenance/freshness records). 171 F-171-01 took it past the threshold (8 -> 9) with `tui-ready.mjs`, the byte gate's one home (FF-13801): the TUI's own readiness signal, moved out of execution's session screen so the browser's dock types a mount's command on the same rule the session driver pastes on. It lives here because both a Node package and the browser import it and contracts is the one leaf both may depend on. 193/02 (193/ADR-003 §3): 9 -> 10 for `operator-profile.mjs`, the operator profile's one home (FF-19203): the three expertise levels, the validator's diagnostics, the merge of the machine-wide block under a project's, the resolver and the level lookup. Core's config inspection and `loadWorkspace` compose it, and specification-by-example's discovery reads it; the role also reaches the researcher outside discovery, so it belongs to no one practice, and contracts is the leaf every package may import. 199: 10 -> 11 for `local-config.mjs`, the per-person local config's one home: the file's name, the allow-list of per-person keys, the filter that splits a parsed file into honoured blocks and refused keys, the block-by-block layer over the project's config, and the record of which file each per-person value came from. It composes the operator profile's merge and provenance, so it sits beside that leaf; `loadWorkspace`, config inspection, the doctor and `init-config` all ask it, and the messaging package already reads the provenance it produces. The ceiling equals the delivered file count, with no allowance; growth must state its ownership. 213/01 adds the pure shared decision reader (ADR-002)."}),
  Object.freeze({"directory":"packages/knowledge/src","counts":"direct-children","ceiling":12,"allowance":0,"why":"PR #22: 11 -> 12 for graphify-code-relations.mjs, the graphify code backend's read half (availability, `relations` and the code readers' port, 179/ADR-004), split from graphify-code-backend.mjs because the build half imports graph-bundle.mjs's file writes and the read-only audit family reaches the port (77/FF-7703). The same reader, moved, rather than a new subject. 180/01: 10 -> 11 for memory-config.mjs, the memory node's one reader (180/ADR-001): `corpora`, `graph` and `backends` in the new spelling or the old, the conflict refusal, the legacy list and the rewrite stories 02 and 03 call. A new subject, configuration, rather than a section of memory.mjs, because graph-share.mjs must import it without reaching a memory index or backend (FF-18001). 142 Plan 06 exempted this layer at eight files, the threshold. 179/01: 8 -> 9 for engine.mjs, the knowledge-engine port (179/ADR-001) that both memory faces and the graph faces reach their backends through; it crosses the flat-layer threshold, so the exemption became this row. 179/02: 9 -> 10 for graphify-code-backend.mjs, the engine backend that serves the code corpus behind the port (179/ADR-002), beside graphify.mjs, the driver it composes. The ceiling is the delivered count with no allowance; growth must name the API it owns."}),
  Object.freeze({"directory":"packages/knowledge/src/memory","counts":"direct-children","ceiling":9,"allowance":0,"why":"142 Plan 06 exempted this layer as small, at eight files. 201/00: 8 -> 9 for recall-pick.mjs, the recall pick's contract leaf (201/ADR-002 §6): the shortlist size, the promoted-lesson filter, the request a picker is handed, the reader of its answer and the miss codes. It took the layer past the size threshold, so the claim became a row. A pure leaf of its own because FF-20101 holds the pick to one home that no backend and no ranker imports; in local-retrieval.mjs it would be reachable by both. The ceiling is the delivered count with no allowance; the next file here states which part of memory it owns."}),
  Object.freeze({"directory":"packages/knowledge/src/commands","counts":"direct-children","ceiling":13,"allowance":0,"why":"142 Plan 06 exempted this layer as small; 166 took it past the size threshold (8 -> 10) with graph-export.mjs and graph-import.mjs, the graph family's carry verbs beside build/query/triage/impact/serve, so the claim became a row. The ceiling is the delivered count with no allowance; the next graph verb lands in this family only by naming the API it owns. 174: 10 -> 13, graph-fetch.mjs, graph-publish.mjs and graph-prune.mjs, the explicit halves of sharing a graph through the project's own remote; each owns one registered verb, and the ref transport itself lives one level up in graph-share.mjs."}),
  Object.freeze({"directory":"packages/core/src/application/bindings/commands/work","counts":"direct-children","ceiling":1,"allowance":0,"why":"128 founded the memory family; the fold of other work commands remains a separate item. Plan 06 retains its single composition binding and zero allowance after moving implementation ownership."}),
  Object.freeze({"directory":"packages/execution/src","counts":"direct-children","ceiling":28,"allowance":0,"why":"27 -> 28 is 201/01, model-ask.mjs: one `claude` process asked one question (201/ADR-004 §4), with its one launch argv (FF-20103), its environment scrub, its temp working directory and its time limit. A subject of its own: conversation-session.mjs holds a long-lived stream-json session with tools and session-driver.mjs an interactive PTY session; this is one answer and no tools, and it knows nothing of the recall pick that is its first caller. 142 Plan 06 established execution's source ownership. 154/ADR-001 adds runtime-session.mjs, the shared session boundary and Claude adapter, keeping native lifecycle ownership out of loop policy. The ceiling equals the delivered twenty files with no allowance. Further adapters or selection policy must state a distinct owner rather than extend the loop or consume hidden headroom. 154/01 adds runtime-selection.mjs as ADR-002's single runtime/provenance and pinned-resume policy owner; this distinct policy does not belong in the transport boundary. Future choices extend this owner, not another sibling. 154/02 adds the stdio lifecycle owner and its version-specific protocol shapes, separate from runtime policy. 154/08 ADR-007: runtime-events.mjs is the pure metadata normalizer and per-turn reduction; existing run storage remains the only writer. 156: 24 -> 26. codex-executable.mjs owns Codex executable discovery on Windows (package bin, then the desktop install). It is a launch input, distinct from the app-server transport. codex-process-environment.mjs owns the PATH the sandboxed Codex child receives, so the Store PowerShell is skipped. It is environment policy, not transport and not selection. 26 -> 27 is 172/00, conversation-session.mjs: the board's headless stream-json `claude` (172/ADR-001) — one session per key, its one stream-json reader and its one launch argv (FF-17201). It is a subject of its own: session-driver.mjs drives an interactive PTY session for the loop and its export set is frozen (FF-5302); the two share only the session-attachment predicate, which moved into session-model.mjs rather than growing a sibling."}),
  Object.freeze({"directory":"packages/integration-hyperagent/src","counts":"direct-children","ceiling":8,"allowance":0,"why":"Hyperagent planning integration: contribution, config, brief, plan-result, check, doctor, package and commands — the package's delivered file count, with no allowance; growth must state its ownership. 169/01 swapped runtime.mjs (Hyperagent is no longer a runtime, 169/ADR-001) for contribution.mjs, the package's one contribution to core (169/ADR-002), so the count is unchanged. 169/02 adds package.mjs (7 → 8): the planner files the package verb writes to the aof home and the doctor compares (169/ADR-007), owned by this package alone."}),
  Object.freeze({"directory":"packages/integration-notion/src","counts":"direct-children","ceiling":12,"allowance":0,"why":"142 Plan 06: this actual workspace source layer replaces compatibility locations. The ceiling equals its delivered file count, with no allowance; growth must state its ownership. Chore 175 raised it to 12: commands.mjs became contribution.mjs (the package's one contribution to core's registry, 169/ADR-002) and services.mjs joined it — the package's own composition of what core's six Notion bindings used to wire, which core's bindings/notion/ and two bindings/commands/ modules gave up."}),
  Object.freeze({"directory":"packages/mesh/src","counts":"direct-children","ceiling":54,"allowance":0,"why":"142 Plan 06: this actual workspace source layer replaces compatibility locations. The ceiling equals its delivered file count, with no allowance; growth must state its ownership. 52 -> 53 is 167/06: content-reads.mjs, the board-face reads over the streamed content tables (work_item_docs, work_item_runs) and the presence tick's running-row read, moved out of projection-store.mjs and called from it. The store sat at its 1,280-line ratchet (43/ADR-012 B4) and that ratchet's stated escape is exactly this: the next block in its own module, the writers staying where they are. 53 -> 54 is 191/02 (191/ADR-003 §1, FF-19103): session-start.mjs, the ONE start core — planSessionStart, the fleet route's five checks lifted out of ui-serve.mjs with their order, codes and messages, plus the session id and the spawn envelope — which ui-serve.mjs and commands/session.mjs both import so the fleet button, the terminal and Discord refuse for the same reasons. A pure leaf beside the wire module it builds from; kept out of ui-serve.mjs because a verb must not import the fleet server to share its checks."}),
  Object.freeze({"directory":"packages/mesh/src/commands","counts":"direct-children","ceiling":22,"allowance":0,"why":"142 Plan 06: this actual workspace source layer replaces compatibility locations. The ceiling equals its delivered file count, with no allowance; growth must state its ownership. 20 -> 22 is 175/02 (175/ADR-002 §5, ADR-004 §1): desktop-layout.mjs, the ONE home of the desktop app's per-platform names and paths, which desktop.mjs, the preflight and scripts/install-local.mjs import (FF-17502); and desktop-launch-agent.mjs, the pure render and read-back of the macOS LaunchAgent plist that the autostart act writes and the preflight reads. Both are pure leaves beside the verbs that use them, kept out of desktop.mjs so FF-12607's runner sweep stays a statement about the module that reaches the OS."}),
  Object.freeze({"directory":"packages/messaging/src","counts":"direct-children","ceiling":12,"allowance":0,"why":"142/06: messaging owns the 131/10 gateway.mjs, bot.mjs, replies.mjs and discord-commands.mjs implementations, and notify's ask-messages.mjs, form.mjs and secret.mjs. The exact eleven-file ceiling has no growth allowance; the next addition must state its ownership. 191/07: 11 -> 12 for discord-buttons.mjs, the buttons on a notification (191/ADR-007): the one custom_id grammar, the components a halt or a fixed-choice ask carries, and the tap's handler. A new subject rather than a member of discord.mjs (the render, which imports its components), replies.mjs (a reply, a MESSAGE_CREATE) or discord-commands.mjs (a slash command); FF-19107 governs it by this path."}),
  Object.freeze({"directory":"apps/ui/src/app","counts":"direct-children","ceiling":13,"allowance":0,"why":"142 Plan 06: this actual workspace source layer replaces compatibility locations. The ceiling equals its delivered file count, with no allowance; growth must state its ownership."}),
  Object.freeze({"directory":"apps/ui/src/board","counts":"direct-children","ceiling":26,"allowance":0,"why":"142 Plan 06: this actual workspace source layer replaces compatibility locations. The ceiling equals its delivered file count, with no allowance; growth must state its ownership. 25 -> 26 at aof:verify 135 (F-135-01): TasksTab.tsx, the board-owned TASKS tab extracted from DetailPanel.tsx under its 1,000-line ratchet; owned by the board, imported only by DetailPanel.tsx. 26 -> 27 by PR #13: ExcalidrawEditor.tsx, the board-owned native draft editor, a separate module so its dynamic import keeps the Excalidraw SDK out of the board bundle; owned by the board, imported only by Markdown.tsx. diagrams package pair: 27 -> 26, `ExcalidrawEditor.tsx` moved to @aof/diagrams-ui (packages/diagrams-ui/src), reached by the same one dynamic import; a ceiling that shrinks with the tree is the ratchet working, never headroom."}),
  Object.freeze({"directory":"apps/ui/src/fleet","counts":"direct-children","ceiling":20,"allowance":0,"why":"142 Plan 06: this actual workspace source layer replaces compatibility locations. The ceiling equals its delivered file count, with no allowance; growth must state its ownership."}),
  Object.freeze({"directory":"apps/ui/src/home","counts":"direct-children","ceiling":18,"allowance":0,"why":"142 Plan 06: this actual workspace source layer replaces compatibility locations. The ceiling equals its delivered file count, with no allowance; growth must state its ownership."}),
  Object.freeze({"directory":"apps/ui/src/terminal","counts":"direct-children","ceiling":30,"allowance":0,"why":"142 Plan 06: this actual workspace source layer replaces compatibility locations. The ceiling equals its delivered file count, with no allowance; growth must state its ownership."}),
  Object.freeze({"directory":"packages/work-loop/src","counts":"direct-children","ceiling":16,"allowance":0,"why":"142 Plan 06: this actual workspace source layer replaces compatibility locations. The ceiling equals its delivered file count, with no allowance; growth must state its ownership. RAISED 13 -> 14 by 162/ADR-004 for `drive-status.mjs`: the drive status line and its five-minute ticker, owned by the loop family and hung on `child-drive.mjs`'s spawn seam — a region of `child-drive.mjs` would have put a timer and a run-record read into the module whose contract is that it writes no record and prints nothing. RAISED 14 -> 15 at 162's verify (F-02) for `loop-session-stream.mjs`: the loop drive's terminal producer (ingress client, the session's stated facts and their re-statement beat), extracted from `commands/drive.mjs`, which spawns and settles a session and does not own a stream. RAISED 15 -> 16 by 222/01 (ADR-002) for `review-result.mjs`: the independent review's scoped change, launch block and report validation, owned by the loop family beside the drive that settles it — a region of `commands/drive.mjs` would have put report parsing, git diffing and the reviewer's contract into the module that only spawns and settles a session."}),
  Object.freeze({"directory":"packages/work/src","counts":"direct-children","ceiling":46,"allowance":0,"why":"47 -> 46: renumber rewrites the moved refs in the recall ledgers themselves (operator, 2026-11-01), so ref-history.mjs, the side map memory accounting read, is deleted. 142 Plan 06: this actual workspace source layer replaces compatibility locations. The ceiling equals its delivered file count, with no allowance; growth must state its ownership. 148/02: 41 -> 42 for memory-vocabulary.mjs, the one home of a lesson's meta-line vocabulary (148/ADR-001): the parser, validate and memory status all read it, and knowledge depends on work, never the reverse, so it lives here. 153/03: 42 -> 43 for memory-accounting.mjs, the one work-owned read model that turns the recall ledger and the retrospectives' Recurs stamps into effectiveness counts (153/ADR-003); `memory status` and doctor's memory lane share it, and knowledge depends on work, never the reverse, so it lives here. It is a distinct subject from memory-vocabulary.mjs (the grammar of a lesson) and feedback-records.mjs (the ledger's writers). 161/01: 43 -> 44 for wiki-citations.mjs, the doctor command edge's wiki source-citation probe (161/ADR-001): it reads the direct wiki pages and stats each cited file through the shared cited-path resolver, and it is impure by design, so it lives beside the command rather than inside the pure doctor engine under doctor/. 164/00: 44 -> 45 for local-change.mjs, the ONE home of 'changed since observed' (164/ADR-002, FF-16401): the fingerprint and the predicate that the mesh publisher, the sync detector and work's read overlays all ask. @aof/mesh depends on @aof/work and both readers live in work, so work is the only package all of them import without a new edge. 182/ADR-001 and ADR-002: 45 -> 47 adds renumber.mjs, the guarded single-item writer separate from insertion, and ref-history.mjs, the historical identity reader shared by recall accounting. Keeping the reader separate prevents accounting from importing a filesystem mutation engine. No allowance."}),
  Object.freeze({"directory":"packages/work/src/audit","counts":"direct-children","ceiling":9,"allowance":0,"why":"142 Plan 06: this actual workspace source layer replaces compatibility locations. The ceiling equals its delivered file count, with no allowance; growth must state its ownership."}),
  Object.freeze({ directory: "test/fixtures/claude-screens", counts: "direct-children", ceiling: 9, allowance: 0, why: "Was an exemption on a size claim: the recorded claude screens (138/ADR-001 §6, ADR-003 §7), data the screen suites replay, not a layer of modules — `ready`, `first-run` and `usage-limit` (138/00), 138/01's `trust`, `mcp-approval` and `login`, `ready.classic` (the classic renderer's box, recorded at 138's verify) and `mcp-approval.multi` (the two-or-more-server checklist, recorded 2026-10-06), eight `.json` recordings at the threshold. 215 took it past (8 -> 9) with `trust.permissions`, the trust prompt's newer wording that lists the permissions a project pre-approves, recorded from claude 2.1.332: every registered screen is a recording (FF-13802), so a new wording is a file, never a guess. The ceiling is the delivered count, with no allowance." }),
  Object.freeze({"directory":"packages/work/src/commands","counts":"direct-children","ceiling":46,"allowance":0,"why":"142 Plan 06: this actual workspace source layer replaces compatibility locations. The ceiling equals its delivered file count, with no allowance; growth must state its ownership. 163 raises 36 -> 37 for questions.mjs, the one owner of work:questions (the read side of work:answer), composed beside resume.mjs in the same core binding. 168/01 raises 37 -> 38 for prototype.mjs, the one owner of work:prototype — the mechanical half of a prototype's four moves (168/ADR-004). 182/ADR-001: 38 -> 39 adds renumber.mjs, the new CLI face for moving one existing identity to a vacant number; it is a separate operation from archive and insertion. 209/02 adds the lazy board publication command for successful refinement or recovery. 209/03: 40 -> 41 adds board-resync.mjs, the one owner of work:resync-board, the operator's verified recovery from a board conflict (ADR-003); it is a separate operation from publication. 209/04: 41 -> 42 adds board-access.mjs, the one owner of work:board-access, the read-only probe a daemon preflight runs in the daemon's own environment (ADR-004). 215: 42 -> 43 adds auto-approve.mjs, the one owner of work:auto-approve, the writer of the per-person work.loop.autoApprove opt-in; a separate operation from init-config, which writes the operator profile. 219/02: 43 -> 44 adds board-publish-stream.mjs, the one owner of work:publish-stream, publishing an existing stream through the journal (219/ADR-005); a separate operation from refine-close publication. 219/05: 44 -> 45 adds board-init.mjs, the one owner of work:board-init, installing a board template and handing its setup the terminal (219/ADR-006); a separate operation from publication and the access probe. 219/06: 45 -> 46 adds board-documents.mjs, the one owner of work:board-pull and work:board-push, moving an item's documents between wiki/work and a board that holds them (219/ADR-007); a separate operation from publication and resync. No allowance."}),
  Object.freeze({ directory: "packages/work/src/store", counts: "direct-children", ceiling: 14, allowance: 0,
    why: "208 owns the file provider and store selection. 209 adds the board store and definition, its packaged schema, local links, publication recovery and placement coordination. 209/03: 10 -> 11 for board-conflicts.mjs, the one owner of the conflict latch, the change-feed poll and the verified resync (ADR-003), a separate subject from publication that 209/05 reads by name. 219/02: 11 -> 12 for board-migration.mjs, the one owner of whole-stream publication (219/ADR-005): its plan order, dry run and unrepresentable report, a separate subject from one item's refine-close publication. 219/05: 12 -> 13 for board-templates.mjs, the one owner of board templates (219/ADR-006): listing, resolving and installing one, and writing back the values its setup chose. 219/06: 13 -> 14 for board-documents.mjs, the one door for a board that holds the documents (219/ADR-007): the board-held set, each document's base, the line merge and the document conflict, a separate subject from tracked-value publication. Extend the owning module for changes to these operations." }),
  Object.freeze({"directory":"packages/work/src/doctor","counts":"direct-children","ceiling":14,"allowance":0,"why":"142 Plan 06: this actual workspace source layer replaces compatibility locations. The ceiling equals its delivered file count, with no allowance; growth must state its ownership. 134/04: 10 -> 11 for examples.mjs, the tenth doctor lane (a story's example map judged against the answers a person gave), owned by the doctor family like the diagrams lane before it. 135/01: 11 -> 10, the examples lane moved to @aof/specification-by-example as doctor-lane.mjs (135/ADR-001); core appends it through the engine's extensionGroups seam, so the freed slot is not headroom. 148/04: 10 -> 11 for lesson-meta.mjs, the archived lesson-meta lane (an archived retrospective whose lesson meta line is outside the memory vocabulary, 148/ADR-007), owned by the doctor family like the depends lane before it. 153/03: 11 -> 12 for memory-effectiveness.mjs, the memory-effectiveness lane (a recurring lesson, and an unpromoted lesson aged past the operator-chosen count of later accepted milestones, 153/ADR-003), owned by the doctor family like the lesson-meta lane before it. 164/03: 12 -> 13 for sync.mjs, the sync lane (what is owed to the global store, why it fails, and how far behind this workspace is; 164/ADR-006, Q1), a pure lane over facts the command edge reads, owned by the doctor family like the memory-effectiveness lane before it. diagrams package: 13 -> 12, the diagrams lane (diagrams.mjs) moved to @aof/diagrams as doctor-lane.mjs and reaches the spine by injection; a ceiling that shrinks with the tree is the ratchet working, never headroom. 167/00: 13 -> 14 for daemon-cost.mjs, the daemon-cost lane (a daemon over its CPU budget naming its top cause and workspace, and a daemon that stopped reporting; 167/ADR-001), a pure lane over the cost snapshots the command edge reads, owned by the doctor family like the sync lane before it and a distinct subject from it: sync reports what the store is owed, this lane what the daemon costs. 213/01 adds the decision register lane (ADR-002)."}),
  Object.freeze({"directory":"packages/core/src","counts":"root-mjs","ceiling":32,"allowance":0,"why":"Chore 207 raises 31 -> 32 for methodology.mjs, the one core module that names the methodology package (`@aof/acd`) whose assets are the bundle and whose descriptor core's own appends (FF-20701); it is the methodology twin of integrations.mjs and practices.mjs, kept apart because a methodology is neither switched by `work.integrations` nor gated by a practice's keys. 179/02 raises 29 -> 30 for practices.mjs, the one core module that names a practice package whose bundle fragment the descriptor appends (179/ADR-004 §4); it is the practices twin of integrations.mjs, kept apart so FF-16901 still reserves that registry for integrations. 183/ADR-001 adds exactly one module for the global issue store or its command adapter, with zero allowance. 142 Plan 06: this actual workspace source layer replaces compatibility locations. 154/04 raises 27 -> 28 for codex-settings.mjs, the single owner of lossless shared-file merging and recovery intent consumed by the existing apply planner. Further ownership cases extend this module; the ceiling equals the delivered count with zero allowance. 142 Plan 06: this actual workspace source layer replaces compatibility locations. 154/04 raises 27 -> 28 for codex-settings.mjs, the single owner of lossless shared-file merging and recovery intent consumed by the existing apply planner. 169/01 raises 28 -> 29 for integrations.mjs, the integration registry 169/ADR-003 names as the ONE core module allowed to import an integration package (FF-16901): it is read by the bundle loader, the render gate and the command assembly alike, so it sits beside them at the root rather than under any one of them. Further ownership cases extend this module; the ceiling equals the delivered count with zero allowance."}),
  Object.freeze({"directory":"packages/core/src/application","counts":"direct-children","ceiling":15,"allowance":0,"why":"142 Plan 06: this actual workspace source layer replaces compatibility locations. The ceiling equals its delivered file count, with no allowance; growth must state its ownership."}),
  Object.freeze({"directory":"packages/core/src/application/bindings","counts":"direct-children","ceiling":38,"allowance":0,"why":"142 Plan 06: this actual workspace source layer replaces compatibility locations. The ceiling equals its delivered file count, with no allowance; growth must state its ownership. 179/04: 37 -> 38 for code-relations.mjs, the code readers' driver-free relations port (179/ADR-004): test selection, derivation and seam liveness are handed it so the audit family reaches no graphify process (59/FF-5904). 179/01: 36 -> 37 for knowledge-engine.mjs, the core home of the knowledge-engine port (179/ADR-001) where faces compose it over the backends they hold; it sits beside graphify.mjs, the other knowledge-owned composition at this level."}),
  Object.freeze({"directory":"packages/core/src/application/bindings/commands","counts":"direct-children","ceiling":63,"allowance":0,"why":"142 Plan 06: this actual workspace source layer replaces compatibility locations. The ceiling equals its delivered file count, with no allowance; growth must state its ownership. 168/01 raises 62 -> 63 for prototype.mjs, the core binding that composes work:prototype from the one mint, exact resolution and the item-status seam. Chore 175 lowered it to 61: notion-associate.mjs and notion-sync-work.mjs left for the Notion package's contribution. 182/ADR-001: 63 -> 64 adds the renumber composition binding for stream effects and the registered memory command. Core owns this cross-package wiring. 215: 62 -> 63 adds auto-approve.mjs, the core binding that composes work:auto-approve from the local file's write path, the gitignore keeper and claude-trust's repository root. No allowance."}),
  Object.freeze({"directory":"packages/core/src/application/bindings/commands/mesh","counts":"direct-children","ceiling":17,"allowance":0,"why":"142 Plan 06: this actual workspace source layer replaces compatibility locations. The ceiling equals its delivered file count, with no allowance; growth must state its ownership."}),
  Object.freeze({"directory":"packages/core/src/application/bindings/effects","counts":"direct-children","ceiling":11,"allowance":0,"why":"142 Plan 06: this actual workspace source layer replaces compatibility locations. The ceiling equals its delivered file count, with no allowance; growth must state its ownership."}),
  Object.freeze({"directory":"packages/core/src/application/bindings/mesh","counts":"direct-children","ceiling":24,"allowance":0,"why":"142 Plan 06: this actual workspace source layer replaces compatibility locations. The ceiling equals its delivered file count, with no allowance; growth must state its ownership."}),
  Object.freeze({"directory":"packages/core/src/application/bindings/work","counts":"direct-children","ceiling":15,"allowance":0,"why":"142 Plan 06: this actual workspace source layer replaces compatibility locations. The ceiling equals its delivered file count, with no allowance; growth must state its ownership. 134/04: 14 -> 15 for doctor-examples.mjs, the examples lane's core binding, one per injected lane as doctor-diagrams.mjs is. 192/03 (192/ADR-006): 15 -> 16 for doctor-practices.mjs, the practice-render lane's core binding, one per injected lane as doctor-examples.mjs is. 210/04 (210/ADR-008): 16 -> 15 removes test-select.mjs, the selector's binding."}),
  Object.freeze({"directory":"packages/core/src/work","counts":"direct-children","ceiling":11,"allowance":0,"why":"192/00 (192/ADR-001 §6): 10 -> 11 for `bundle-compose.mjs`, the one pure module that holds the slot grammar, decides which practices are on and composes a text; it reads no file, so it cannot live in the loader. 142 Plan 06: this actual workspace source layer replaces compatibility locations. The ceiling equals its delivered file count, with no allowance; growth must state its ownership."}),

  
  

  
  
  
  
  
  
  Object.freeze({
    directory: "test",
    counts: "test-suites",
    ceiling: 0,
    allowance: 0,
    why: "ITEM 63's first layer. A new suite belongs in a SUBJECT directory under `test/`, which is story 119/03's partition and which lowers this row; adding one here instead is the growth that made 591 flat siblings and a 5,142-line registry. The rule counts `*.test.mjs` direct children, so `test/installer-shell.mjs` — a harness, not a suite — is outside it.",
  }),
  Object.freeze({
    directory: "test/arch",
    counts: "direct-children",
    ceiling: 0,
    allowance: 0,
    why: "ITEM 63's larger and faster half: 433 when this milestone's contract was authored, 436 after 119/00's three controls, 438 with 119/01's two, and 439 with 119/02's one (FF-11908), by ADR-009's rule that a ceiling counts the files landing with it. Note what this row is doing to its own milestone: every story here pays a sibling to buy a control, which is the cost ADR-009's consequences record rather than count as neutral. A control is a file this tree needs; a control in a SUBJECT directory is one it can still find, which is story 119/03's partition and lowers this row.",
  }),
  
  
  Object.freeze({
    directory: "packages/acd/assets",
    counts: "direct-children",
    ceiling: 4,
    allowance: 0,
    why: "THE ENTRY THAT STATES WHICH CHILDREN IT COUNTS, because this is the one budgeted layer with subdirectories: it counts its four DIRECT children and none of the six subdirectories' members, which are prose assets rather than modules (TECH_DEBT item 79's subject, and explicitly not this milestone's). A fifth direct child here is a new bundle-layer module and a decision.",
  }),
  
  
  Object.freeze({
    directory: "test/integration/features",
    counts: "direct-children",
    ceiling: 15,
    allowance: 0,
    why: "the integration feature files — the contracts the steps satisfy, one per scenario set. EXEMPT until story 128 on the claim that it held eight, and leg 6 is what turned that claim into this row: `work-memory.feature` (task 00's last scenario names it; the integration README's ritual is that a migrated verb lands WITH its feature) is the ninth, over FLAT_LAYER_THRESHOLD, and an exemption that has stopped being true owes a row rather than a wider list. The next feature here should be a scenario on the feature that owns the verb family it concerns — `command-spine.feature` is the contract every routed verb inherits and most migrations need only a scenario there — and a genuinely new feature is a new steps module too (the runner's convention), so both rows move together. 9 -> 10 is milestone 153 story 01 adding `memory-recall-ledger.feature`: the 14 scenarios of the story's two task features bound to the real CLI (`aof work memory record-recall`). It is a genuinely new feature and not a scenario on `work-memory.feature`, for a stated reason: that file is task 00 of story 128 and a sibling test pins it at exactly three scenarios, one per row of its task, so the recall ledger's scenarios — which need their own fixtures (a ledger on a milestone, a story and a backlog spike) — live beside it, and the runner's convention makes the steps module move with it (see the steps row). 10 -> 11 is milestone 153 story 02 adding `memory-lesson-recurrence.feature`: the 9 scenarios of the story's two task features bound to the real CLI (`aof work validate` for the forward-metadata hold, `aof work memory ingest|recall|recurrence`). A genuinely new feature, not a scenario on `work-memory.feature` (pinned at exactly three scenarios) or `memory-recall-ledger.feature` (the ledger's write side), and the steps module moves with it. 11 -> 12 is milestone 153 story 03 adding `memory-effectiveness.feature`: the scenarios of the story's two task features bound to the real CLI (`aof work memory status --lessons`, `aof work doctor`). A genuinely new feature, not a scenario on `memory-recall-ledger.feature` (the ledger's write side) or `memory-lesson-recurrence.feature` (the forward metadata), and the steps module moves with it. 12 -> 13 is milestone 153 story 05 adding `memory-tune-prompt.feature`: the 16 scenarios of the story's two task features bound to the real CLI (`aof work tune`) over a fixture stream that clears tune's own corpus floors. A genuinely new feature, not a scenario on `memory-effectiveness.feature` (which reads `memory status` and `work doctor`) — `work tune` is a different verb with its own fixture — and the steps module moves with it. 13 -> 14 is milestone 157 story 01 adding `memory-episodic-records.feature`: the 37 scenarios (outline rows expanded) of the story's two task features bound to the real CLI (`aof work memory ingest|recall|status` on both backends). A genuinely new feature, not a scenario on `memory-recall-ledger.feature` (which WRITES the ledger this one indexes) or `memory-effectiveness.feature` (status over lessons) — its subject is a new source set with its own fixtures — and the steps module moves with it. 14 -> 15 is milestone 159 story 01 adding `memory-auto-source.feature`: the real-CLI contract for the opt-in `memory.sources` key. It is a genuinely new feature and not a scenario on an existing one, because no existing feature owns a config-gated external source; its steps module moves with it (see the steps row).",
  }),
  Object.freeze({
    directory: "test/integration/steps",
    counts: "direct-children",
    ceiling: 16,
    allowance: 0,
    why: "the integration step definitions — the one layer under `test/integration/` that grows a file per FEATURE rather than per subject, which is the shape this whole table meters. A tenth belongs beside the steps it shares a subject with. 9 -> 10 is story 128 adding `work-memory.steps.mjs`, and it is the tenth this row was written against, so the choice is STATED: the runner resolves a feature's steps BY CONVENTION from its basename (`features/<name>.feature` ↔ `steps/<name>.steps.mjs`, `test/integration/cli.mjs`), with one hard-coded legacy exception, so a feature file cannot share a steps module without a second exception in the runner — and the migrated verb owes its feature (task 00's last scenario names it). The module carries the common grammar and nothing of its own, which is what makes it a candidate for the fold this row wants: when the runner learns to resolve a feature onto a shared subject module, this file goes. 10 -> 11 is milestone 153 story 01 adding `memory-recall-ledger.steps.mjs`, the module the runner resolves BY CONVENTION for `memory-recall-ledger.feature` (the features row states why that feature is its own). Unlike `work-memory.steps.mjs` this one carries steps of its own — ledger fixtures, a concurrent pair of real processes, the effects-journal read — because the recall ledger is read back from the item's own FEEDBACK.ndjson rather than from stdout. 11 -> 12 is milestone 153 story 02 adding `memory-lesson-recurrence.steps.mjs`, the module the runner resolves BY CONVENTION for `memory-lesson-recurrence.feature`. Its steps are its own — fixture streams carrying the calibration fixture's lesson texts, a retrospective with a `promotionFrom` watermark, a source-tree snapshot — because the decision is read back from stdout and from the stream's files. 12 -> 13 is milestone 153 story 03 adding `memory-effectiveness.steps.mjs`, the module the runner resolves BY CONVENTION for `memory-effectiveness.feature`. Its steps are its own — ledgers and retrospectives written beside accepted milestones, status and doctor read back as JSON — because the evidence is the stream's files and the answer is a parsed report. 13 -> 14 is milestone 153 story 05 adding `memory-tune-prompt.steps.mjs`, the module the runner resolves BY CONVENTION for `memory-tune-prompt.feature`. Its steps are its own — a floor-clearing work stream, ledgers and retrospectives beside it, a junction that leaves the repository, and the parsed tune report — because the answer is read from the report and from the project's bytes before and after. 14 -> 15 is milestone 157 story 01 adding `memory-episodic-records.steps.mjs`, the module the runner resolves BY CONVENTION for `memory-episodic-records.feature`. Its steps are its own — Findings registers, FEEDBACK ledgers, run records and observability snapshots laid out as their writers lay them, a CLI run on a PATH without the graphify binary, a junction out of the tree, and the application's own source resolver — because the answer is read from the store and resolved against the stream. 15 -> 16 is milestone 159 story 01 adding `memory-auto-source.steps.mjs`, the module the runner resolves BY CONVENTION for `memory-auto-source.feature`.",
  }),
  Object.freeze({
    directory: "test/support",
    counts: "direct-children",
    ceiling: 48,
    allowance: 0,
    why: "THE LARGEST UNENTERED LAYER the contract names — 66 files when it was measured, 68 after 119/00 added `census-carrier-plants.mjs` and `module-family.mjs`. A shared helper is exactly the file everybody adds and nobody groups, and it is inside the tree item 63 governs; a 69th belongs in a subject directory under `test/support/` rather than beside the other 68. 142/09 moved owned suites out to their workspace (68 -> 66); a ceiling that shrinks with the tree is the ratchet working, never headroom. 142/09 moved the UI test harnesses and their suites out to apps/ui/test (66 -> 48); a ceiling that shrinks with the tree is the ratchet working, never headroom.",
  }),
  Object.freeze({
    directory: "test/arch/assignment",
    counts: "direct-children",
    ceiling: 29,
    allowance: 0,
    why: "created by 119/03's own diff and budgeted in it: the 28 arch controls of this subject plus the index that names them. ITEM 63's layer had 591 and 439 flat siblings because no row existed to make anybody choose; a subject directory born unmetered would rebuild that one level down, which is the blind spot ADR-009 leg 2 exists to close. The next file here should be a case on an existing assignment suite — the lifecycle is one subject and its edges (admission, reclaim, withdrawal, worktree) already have homes here — and if it is genuinely a new subject, that is a new row and a new directory, stated rather than drifted into.",
  }),
  Object.freeze({
    directory: "test/arch/audit",
    counts: "direct-children",
    ceiling: 18,
    allowance: 0,
    why: "created by 119/03's own diff and budgeted in it: the 17 arch controls of this subject plus the index that names them. ITEM 63's layer had 591 and 439 flat siblings because no row existed to make anybody choose; a subject directory born unmetered would rebuild that one level down, which is the blind spot ADR-009 leg 2 exists to close. The next file here should be a lane on an existing audit suite; the census, the instrument sweep and the control-derives guard are three files and a fourth audit *subject* is rare — and if it is genuinely a new subject, that is a new row and a new directory, stated rather than drifted into.",
  }),
  Object.freeze({
    directory: "test/arch/bundle",
    counts: "direct-children",
    ceiling: 24,
    allowance: 0,
    why: "created by 119/03's own diff and budgeted in it: the 23 arch controls of this subject plus the index that names them. ITEM 63's layer had 591 and 439 flat siblings because no row existed to make anybody choose; a subject directory born unmetered would rebuild that one level down, which is the blind spot ADR-009 leg 2 exists to close. The next file here should be a case on the suite that owns the artefact it concerns — the manifest, the installer, the adapters and the hooks each already have one — and if it is genuinely a new subject, that is a new row and a new directory, stated rather than drifted into. This row is also held from BELOW by 124/02's FF-12405 leg 10, which freezes the parity controls here at 23 with a ceiling that may only fall — so a new control of another subject that happens to concern a shipped artefact goes to its subject's directory, never here (story 125 first placed two here, and moved them).",
  }),
  Object.freeze({
    directory: "test/arch/command",
    counts: "direct-children",
    ceiling: 32,
    allowance: 0,
    why: "179/03: 30 -> 31 for `acd-teach-vocabulary-one-home.test.mjs`, FF-17903, the declared control that the teaching pedagogy has one home: every `@aof/learning/vocabulary` entry appears in `teach.md`, and no other bundle asset spells `Forming` or `Dislodging`. ADR-006's fitness table named test/arch/bundle, but FF-12405 leg 10 holds that directory at a ceiling that may only fall, so it lands here beside its milestone twin FF-17902; its subject is a command prompt pinned to a package's data, with its own red probes. 179/01: 29 -> 30 for `acd-learning-package-one-way.test.mjs`, FF-17902, the declared control that dependencies run one way between `@aof/learning` and the build door: `@aof/work` never imports, lists or spells the practice, and core names it in two modules only. Its subject is the command assembly's composition of an operator-led mode, the twin of FF-13501 for specification by example, with its own red probes. 179/00: 28 -> 29 for `acd-continue-builds-only.test.mjs`, FF-17901, the declared control that the build prompt carries no operator-led mode (`<manual_mode>` or a `guided:` outcome) in `continue.md` or its Codex sections; its subject is a command prompt's scope, a layer rule rather than a case on one command's suite, and it is red on reinjection with its own probes. 178/01: 28 -> 29 for `acd-memory-alias-one-implementation.test.mjs`, FF-17801, the declared control that `aof work memory` is the `memory` command at a second route and shares its functions; its subject is the route table and the command registry, as `acd-work-memory-routed` beside it, and its red probe runs the exported check over a planted registry, which a case on the memory suite could not export. 169/01: 27 -> 28 for `acd-integration-registry-one-home.test.mjs`, FF-16901, the declared control that only the integration registry names an integration package and that Hyperagent's verbs reach the command list through it; its subject is the command assembly's registry, and it is not filed under test/arch/bundle because FF-12405 leg 10 holds that directory's controls at a ceiling that may only fall. 161/01: 26 -> 27 for `acd-wiki-citation-resolver.test.mjs`, FF-16101, a declared control with its own subject (the wiki probe must resolve through the shared resolver and be called by the doctor command edge) and its own red probes; folding it into `acd-cited-path-resolves.test.mjs` would merge two declared controls and their probes under one file. 154/05: 25 -> 26 for the native procedure layer reference control across both runtime mappings; this is a layer, not one new command, with zero allowance. created by 119/03's own diff and budgeted in it: the 22 arch controls of this subject plus the index that names them. ITEM 63's layer had 591 and 439 flat siblings because no row existed to make anybody choose; a subject directory born unmetered would rebuild that one level down, which is the blind spot ADR-009 leg 2 exists to close. The next file here should be a case on the suite for the command's own family; a new file here should mean a new command LAYER, not a new command — and if it is genuinely a new subject, that is a new row and a new directory, stated rather than drifted into. 23 -> 24 is story 128 adding `acd-work-memory-routed.test.mjs`, and it is what this row says a new file here should mean: a new command LAYER. `packages/core/src/commands/work/` is founded by that story (its own row above), and this control is the structural half of the founding — the ladder door closed behind the migrated verb, the help tail, the four frozen lists that moved, the printer ratchet that fell, and 125's README control gone green — none of which is a case on any one command's existing suite. 24 -> 25 is story 125 adding `acd-readme-names-what-ships.test.mjs`, first placed under `test/arch/bundle/` and moved here before it landed: the README may not name a command that does not resolve, and the resolver is `deriveRouteTable` — a control on the route table is a control of this subject. Under `bundle`, 124/02's FF-12405 leg 10 holds the parity controls at 23 with a ceiling that may only fall; that freeze was never about a README control, and the answer to it is the right directory rather than a raised ceiling.",
  }),
  Object.freeze({
    directory: "test/arch/grade",
    counts: "direct-children",
    ceiling: 24,
    allowance: 0,
    why: "created by 119/03's own diff and budgeted in it: the 23 arch controls of this subject plus the index that names them. ITEM 63's layer had 591 and 439 flat siblings because no row existed to make anybody choose; a subject directory born unmetered would rebuild that one level down, which is the blind spot ADR-009 leg 2 exists to close. The next file here should be a case on the grade record, the rubric or the acceptance-horizon suite; the evidence rules are one subject and adding a file splits an argument across two — and if it is genuinely a new subject, that is a new row and a new directory, stated rather than drifted into.",
  }),
  Object.freeze({
    directory: "test/arch/graph",
    counts: "direct-children",
    ceiling: 20,
    allowance: 0,
    why: "179/04: 19 -> 20 for `acd-code-graph-one-reader.test.mjs`, FF-17904, the declared control that across packages/*/src only the allowed modules import the graph's three readers, with the retiring graphify memory backend named rather than globbed; its subject is the code graph. created by 119/03's own diff and budgeted in it: the 16 arch controls of this subject plus the index that names them. ITEM 63's layer had 591 and 439 flat siblings because no row existed to make anybody choose; a subject directory born unmetered would rebuild that one level down, which is the blind spot ADR-009 leg 2 exists to close. The next file here should be a case on the driver, the normalizer or the impact suite — the graph surface is three seams and its controls belong on them — and if it is genuinely a new subject, that is a new row and a new directory, stated rather than drifted into. 17 -> 19 is story 174 adding the two controls its ADRs declared for the graph surface's fifth seam — the share through the project's own remote: FF-17401 (`acd-graph-share-code-graph-only`, only the codebase graph rides the ref transport) and FF-17402 (`acd-graph-share-never-forces`) — controls on a seam that did not exist, not cases any existing control could hold.",
  }),
  Object.freeze({
    directory: "test/arch/loop",
    counts: "direct-children",
    ceiling: 70,
    allowance: 0,
    why: "created by 119/03's own diff and budgeted in it: the 49 arch controls of this subject plus the index that names them. ITEM 63's layer had 591 and 439 flat siblings because no row existed to make anybody choose; a subject directory born unmetered would rebuild that one level down, which is the blind spot ADR-009 leg 2 exists to close. The next file here should be a case on the loop registry, the record or the ladder suite; this is the largest subject in the tree and a new file here needs to name which of those it is not — and if it is genuinely a new subject, that is a new row and a new directory, stated rather than drifted into. 50 -> 51 is milestone 124 story 01 adding `acd-cap-exhaustion-returns-to-the-plan.test.mjs` (FF-12404), and it names which of the three this row asks for: the LADDER suite — the cycle-cap decision that ends a range, moved out of the shell into the engine the ladder already consults. A control on an existing subject of this directory rather than a new one. 51 -> 53 is milestone 126 story 00 adding `acd-clock-counts-attempts.test.mjs` (FF-12601) and `acd-loop-narrates-in-flight.test.mjs` (FF-12602), and both name which of the three this row asks for: the LADDER suite, twice. FF-12601 is the bound that ENDS a range — `scheduleToClose` measured over the attempt series the ladder already retries, rather than over a wall clock that keeps running while nothing does. FF-12602 is that same ladder REPORTING itself while it is still running, through the one printer it already owns. Neither touches the loop registry or the record, so neither is a new subject. They arrive together because the story is one story: the clock and the narration land in the same two files, and the second could never wave before the first. 53 -> 54 is milestone 126 story 02 adding `acd-declaration-predicate-is-composed.test.mjs` (FF-12604), and it names which of the three this row asks for: the LADDER suite — one pure decider says which declarations should be running on this node now, composing verdicts the run store owns and naming none of them. A control on an existing subject of this directory, not a new one. 54 -> 55 is story 125 adding `acd-site-is-projected-not-copied.test.mjs`, first placed under `test/arch/bundle/` and moved here before it landed, and it names which of the three: the RECORD — the loop document is the registry's committed projection, and this is the placement control on its readership (the site builder reaches `loopDocumentPath` from outside the `packages/core/src/` walk `acd-loop-document-current` asserts over, spells no basename, and nothing under `docs/` is a copy of the document). It shares its predicate with the reader-set control it now sits beside; `bundle` was the wrong home, and 124/02's FF-12405 leg 10 (a ceiling that may only fall) is what said so. 55 -> 59 is milestone 129 story 05 adding the four files its register declares — `acd-loop-concurrency-single-home.test.mjs` (FF-12901), `acd-loop-family-boundary.test.mjs` (FF-12902, FF-12906), `acd-lane-records-and-the-declaration.test.mjs` (FF-12903, FF-12907) and `acd-lane-grade-is-lane-scoped.test.mjs` (FF-12905) — and every one names which of the three this row asks for: the LADDER, four times. The wave tick is the ladder run in worktree lanes (129/ADR-008), and these are the controls on where its grade is taken, whose record a lane writes, what declaration it rides and what the family may reach; the seventh control, FF-12904, is an extension of `test/arch/grade/acd-gate-propagation-never-discards` and moves no row. Exactly the four, by the story's own count, so the delta is asserted and never the literal. 59 -> 62 is milestone 130 story 05 adding the three files its register declares — `acd-loop-stop-request-single-home.test.mjs` (FF-13001, FF-13003), `acd-loop-stop-settles-the-run.test.mjs` (FF-13002, FF-13004) and `acd-loop-stop-reaches-every-face.test.mjs` (FF-13005, FF-13006, FF-13007's node leg) — and every one names which of the three this row asks for. The RECORD, twice: the stop request is one file under the aof home keyed by the loop's id (130/ADR-001), the verb that writes it is a probe-shaped write through one core (ADR-002), and the loop's presence entry is the record every face reads — carried additively by the same pass as `activeRuns`, rendered as a local-only button that reaches one route, spawned by the desktop from an argv formed in core (ADR-004 §3, ADR-005). The LADDER, once: what the shell does after a drive returns under an interrupt — settle first, always, so a cancelled session settles `cancelled` and no `running` row is leaked (ADR-003) — and what the declarations engine answers for a loop the operator stopped (ADR-004 §4). Exactly the three, by the story's own count: the register wrote `55 -> 58` on 2026-09-13, before 129/05's four landed, and the DELTA is the invariant it states, never the literal. 62 -> 65 is milestone 131 story 06 adding the three files its register declares — `acd-loop-ask-single-home.test.mjs` (FF-13101, FF-13102, FF-13103), `acd-loop-ask-waits-in-place.test.mjs` (FF-13104, FF-13105) and `acd-loop-ask-reaches-every-face.test.mjs` (FF-13106 to FF-13109) — and every one names which of the three this row asks for. The RECORD, twice: the ask a waiting session leaves is one file under the aof home keyed by its run, read off the transcript by one reader, and carried on the run record as `asks` without making the run reclaimable or charging the wait (131/ADR-001 §4, ADR-002, ADR-003); and the notifier, the one zero-import form and the guarded answer route are how every face reads and writes that record (ADR-005, ADR-006). The LADDER, once: what the loop does with a drive that stopped to ask — the answer resumes the same session as a command, and a waiting lane holds its slot and parks at the bound while the wave builds on (ADR-001, ADR-004). Exactly the three, by the story's own count, measured as the delta over the 62 this row read when the story was built. 65 -> 66 is milestone 131 story 10 founding `acd-loop-ask-answered-from-discord.test.mjs` (FF-13111, FF-13112; story 11 appends FF-13113 to it) — the RECORD once more: a Discord reply is one more face that writes the ask, through one gateway connection and one allowlisted `work:answer` (ADR-008). One file, by the register's own count. 66 -> 67 is milestone 160 story 00 adding `acd-loop-git-reads-once-per-step.test.mjs` (FF-16001), and it names which of the three this row asks for: the LADDER — the git port a wave step reads through, memoised once per step, and the call ceiling one lane cycle stays under (160/ADR-001). A control on the wave tick the ladder already runs in lanes, not a new subject. One file. 213/00 adds FF-21301 for cascade option routing across the engine and both drive transports (ADR-001). 213 adds separate controls for ordinary launch compatibility (FF-21303) and the source of the autonomous flag (FF-21304).",
  }),
  Object.freeze({
    directory: "test/arch/memory",
    counts: "direct-children",
    ceiling: 34,
    allowance: 0,
    why: "201/01: 33 -> 34 for `acd-recall-pick-launch.test.mjs`, FF-20103, at the path 201's fitness table declares: the pick's `claude` launch has one builder that never passes --bare or a permission bypass and always the no-tools and no-session flags, one spawn with no shell, a temp working directory and a scrubbed environment (201/ADR-004 §2–§4). FF-20104 and FF-20105 are cases on the two memory-configuration controls already here. 201/00: 31 -> 33 for `acd-recall-pick-single-home.test.mjs`, FF-20101, the control that the recall pick's sizes, promoted-lesson filter, request and answer reader are spelt only in the contract leaf and that no ranker, port or backend imports it or reads a block option, and `acd-recall-pick-is-injected.test.mjs`, FF-20102, the control that the leaf, the seam and its door import no child_process and nothing from @aof/execution (201/ADR-002); both at the paths 201's fitness table declares, on this directory's subject, the memory seam's recall, and their red probes are different edits (a leaked spelling; a spawn). 180/01: 29 -> 31 for `acd-memory-config-one-reader.test.mjs`, FF-18001, the control that only memory-config.mjs reads the memory node's keys and imports no index, backend or transport, and `acd-memory-node-schema.test.mjs`, FF-18002, the control that the schema's memory vocabularies are the code's and that no key configures egress (180/ADR-001..005); both subjects are the memory configuration. 179/01: 28 -> 29 for `acd-knowledge-engine-port.test.mjs`, FF-17901, the declared control that the knowledge-engine port answers exactly four verbs and refuses a misdeclared backend at construction; its subject is the memory engine. 178/03: 27 -> 28 for `acd-record-origin-resolves.test.mjs`, FF-17803, the declared control that every origin path in an index built over the live stream names an existing file inside the project root; its subject is the memory index. 178/02: 26 -> 27 for `acd-assets-spell-aof-memory.test.mjs`, FF-17802, the declared control that no shipped asset spells the alias `aof work memory`. ARCHITECTURE placed it under test/arch/bundle, but FF-12405 leg 10 freezes that directory's controls at 23 and its row sends a control of another subject here: the subject is memory's face, read beside the learning-edge control that parses the same invocations. created by 119/03's own diff and budgeted in it: the 18 arch controls of this subject plus the index that names them. ITEM 63's layer had 591 and 439 flat siblings because no row existed to make anybody choose; a subject directory born unmetered would rebuild that one level down, which is the blind spot ADR-009 leg 2 exists to close. The next file here should be a case on the recall, the digest or the index suite — the memory backend is one seam behind three faces and the faces already have files — and if it is genuinely a new subject, that is a new row and a new directory, stated rather than drifted into. 19 -> 20 is milestone 124 story 02 adding `acd-learning-edge-reaches-every-cut.test.mjs` (FF-12405), and it is a control on this subject rather than a new one: the learning edge — which commands recall accumulated lessons, and whether the form they spell exists in the memory module's own parse surface. This directory already holds the controls over the memory index and its recall; this is the one that asks the same question of the CUT-MAKING commands, which is a case on an existing subject rather than a new subject needing its own row. 20 -> 22 is milestone 148: 148/01's acd-memory-retrieval-eval.test.mjs (FF-14801, the ranking held by a fixed eval over the live corpus) and 148/05's acd-memory-layer-map-total.test.mjs (FF-14803, every record type has a layer and status accounts for every record) — two controls on this subject whose red probes are different edits to different files. 22 -> 23 is milestone 153 story 01 adding `acd-recall-ledger-consumers.test.mjs` (FF-15301): a control on this directory's existing subject — the memory seam's agent-facing surface — for the one change that seam now makes to a ledger it does not own. A completed recall is a third row kind in the work-owned feedback ledger, and the control holds that every consumer of that ledger is moved together: a mixed ledger keeps the raw denominator, a reader added later must be classified, and replay cannot double-count. It carries its own negative probe, so it is the recall suite's counterpart for the write side rather than a new subject. 23 -> 24 is milestone 153 story 02 adding `acd-memory-recurrence-calibration.test.mjs` (FF-15302): a control on this directory's existing subject — the memory seam's agent-facing surface — for the one decision it now makes that retrieval cannot: whether a new lesson repeats an earlier one. It holds the labelled fixture whole, recomputes the confusion matrix from the shipped matcher (the named junction pair detected, zero false positives on both the training and the held-out split), carries three red probes (a weakened threshold, an equality comparator, a cruder similarity), and holds that the matcher and retrieval share no code. Its data lives in the new `fixtures/` subdirectory (one file), so the labelled evidence is not a sibling suite. 24 -> 25 is milestone 157 story 01 adding `acd-episodic-source-provenance.test.mjs`, FF-15701 at the path 157's ARCHITECTURE fitness table declares: both backends derive one episodic identity set, every primary and stall locator resolves and none leaves the work tree, and rebuilding changes no source. A new control rather than rows on `acd-memory-derived-index.test.mjs`, which this story extends with the JSON locator forms but whose subject is one backend's derived-index invariant; this one compares backends and holds the resolver's refusal. 25 -> 26 is milestone 159 story 01 adding `acd-auto-memory-source.test.mjs` (FF-15901..03): a control on this subject rather than a new one, because it meters the memory seam's three boundaries (no read while disabled, containment of the external locator, no external content to extraction or the mesh).",
  }),
  Object.freeze({
    directory: "test/arch/mesh",
    counts: "direct-children",
    ceiling: 56,
    allowance: 0,
    why: "created by 119/03's own diff and budgeted in it: the 46 arch controls of this subject plus the index that names them. ITEM 63's layer had 591 and 439 flat siblings because no row existed to make anybody choose; a subject directory born unmetered would rebuild that one level down, which is the blind spot ADR-009 leg 2 exists to close. The next file here should be a case on the suite for the mesh seam it concerns; the mesh subject is deep enough to have its own second level under test/, and an arch control should name which seam it guards — and if it is genuinely a new subject, that is a new row and a new directory, stated rather than drifted into. 47 -> 48 is milestone 126 story 02 adding `acd-declarations-ride-the-one-data-command.test.mjs` (FF-12605): the loop argv gets one zero-import home and the declarations answer rides `mesh status`, which 36/ADR-004 §2 makes the supervisor's ONE data command. A control on this directory's existing subject — what the mesh commands may and may not become — rather than a new one. 48 -> 49 is 126/04 adding `acd-autostart-is-one-injected-runner.test.mjs` (FF-12607): ONE control, on this directory's existing subject — what the mesh commands may and may not become — for the one mesh verb that now writes OUTSIDE aof entirely, into the login registry. Its BEHAVIOUR is driven over fakes in `test/mesh/desktop/`; what lands here are the absences a passing test cannot see, and the reason they need a sweep is exact: a direct spawnSync of `reg` added beside the injected runner leaves every behavioural test green while CI and an operator's machine reach the real hive. 49 -> 50 is 132/03 adding `acd-run-records-name-no-machine.test.mjs`: ONE control on this directory's existing subject — what the mesh may publish — the guard that no tracked `runs/<node>/` segment or run-record `node` key names a machine. It shipped in 132's accept commit without its row, and 133's gate raised the row with this reason (aof:verify 133). 50 -> 51 is 164/01's FF-16405 (acd-sync-covers-every-registered-workspace): the daemon tick runs the one sync pass over every registered workspace and no longer publishes its launch cwd, a control on the launcher seam this directory already guards. 51 -> 53 is 167/00's FF-16701 (acd-one-cost-meter: only the cost meter reads the process's CPU and event-loop clocks, and every daemon count site counts through it) and FF-16702 (acd-daemon-budget-one-home: the daemon budget is declared in the meter and nowhere else) — two controls on what the mesh daemons may become, whose red probes are different edits (a second clock reader; a re-declared budget number), on the subject this directory already guards. 53 -> 54 is 167/06's FF-16705 (acd-presence-reads-runs-from-the-store): no function on the presence tick's path walks an item's runs/ folder, and the two run events declare the publish-run reactor that fills the store the tick reads — a control on the launcher seam this directory already guards, whose red probe is a readRuns call re-added inside any helper on that path. 54 -> 55 is 167/07's FF-16706 (acd-one-work-tree-walker): discovery.mjs is the only work or mesh source that walks a tree recursively or watches one, and mesh serve is the only caller that arms the watches — a control on the daemon's tick cost this directory already guards, whose red probe is a recursive readdir planted in the launcher. 175/02 adds FF-17502 (`acd-desktop-layout-one-home`): the desktop app's names are spelled only in the layout module, across every package source and install-local. A control on the desktop verbs this directory already carries (FF-12607 is its sibling, and FF-17503 widens that file rather than adding one). RAISED 55 -> 56.",
  }),
  Object.freeze({
    directory: "test/arch/notion",
    counts: "direct-children",
    ceiling: 15,
    allowance: 0,
    why: "created by 119/03's own diff and budgeted in it: the 14 arch controls of this subject plus the index that names them. ITEM 63's layer had 591 and 439 flat siblings because no row existed to make anybody choose; a subject directory born unmetered would rebuild that one level down, which is the blind spot ADR-009 leg 2 exists to close. The next file here should be a case on the sync, the descriptor or the mapping suite — the vendor surface is deliberately narrow and its controls should stay on it — and if it is genuinely a new subject, that is a new row and a new directory, stated rather than drifted into.",
  }),
  Object.freeze({
    directory: "test/arch/planning",
    counts: "direct-children",
    ceiling: 40,
    allowance: 0,
    why: "165/03: 39 -> 40 for FF-16506 (acd-planning-cowork-install-unconfirmed), with zero allowance; FF-16505 extends acd-planning-install-commands rather than adding a file. 165/02: 38 -> 39 for FF-16504 (acd-cowork-planner-pinned), with zero allowance. 165/01: 36 -> 38 for FF-16502 (acd-cowork-skills-from-command-source) and FF-16503 (acd-cowork-package-deterministic), the Cowork plugin's two controls, with zero allowance. created by 119/03's own diff and budgeted in it: the 34 arch controls of this subject plus the index that names them. ITEM 63's layer had 591 and 439 flat siblings because no row existed to make anybody choose; a subject directory born unmetered would rebuild that one level down, which is the blind spot ADR-009 leg 2 exists to close. The next file here should be a case on the tune, proposal or headroom suite; the planning family is a pipeline and a new file should be a new STAGE, which is an ADR-level act — and if it is genuinely a new subject, that is a new row and a new directory, stated rather than drifted into. 35 -> 36 is 124/00 adding `acd-contract-set-has-one-home.test.mjs` (FF-12403), the control over the declared contract set having ONE home and `ready-wave` adopting its coverage predicate. A control on the declared-contract stage of the planning pipeline, which is the STAGE-shaped growth this row asks the next file to be.",
  }),
  Object.freeze({
    directory: "test/arch/run",
    counts: "direct-children",
    ceiling: 24,
    allowance: 0,
    why: "created by 119/03's own diff and budgeted in it: the 22 arch controls of this subject plus the index that names them. ITEM 63's layer had 591 and 439 flat siblings because no row existed to make anybody choose; a subject directory born unmetered would rebuild that one level down, which is the blind spot ADR-009 leg 2 exists to close. The next file here should be a case on the run-store, the lifecycle or the outcome suite — the run record is one shape and its controls belong beside the leg they constrain — and if it is genuinely a new subject, that is a new row and a new directory, stated rather than drifted into. 23 -> 24 is milestone 126 story 01 adding `acd-run-status-renders-the-record.test.mjs` (FF-12603), and it names which of the three this row asks for: the RUN RECORD's own shape — that the human face may now name every key the record holds while the machine document gains none, which is 53/ADR-004 narrowed in the open rather than worked around. A control on an existing subject of this directory, not a new one.",
  }),
  Object.freeze({
    directory: "test/arch/session",
    counts: "direct-children",
    ceiling: 40,
    allowance: 0,
    why: "119/03 established this session-control layer. 154/00 adds FF-15401: native protocol and transcript ownership stay behind the shared session boundary, an identity and attribution constraint across runtime adapters. The ceiling is the delivered 33 files with zero allowance. Further assertions on this boundary belong in that control; a different subject requires its own ownership decision and directory rather than an unreasoned sibling. 154/01 adds acd-runtime-choice-owner.test.mjs (FF-15402), the one-owner control for execution choices and resume provenance. Future ownership cases extend this control. 154/02 adds FF-15403, an executable permission refusal and actual-source bypass control. 154/08 FF-15406: native observation identity and unavailable measurements, a control on the session facts owned by ADR-007. 158: 36 -> 38, zero allowance, for the two controls declared by ADR-001/002: FF-15801 verifies delegated native reviewer selection and acknowledgement; FF-15802 bounds review lifecycle and settlement. They constrain the existing session authority and lifecycle subjects; additional cases extend these owners. FF-15403 retains the distinct client-side no-grant boundary. 162 adds FF-16201 (`acd-loop-terminal-ingress`): the loop drive's terminal ingress is loopback-only, token-gated, output-only and re-stamped — a session-transport control, so it lives with them. RAISED 38 -> 39. 191/00: 39 -> 40, zero allowance, for ONE file, `acd-launched-session-from-discord.test.mjs`, holding the three launched-session controls of milestone 191 as legs: FF-19101 (one handler serves both roles: the control hosts its own launched session through the worker's factory, and the router sends each frame to exactly one place), FF-19102 (Discord never types a shell) and FF-19103 (one start core). They constrain one subject, a session launched from Discord, so 191/01 and 191/02 extend this file rather than adding siblings.",
  }),
  Object.freeze({
    directory: "test/arch/store",
    counts: "direct-children",
    ceiling: 22,
    allowance: 0,
    why: "created by 119/03's own diff and budgeted in it: the 15 arch controls of this subject plus the index that names them. ITEM 63's layer had 591 and 439 flat siblings because no row existed to make anybody choose; a subject directory born unmetered would rebuild that one level down, which is the blind spot ADR-009 leg 2 exists to close. The next file here should be a case on the global-store, the cache or the lock suite — the durable stores are three and a fourth file here should mean a fourth store — and if it is genuinely a new subject, that is a new row and a new directory, stated rather than drifted into. 154/04: 17 -> 18 for FF-15404, the install lock ownership boundary across native Codex files and their recovery intent; this is the lock suite subject and further assertions extend this control, with zero allowance. 16 -> 17 is 126/05 adding `acd-sqlite-runtime-has-one-home.test.mjs` (FF-12608). The row said a fourth file here should mean a fourth STORE, and this is not one — it is a control over the RUNTIME the existing stores are built on, which is the subject this directory already guards from the other side (`acd-publish-on-mutate-ledgered`, `acd-shared-store-concurrency`). It is one file rather than two because its three claims are one rule read at three depths: the runtime has one import home, that home's filter is targeted and restored, and no blanket flag exists to make the home pointless. 18 -> 21 is 164/00's three controls over the global store's sync: FF-16401 (acd-local-change-single-predicate, one 'changed since observed' predicate), FF-16403 (acd-sync-rides-the-effects-journal, sync state lives only in the two existing stores) and FF-16404 (acd-store-never-writes-records, no stored row or doc is materialised onto a checkout). None is a fourth store: FF-16403 is precisely the control that there is not one. 21 -> 22 is 164/02's FF-16402 (acd-cache-answers-single-predicate): the stream view and doctor ask one 'does the cache answer' predicate, a control on the cache read surface this directory already guards.",
  }),
  Object.freeze({
    directory: "test/arch/testing",
    counts: "direct-children",
    ceiling: 15,
    allowance: 0,
    why: "created by 119/03's own diff and budgeted in it: the 9 arch controls of this subject plus the index that names them. ITEM 63's layer had 591 and 439 flat siblings because no row existed to make anybody choose; a subject directory born unmetered would rebuild that one level down, which is the blind spot ADR-009 leg 2 exists to close. The next file here should be a case on the registration, the selection or the budget suite; a control about the test tree that fits none of those is the rarest file in this repository and deserves the pause — and if it is genuinely a new subject, that is a new row and a new directory, stated rather than drifted into. 10 -> 11 is milestone 160 story 01 adding `acd-git-fake-parity.test.mjs` (FF-16002): the control that holds the loop suites' git model to real git verb by verb, and the classification rule that decides which cases run on it. It is a case on the registration-and-selection subject of this directory: which port a registered case runs under. One file. 11 -> 12 is milestone 190 story 00 adding `acd-test-record-one-writer.test.mjs` (FF-19001, FF-19004): the record `aof test` now leaves for every run has one writer and its content key one producer. It is a case on the selection subject — what stands in for a run of the selected suites — and a new file rather than a leg because neither existing control owns the record store; FF-19002 IS a leg, in `acd-test-command-reports-not-decides`, whose door census it extends. 12 -> 15 is milestone 203 story 00 adding the golden harness's three controls (FF-20301 `acd-golden-normaliser-closed`, FF-20302 `acd-golden-baselines-written-by-the-script`, FF-20303 `acd-golden-baselines-eol-pinned`), each named by 203's ARCHITECTURE at this path: they are controls over the test tree's own golden suite, which is this directory's subject. A fourth golden control is a case on one of these three.",
  }),
  Object.freeze({
    directory: "test/arch/ui",
    counts: "direct-children",
    ceiling: 40,
    allowance: 0,
    why: "created by 119/03's own diff and budgeted in it: the 32 arch controls of this subject plus the index that names them. ITEM 63's layer had 591 and 439 flat siblings because no row existed to make anybody choose; a subject directory born unmetered would rebuild that one level down, which is the blind spot ADR-009 leg 2 exists to close. The next file here should be a case on the surface it concerns — the board, the fleet, the home shell and the terminals each already carry one, and design conformance is its own — and if it is genuinely a new subject, that is a new row and a new directory, stated rather than drifted into. 33 -> 34 is 126/03 adding `acd-desktop-supervises-a-supplied-set.test.mjs` (FF-12606): ONE control, on the surface it concerns — the desktop supervisor, which already carries four here — asserting the absences `cargo test` cannot see, because `apps/desktop/Cargo.toml`'s workspace EXCLUDES `crates/app` and a Rust test written beside the spawning code would never run. It is one file rather than two because ADR-006 §8's spawn-roster half is NOT a new control: it is an EXTENSION of `acd-desktop-read-only-fleet.test.mjs`, in that control's own file, as a second exported binding the index spreads — the sibling-control species this tree keeps refusing, refused again here rather than budgeted for. 34 -> 35 is milestone 133 story 04 adding `acd-diagram-rendered-as-image.test.mjs` (FF-13304): a control on this directory's existing subject — what the board may render and how — for the one GENERATED body the board now shows. Refine read this row as having a free slot; it had none, so the rise is stated here. 162 adds FF-16202 (`acd-loop-pane-read-only`): a loop-driven pane never mounts interactive, and the loop line has one home. RAISED 35 -> 36. 167/02 adds FF-16703 (`acd-ui-polls-through-one-cadence`): every interval poll in apps/ui/src runs through the one cadence, with the clock ticks and the launcher's outcome wait exempt. RAISED 36 -> 37. 167/05 adds FF-16704 (`acd-desktop-guard-never-kills`): the guard's shell half lives in `crates/app`, which the cargo workspace excludes, so its no-kill guarantee is a source control here, on the desktop-supervisor surface this directory already carries. RAISED 37 -> 38. 175/00 adds FF-17501 (`acd-desktop-reaps-process-groups`): on unix every supervised child leads its own process group, and every kill and every exit reaches the group. The reap's shell half lives in `crates/app`, which the cargo workspace excludes, so its guarantee is a source control here, on the desktop-supervisor surface this directory already carries. RAISED 38 -> 39. 198/02 adds FF-19805 (`acd-imported-mock-self-contained`): an imported Design canvas under a milestone's `mocks/` loads only its runtime, its sibling files and its installed tokens. It is a control on design conformance, this directory's own subject (the baseline the fidelity judge reads), and not a case of an existing file: m07's controls read the bundled prose, and this one reads the work tree's committed mocks. RAISED 39 -> 40.",
  }),
  Object.freeze({
    directory: "test/arch/work",
    counts: "direct-children",
    ceiling: 58,
    allowance: 0,
    why: "219/06: 57 -> 58 adds FF-21904, only the document sync writes documents to a board and the Linear template reads no work-dir file (219/ADR-007), a subject apart from FF-21902's tracked-value writes. 219/05 adds FF-21903, every shipped board template loads with the shared definition loader (219/ADR-006), a subject apart from FF-21901's provider boundary. 219/02 adds FF-21902, only the publication journal writes to a board (219/ADR-002, ADR-005), a subject apart from FF-20901's provider boundary. 209 adds FF-20901 for the project board adapter boundary. 208 adds FF-20801, the workspace tracking-store boundary with alias and manual-bypass probes. 205 adds the work-stream fixture portability control. created by 119/03's own diff and budgeted in it: the 40 arch controls of this subject plus the index that names them. ITEM 63's layer had 591 and 439 flat siblings because no row existed to make anybody choose; a subject directory born unmetered would rebuild that one level down, which is the blind spot ADR-009 leg 2 exists to close. The next file here should be a case on the suite for the work-stream act it constrains; this subject has a second level under test/ for the same reason, and an arch control should name record, stream, gate or lifecycle — and if it is genuinely a new subject, that is a new row and a new directory, stated rather than drifted into. 41 -> 43 is 124/00 adding `acd-census-reports-its-denominator.test.mjs` (FF-12401) and `acd-advisory-lane-never-gates.test.mjs` (FF-12402). Two controls, and each names the work-stream act it constrains: the depends census stating its own denominator, and the gate an advisory lane may not reach. Two rather than one because they constrain different acts — a report and a gate — and folding them into one file would be one control asserting two unrelated things. 43 -> 46 is 127/01 landing FF-12701 (`acd-work-root-one-enumerator.test.mjs`), FF-12702 (`acd-number-null-safe.test.mjs`) and FF-12706 (`acd-next-walkers-exclude-archived.test.mjs`) — three controls, each named by the milestone register and each constraining a different work-stream act: the ONE enumerator (no second `readdir` + item-name pairing outside `packages/core/src/work.mjs`), the null-safety of every `.number` consumer once a row may carry none, and which walkers filter through the live-row predicate. Three rather than one because their red probes are different edits to different files, and a stream act is what this row asks a control to name. 46 -> 48 is 127/02 landing FF-12703 (`acd-one-mint.test.mjs`) and FF-12704 (`acd-intake-write-side-only.test.mjs`) — two controls named by the milestone register, each constraining a different work-stream act: the ONE mint (`appendPosition` exported from one home and called from exactly the promote family; no `insert-*` computes a number of its own) and the intake read on the WRITE side only (`work.intake` seen by the scaffold path, `init` and `promote`, and by no reader). Two rather than one because their red probes are different edits to different files — `max + 1` inside `insert-milestone.mjs` against `listItems` skipping `backlog/` under a stream intake. 48 -> 49 is 127/03 landing FF-12705 (`acd-archive-never-renumbers.test.mjs`) — one control named by the milestone register, constraining the work-stream act it names: the archive touches no number (closed import sets for the face and the engine, the transitive path to the reindex engine crossing the seam and nothing else, no `number:` write, a rewriter that matches link syntax only, and the command calling the seam rather than the engine). 49 -> 50 is 148/02 landing FF-14802 (acd-memory-vocabulary-one-home.test.mjs): the meta-label grammar and the gap-status token spelled only in the vocabulary module, and the retrospective prompt and OUTCOME template naming exactly its enums. 50 -> 52 is 168/00 landing FF-16801 (`acd-record-doc-map-one-home.test.mjs`) and FF-16802/FF-16803 as cases in `acd-prototype-stays-light.test.mjs` — two files, each on its own subject: the type-to-record-doc map's one home (a record act), and the prototype type staying out of scheduling and the governed lifecycle (a stream act). Story 01 adds FF-16804 to the second file rather than a third.",
  }),
  Object.freeze({
    directory: "test/assignment",
    counts: "direct-children",
    ceiling: 4,
    allowance: 0,
    why: "created by 119/03's own diff and budgeted in it: the 4 suites of this subject plus the index that names them. ITEM 63's layer had 591 and 439 flat siblings because no row existed to make anybody choose; a subject directory born unmetered would rebuild that one level down, which is the blind spot ADR-009 leg 2 exists to close. The next file here should be a case on an existing assignment suite — the lifecycle is one subject and its edges (admission, reclaim, withdrawal, worktree) already have homes here — and if it is genuinely a new subject, that is a new row and a new directory, stated rather than drifted into. 142/09 moved owned suites out to their workspace (5 -> 4); a ceiling that shrinks with the tree is the ratchet working, never headroom.",
  }),
  Object.freeze({
    directory: "test/audit",
    counts: "direct-children",
    ceiling: 6,
    allowance: 0,
    why: "created by 119/03's own diff and budgeted in it: the 5 suites of this subject plus the index that names them. ITEM 63's layer had 591 and 439 flat siblings because no row existed to make anybody choose; a subject directory born unmetered would rebuild that one level down, which is the blind spot ADR-009 leg 2 exists to close. The next file here should be a lane on an existing audit suite; the census, the instrument sweep and the control-derives guard are three files and a fourth audit *subject* is rare — and if it is genuinely a new subject, that is a new row and a new directory, stated rather than drifted into.",
  }),
  Object.freeze({
    directory: "test/bundle",
    counts: "direct-children",
    ceiling: 27,
    allowance: 0,
    why: "created by 119/03's own diff and budgeted in it: the 29 suites of this subject plus the index that names them. ITEM 63's layer had 591 and 439 flat siblings because no row existed to make anybody choose; a subject directory born unmetered would rebuild that one level down, which is the blind spot ADR-009 leg 2 exists to close. The next file here should be a case on the suite that owns the artefact it concerns — the manifest, the installer, the adapters and the hooks each already have one — and if it is genuinely a new subject, that is a new row and a new directory, stated rather than drifted into. 30 -> 31 is story 125 adding `site-build.test.mjs`: the static lint over the Pages workflow (`.github/workflows/pages.yml`, in `release-workflow-lint`'s idiom) and the rows that drive the staging step (`scripts/site/build-site.mjs`), including the gate run the way the workflow runs it. One file rather than two because the workflow and the builder are the two halves of one publishing path, and a row about the gate has to read both. 31 -> 32 is milestone 133 story 05 adding `bundle-architect-draws.test.mjs`: the bundle PROSE suite for the architect rule and refine Decide's one diagram step (ADR-008) — its subject is what the bundle tells an agent, which is this directory's, and it reads the six rendered copies beside the sources. Every ceiling here equals its count, so the rise is stated rather than assumed. 32 -> 33 is story 137 adding `digest-template-ships.test.mjs`: the shipped `AOF.md` template is a bundle artefact with no suite of its own to take a case, so its ship-and-render check is this directory's subject; landed without this row and raised at milestone 130's gate. 33 -> 34 is the Yarn migration adding `yarn-installation.test.mjs`: repository dependency auditing, lockfile safety and copied production dependency closure are one installation boundary, distinct from assistant asset-package rendering. 34 -> 35 is Plan 03 adding core-workspace.test.mjs: the actual installer payload runs from a path with spaces without source aliases or optional apps, preserving all command descriptors and child entry points. Further core packaging cases belong in that suite. 142/09 moved owned suites out to their workspace (34 -> 25); a ceiling that shrinks with the tree is the ratchet working, never headroom. 142/09 moved owned suites out to their workspace (25 -> 23); a ceiling that shrinks with the tree is the ratchet working, never headroom. 23 -> 24 is story 150 adding `explain-command.test.mjs`: the prose suite for `/aof:explain`, a new bundle command with no existing suite to take its cases; landed without this row and raised at 151, whose run of this guard first met it. 175/01 adds `install-local-desktop.test.mjs`: install-local's desktop plan (the darwin bundle is built, assembled, signed last and placed), its bundle rotation and prune, the committed Info.plist, and the proof that the install writes no shell profile. A suite on install-local, the deploy this directory's core-workspace suite already drives; RAISED 24 -> 25. 213 adds rendered-fragment suites for the autonomous refine and continue/verify procedures.",
  }),
  Object.freeze({
    directory: "test/command",
    counts: "direct-children",
    ceiling: 10,
    allowance: 0,
    why: "142 Plan 02 adds application-assembly.test.mjs for the new application construction layer: descriptor parity, isolated instances, shared transports and resource cleanup. created by 119/03's own diff and budgeted in it: the 10 suites of this subject plus the index that names them. ITEM 63's layer had 591 and 439 flat siblings because no row existed to make anybody choose; a subject directory born unmetered would rebuild that one level down, which is the blind spot ADR-009 leg 2 exists to close. The next file here should be a case on the suite for the command's own family; a new file here should mean a new command LAYER, not a new command — and if it is genuinely a new subject, that is a new row and a new directory, stated rather than drifted into. 11 -> 12 is story 128 adding `work-memory-command.test.mjs`, the behavioural half of founding `packages/core/src/commands/work/` (the new command LAYER this row asks a new file to mean): the door's route resolution, the byte-identity of every verb's render against the ladder it replaced, the `--json` shapes, the zero-byte empty block, the adapter's parsing rules and the coded refusals — driven through the real CLI and the seam, not a case on any existing command's suite. 142/09 moved owned suites out to their workspace (13 -> 12); a ceiling that shrinks with the tree is the ratchet working, never headroom. 142/09 moved owned suites out to their workspace (12 -> 10); a ceiling that shrinks with the tree is the ratchet working, never headroom.",
  }),
  Object.freeze({
    directory: "test/grade",
    counts: "direct-children",
    ceiling: 24,
    allowance: 0,
    why: "created by 119/03's own diff and budgeted in it: the 27 suites of this subject plus the index that names them. ITEM 63's layer had 591 and 439 flat siblings because no row existed to make anybody choose; a subject directory born unmetered would rebuild that one level down, which is the blind spot ADR-009 leg 2 exists to close. The next file here should be a case on the grade record, the rubric or the acceptance-horizon suite; the evidence rules are one subject and adding a file splits an argument across two — and if it is genuinely a new subject, that is a new row and a new directory, stated rather than drifted into. 142/09 moved owned suites out to their workspace (27 -> 26); a ceiling that shrinks with the tree is the ratchet working, never headroom. 142/09 moved owned suites out to their workspace (26 -> 24); a ceiling that shrinks with the tree is the ratchet working, never headroom.",
  }),
  Object.freeze({
    directory: "test/golden",
    counts: "direct-children",
    ceiling: 16,
    allowance: 0,
    why: "209/05 adds no counted child here: its board lanes, the second-adapter cases and the loop driven over a board are cases in `work-stream.test.mjs`, the lane suite whose verbs they run, and its recordings and two board adapters live under `fixtures/work-stream/` (209/F-02 moved a sibling `board-workflow.test.mjs` into that suite rather than raise this row). 208 adds FF-20801, the workspace tracking-store boundary with alias and manual-bypass probes. 205 adds the work-stream family reader and its parametrised suite. created by milestone 203 story 00 and budgeted in the diff that creates it: the golden suites' index and `golden-harness.test.mjs`, the harness proven on a fixture verb (203/ADR-001 to ADR-004). Stories 01 and 02 each add one lane suite here, the init lane and the update lane, and raise this row in their own diff. 2 -> 4 is story 01: `work-init.lane.mjs`, the init lane's eight scenarios as data (203/ADR-005), and `work-init.test.mjs`, the suite that holds them to their baselines and runs the render twice. 4 -> 6 is story 02: `work-update.lane.mjs`, the update lane's two scenarios that start from a rebuilt baseline (203/ADR-006), and `work-update.test.mjs`, which also holds every init scenario idempotent under update. A further golden case belongs in the lane suite whose verb it runs; a new verb's lane (204, 205) is one suite, never a suite per scenario, because a scenario is a declaration in the lane, not a file. 6 -> 8 is milestone 204 story 00: `assets-apply.lane.mjs`, the every-kind fixture as data and the lane's five scenarios (204/ADR-001), and `assets-apply.test.mjs`, the suite that holds them to their baselines. 204's stories 01 to 03 each add one lane and its suite, two files each, and raise this row in their own diff. 8 -> 10 is story 01: `assets-merge.lane.mjs`, the user's file at every merge point and the lane's five scenarios (204/ADR-001 §3), and `assets-merge.test.mjs`. 10 -> 12 is story 02: `assets-clean.lane.mjs`, the lane's three scenarios (204/ADR-004), and `assets-clean.test.mjs`. 12 -> 14 is story 03: `project-init.lane.mjs`, init's five scenarios and the global path (204/ADR-001 §4, ADR-005), and `project-init.test.mjs`.",
  }),
  Object.freeze({
    directory: "test/support/golden",
    counts: "direct-children",
    ceiling: 6,
    allowance: 0,
    why: "created by milestone 203 story 00 and budgeted in the diff that creates it: the golden harness as six modules of one job each (203/00 PLAN): the runner, the closed normaliser (FF-20301), the read-only store, the one writer (FF-20302), the line diff and the lane registry. A seventh module here is a new job for the harness, and is a decision for an ADR; a new lane's declaration is an entry in `lanes.mjs` and its module, never a sibling of the harness.",
  }),
  Object.freeze({
    directory: "test/graph",
    counts: "direct-children",
    ceiling: 13,
    allowance: 0,
    why: "created by 119/03's own diff and budgeted in it: the 13 suites of this subject plus the index that names them. ITEM 63's layer had 591 and 439 flat siblings because no row existed to make anybody choose; a subject directory born unmetered would rebuild that one level down, which is the blind spot ADR-009 leg 2 exists to close. The next file here should be a case on the driver, the normalizer or the impact suite — the graph surface is three seams and its controls belong on them — and if it is genuinely a new subject, that is a new row and a new directory, stated rather than drifted into. 142/09 moved owned suites out to their workspace (14 -> 13); a ceiling that shrinks with the tree is the ratchet working, never headroom. 142/09 moved owned suites out to their workspace (13 -> 12); a ceiling that shrinks with the tree is the ratchet working, never headroom. 142/09 moved owned suites out to their workspace (12 -> 11); a ceiling that shrinks with the tree is the ratchet working, never headroom. 11 -> 12 is story 166 adding `graph-bundle.test.mjs`, the suite of the graph surface's fourth seam — the carry between clones (export, import, the cache re-key and the inputs stamp) — which no case on the driver, the normalizer or the impact suite could hold. 12 -> 13 is story 174 adding `graph-share.test.mjs`, the suite of the fifth seam — the graph shared through the project's own remote (fetch on a miss, publish of a clean default-branch build, prune) — whose bare-remote-and-clones fixture no suite on the driver, the normalizer, the impact query or the file carry could hold.",
  }),
  Object.freeze({
    directory: "test/loop",
    counts: "direct-children",
    ceiling: 69,
    allowance: 0,
    why: "215: 68 -> 69 for loop-auto-approve-halt, the loop over a recorded claude that stops on its trust or MCP prompt and the opt-in's pre-write (tasks 01 and 02): a new subject, the repository approvals, rather than cases on loop-command-stops, which owns the halt kinds and builds no git checkout or claude config. 052dc1df added loop-suspend-not-charged and loop-timeout-retry-resumes-session to exercise host sleep accounting and session recovery across retries. created by 119/03's own diff and budgeted in it: the 68 suites of this subject plus the index that names them. ITEM 63's layer had 591 and 439 flat siblings because no row existed to make anybody choose; a subject directory born unmetered would rebuild that one level down, which is the blind spot ADR-009 leg 2 exists to close. The next file here should be a case on the loop registry, the record or the ladder suite; this is the largest subject in the tree and a new file here needs to name which of those it is not — and if it is genuinely a new subject, that is a new row and a new directory, stated rather than drifted into. 69 -> 70 is milestone 126 story 00 adding `loop-command-narration.test.mjs`, the DRIVEN half of FF-12602, and it names which of the three this row asks for: the LADDER suite — what reaches the operator while a drive or a gate is still pending, and what `--quiet` does and does not silence. It is split from its structural half because a walk's behaviour is measured by walking and a claim about the tree by reading it, not because it is a new subject. 70 -> 71 is milestone 126 story 02 adding `work-loop-declarations.test.mjs`, the DRIVEN half of FF-12604: the predicate walked over literal run records, with the store's own `isRunning`, `isStale` and `retryReadiness` handed in rather than substituted. The LADDER suite again, and split from its structural half for the reason every such pair is split here. 71 -> 72 is `loop-diag.test.mjs` (2026-09-11), the exit-reason recorder's suite: the loop command is what installs it, so its cases sit beside the command's, driven against an injected process double so no real listener outlives the runner. 72 -> 74 is milestone 129 story 04 adding `loop-command-wave.test.mjs` and `loop-command-reconcile.test.mjs` — the LADDER suite again, twice: the wave tick (the ladder extracted to `packages/core/src/loop/cycle.mjs`, the lanes, the per-base baseline, the wave run, dispatch's admission) and what surrounds it (the three phases, the fresh gate, the signals, the deadline, the resume reconciliation), split by subject because one file over ~100 scenarios of a real git repo is a file nobody reads. 142/09 moved owned suites out to their workspace (70 -> 64); a ceiling that shrinks with the tree is the ratchet working, never headroom. 142/09 moved owned suites out to their workspace (64 -> 63); a ceiling that shrinks with the tree is the ratchet working, never headroom. 163: 63 -> 64 for loop-command-questions.test.mjs, `aof work questions` end to end over real ask files, run records, lanes, descriptors and the mesh store — a new verb's subject, not a case on an existing suite. 213 adds CLI declaration tests and parked-item behaviour tests with distinct fixtures.",
  }),
  Object.freeze({
    directory: "test/memory",
    counts: "direct-children",
    ceiling: 13,
    allowance: 0,
    why: "201/03: 12 -> 13 for `recall-replay.test.mjs`, the replay of the recorded recalls (201/ADR-007): three task features that run `scripts/memory-recall-replay.mjs` as a child over a scratch project's ledgers, against a stand-in that answers the picks and the judge. A new subject rather than cases on `recall-pick-model.test.mjs`, whose subject is the pick's one launch and which runs the CLI, not a script. 201/01: 11 -> 12 for `recall-pick-model.test.mjs`, the recall pick as a model call (201/ADR-004): three task features through the real CLI against a stand-in `claude`, and the scratch-project fixture `memory-status.test.mjs` and the config-inspection suite drive the pick's status and show lines over. A new subject rather than cases on `memory-integration.test.mjs`, which starts no process. created by 119/03's own diff and budgeted in it: the 10 suites of this subject plus the index that names them. ITEM 63's layer had 591 and 439 flat siblings because no row existed to make anybody choose; a subject directory born unmetered would rebuild that one level down, which is the blind spot ADR-009 leg 2 exists to close. The next file here should be a case on the recall, the digest or the index suite — the memory backend is one seam behind three faces and the faces already have files — and if it is genuinely a new subject, that is a new row and a new directory, stated rather than drifted into. 11 -> 12 is story 137 adding `import-digest-template.test.mjs`, the import's render through the shipped template — landed without this row and raised at milestone 130's gate; by this row's own rule it is a case the digest suite could absorb, which is the fold the next change here should make. 142/09 moved owned suites out to their workspace (11 -> 9); a ceiling that shrinks with the tree is the ratchet working, never headroom. 9 -> 11 is milestone 148: 148/01's retrieval-eval.test.mjs (the eval's runner and its pair table) and 148/05's memory-status.test.mjs (status composed at the seam: types, layers and conformance on every backend) — the status face had no suite of its own to take the case.",
  }),
  Object.freeze({
    directory: "test/mesh",
    counts: "direct-children",
    ceiling: 23,
    allowance: 0,
    why: "created by 119/03's own diff and budgeted in it: the 23 suites of this subject plus the index that names them. ITEM 63's layer had 591 and 439 flat siblings because no row existed to make anybody choose; a subject directory born unmetered would rebuild that one level down, which is the blind spot ADR-009 leg 2 exists to close. The next file here should be a case on the suite for the mesh seam it concerns; the mesh subject is deep enough to have its own second level under test/, and an arch control should name which seam it guards — and if it is genuinely a new subject, that is a new row and a new directory, stated rather than drifted into.",
  }),
  Object.freeze({
    directory: "test/mesh/assignment",
    counts: "direct-children",
    ceiling: 9,
    allowance: 0,
    why: "created by 119/03's own diff and budgeted in it: the 8 suites of this subject plus the index that names them. ITEM 63's layer had 591 and 439 flat siblings because no row existed to make anybody choose; a subject directory born unmetered would rebuild that one level down, which is the blind spot ADR-009 leg 2 exists to close. The next file here should be a case on an existing assignment suite — assign, withdraw, the directive and the reclaim are four files and the fifth act is rare — and if it is genuinely a new subject, that is a new row and a new directory, stated rather than drifted into.",
  }),
  Object.freeze({
    directory: "test/mesh/clone",
    counts: "direct-children",
    ceiling: 16,
    allowance: 0,
    why: "created by 119/03's own diff and budgeted in it: the 16 suites of this subject plus the index that names them. ITEM 63's layer had 591 and 439 flat siblings because no row existed to make anybody choose; a subject directory born unmetered would rebuild that one level down, which is the blind spot ADR-009 leg 2 exists to close. The next file here should be a case on the credential or the checkout suite; the clone path is one flow and splitting it further hides the order its steps run in — and if it is genuinely a new subject, that is a new row and a new directory, stated rather than drifted into. 142/09 moved owned suites out to their workspace (17 -> 16); a ceiling that shrinks with the tree is the ratchet working, never headroom.",
  }),
  Object.freeze({
    directory: "test/mesh/budget",
    counts: "direct-children",
    ceiling: 3,
    allowance: 0,
    why: "created by 167/04's own diff and budgeted in it: the daemon budget soak (ADR-007) — its suite, the harness that starts the real daemons over a generated tree, and the index that names the suite. A soak is a different KIND of fixture from every launcher or ui suite (real child daemons on free ports under an isolated home, measured by their own cost snapshots), so it is its own subject rather than a case on test/mesh/launcher. The next file here should be a phase or a fault on this soak, not a second soak.",
  }),
  Object.freeze({
    directory: "test/mesh/desktop",
    counts: "direct-children",
    ceiling: 7,
    allowance: 0,
    why: "created by 119/03's own diff and budgeted in it: the 4 suites of this subject plus the index that names them. ITEM 63's layer had 591 and 439 flat siblings because no row existed to make anybody choose; a subject directory born unmetered would rebuild that one level down, which is the blind spot ADR-009 leg 2 exists to close. The next file here should be a case on the install, run or stop suite — the desktop supervisor has three verbs and a fourth is a product decision — and if it is genuinely a new subject, that is a new row and a new directory, stated rather than drifted into. 5 -> 6 is 126/04 adding `mesh-desktop-autostart.test.mjs`. The row said the next file should be a case on the install, run or stop suite and that a fourth VERB is a product decision — and autostart is deliberately NOT a fourth verb: ADR-007 §1 makes it two flags on `install`, because the act is part of installing and a separate `aof mesh desktop autostart` would be a second door to one act. The suite is its own file rather than a section of the install suite because its fixture is a different KIND: a fake that models the Run key's prior state, where the install suite's fixture is a temp install dir. The preflight, which belongs to install and run alike, went into those two suites instead. 6 -> 7 is 126/06 adding mesh-desktop-preflight-heartbeat.test.mjs. The row's own guidance said the next file should be a case on the install, run or stop suite, and this one deliberately is not: the preflight belongs to install AND run alike, so its cases had nowhere to live that was not one of two places. 126/04 put the three-check preflight into BOTH suites for exactly that reason; 126/06's fourth check would have made that duplication a third time, so the preflight's own cases get the one file the subject always wanted, and the shared preflightProbes fixture stays where the install suite already owns it. The next file here is still a case on an existing suite.",
  }),
  Object.freeze({
    directory: "test/mesh/enrollment",
    counts: "direct-children",
    ceiling: 4,
    allowance: 0,
    why: "created by 119/03's own diff and budgeted in it: the 4 suites of this subject plus the index that names them. ITEM 63's layer had 591 and 439 flat siblings because no row existed to make anybody choose; a subject directory born unmetered would rebuild that one level down, which is the blind spot ADR-009 leg 2 exists to close. The next file here should be a case on the invite, join or revoke suite; enrollment is a three-step protocol and a fourth file should mean a fourth step — and if it is genuinely a new subject, that is a new row and a new directory, stated rather than drifted into. 142/09 moved owned suites out to their workspace (5 -> 4); a ceiling that shrinks with the tree is the ratchet working, never headroom.",
  }),
  Object.freeze({
    directory: "test/mesh/fleet",
    counts: "direct-children",
    ceiling: 8,
    allowance: 0,
    why: "created by 119/03's own diff and budgeted in it: the 8 suites of this subject plus the index that names them. ITEM 63's layer had 591 and 439 flat siblings because no row existed to make anybody choose; a subject directory born unmetered would rebuild that one level down, which is the blind spot ADR-009 leg 2 exists to close. The next file here should be a case on the projection or the render suite — the fleet view is a read model and its tests belong with the read they exercise — and if it is genuinely a new subject, that is a new row and a new directory, stated rather than drifted into. 142/09 moved owned suites out to their workspace (9 -> 8); a ceiling that shrinks with the tree is the ratchet working, never headroom.",
  }),
  Object.freeze({
    directory: "test/mesh/identity",
    counts: "direct-children",
    ceiling: 8,
    allowance: 0,
    why: "created by 119/03's own diff and budgeted in it: the 7 suites of this subject plus the index that names them. ITEM 63's layer had 591 and 439 flat siblings because no row existed to make anybody choose; a subject directory born unmetered would rebuild that one level down, which is the blind spot ADR-009 leg 2 exists to close. The next file here should be a case on the node-identity or the staleness suite; identity derivation has one home in src/ and its tests should mirror that — and if it is genuinely a new subject, that is a new row and a new directory, stated rather than drifted into. 8 -> 9 is milestone 126 story 02 adding `mesh-status-declarations.test.mjs`, the DRIVEN half of FF-12605: the flagless document proved byte-identical, and exactly one additive key when the flag is asked for. A case on this directory's existing subject — what `mesh:status` answers — not a new one. 142/09 moved owned suites out to their workspace (9 -> 8); a ceiling that shrinks with the tree is the ratchet working, never headroom. 190/00 lowered the ceiling 9 -> 8: the row had said 9 -> 8 above while still declaring 9, and the layer has held 8 since cc1f1f5a.",
  }),
  Object.freeze({
    directory: "test/mesh/launcher",
    counts: "direct-children",
    ceiling: 6,
    allowance: 0,
    why: "created by 119/03's own diff and budgeted in it: the 5 suites of this subject plus the index that names them. ITEM 63's layer had 591 and 439 flat siblings because no row existed to make anybody choose; a subject directory born unmetered would rebuild that one level down, which is the blind spot ADR-009 leg 2 exists to close. The next file here should be a case on the launcher or the coordination suite — the launcher is one seam with two callers — and if it is genuinely a new subject, that is a new row and a new directory, stated rather than drifted into. 142/09 moved owned suites out to their workspace (6 -> 5); a ceiling that shrinks with the tree is the ratchet working, never headroom. 5 -> 6 is 164/01: mesh-launcher-syncs-every-workspace, the launcher's propagation tick and start-up pass running the one sync pass over every registered workspace (164/ADR-004 drivers 1 and 2). A case on the launcher seam, which this row names as this directory's subject.",
  }),
  Object.freeze({
    directory: "test/mesh/presence",
    counts: "direct-children",
    ceiling: 4,
    allowance: 0,
    why: "created by 119/03's own diff and budgeted in it: the 6 suites of this subject plus the index that names them. ITEM 63's layer had 591 and 439 flat siblings because no row existed to make anybody choose; a subject directory born unmetered would rebuild that one level down, which is the blind spot ADR-009 leg 2 exists to close. The next file here should be a case on the record or the degradation suite; presence is one published shape and a new file here usually means a new FIELD, which belongs on the existing suite — and if it is genuinely a new subject, that is a new row and a new directory, stated rather than drifted into. 142/09 moved owned suites out to their workspace (6 -> 3); a ceiling that shrinks with the tree is the ratchet working, never headroom. 3 -> 4 is 167/06: mesh-presence-reads-runs-from-the-store, the presence record's activeRuns and loops read from work_item_runs instead of every item's runs/ folder, and a workspace's own runs reaching that table through the ledger. A new SOURCE for an existing field, not a new field: the record suite holds the shape, the aggregate suite holds the union, and this one holds where the runs come from and the 1,800-item tick that proves it.",
  }),
  Object.freeze({
    directory: "test/mesh/registry",
    counts: "direct-children",
    ceiling: 3,
    allowance: 0,
    why: "created by 119/03's own diff and budgeted in it: the 7 suites of this subject plus the index that names them. ITEM 63's layer had 591 and 439 flat siblings because no row existed to make anybody choose; a subject directory born unmetered would rebuild that one level down, which is the blind spot ADR-009 leg 2 exists to close. The next file here should be a case on the store-seam or the lifecycle suite — the registry is one atomic writer and its tests should stay next to it — and if it is genuinely a new subject, that is a new row and a new directory, stated rather than drifted into. 142/09 moved owned suites out to their workspace (8 -> 6); a ceiling that shrinks with the tree is the ratchet working, never headroom. 142/09 moved owned suites out to their workspace (6 -> 3); a ceiling that shrinks with the tree is the ratchet working, never headroom.",
  }),
  Object.freeze({
    directory: "test/mesh/relay",
    counts: "direct-children",
    ceiling: 4,
    allowance: 0,
    why: "created by 119/03's own diff and budgeted in it: the 6 suites of this subject plus the index that names them. ITEM 63's layer had 591 and 439 flat siblings because no row existed to make anybody choose; a subject directory born unmetered would rebuild that one level down, which is the blind spot ADR-009 leg 2 exists to close. The next file here should be a case on the auth-gate, the fanout or the envelope suite; the relay is a transport and its three concerns already have files — and if it is genuinely a new subject, that is a new row and a new directory, stated rather than drifted into. 142/09 moved owned suites out to their workspace (7 -> 4); a ceiling that shrinks with the tree is the ratchet working, never headroom.",
  }),
  Object.freeze({
    directory: "test/mesh/session",
    counts: "direct-children",
    ceiling: 8,
    allowance: 0,
    why: "created by 119/03's own diff and budgeted in it: the 9 suites of this subject plus the index that names them. ITEM 63's layer had 591 and 439 flat siblings because no row existed to make anybody choose; a subject directory born unmetered would rebuild that one level down, which is the blind spot ADR-009 leg 2 exists to close. The next file here should be a case on the per-session record, the ladder or the reaper suite — session lifetime is one story told in three parts — and if it is genuinely a new subject, that is a new row and a new directory, stated rather than drifted into. 142/09 moved owned suites out to their workspace (10 -> 7); a ceiling that shrinks with the tree is the ratchet working, never headroom. 191/02 moved it 7 -> 8, once, for the session verbs' suite (mesh-session-verbs.test.mjs: `mesh:session-start` and `mesh:session-list`, 191/ADR-003) — a new subject of this directory's session lifetime story, the start and the list of a launched session, which 191/03 extends with `mesh:session-end` in the same file rather than a ninth.",
  }),
  Object.freeze({
    directory: "test/mesh/terminal",
    counts: "direct-children",
    ceiling: 4,
    allowance: 0,
    why: "created by 119/03's own diff and budgeted in it: the 5 suites of this subject plus the index that names them. ITEM 63's layer had 591 and 439 flat siblings because no row existed to make anybody choose; a subject directory born unmetered would rebuild that one level down, which is the blind spot ADR-009 leg 2 exists to close. The next file here should be a case on the mirror, the relay-bridge or the input suite; the terminal path is a pipe and a new file should be a new STAGE of it — and if it is genuinely a new subject, that is a new row and a new directory, stated rather than drifted into. 142/09 moved owned suites out to their workspace (6 -> 4); a ceiling that shrinks with the tree is the ratchet working, never headroom.",
  }),
  Object.freeze({
    directory: "test/mesh/ui",
    counts: "direct-children",
    ceiling: 11,
    allowance: 0,
    why: "created by 119/03's own diff and budgeted in it: the 10 suites of this subject plus the index that names them. ITEM 63's layer had 591 and 439 flat siblings because no row existed to make anybody choose; a subject directory born unmetered would rebuild that one level down, which is the blind spot ADR-009 leg 2 exists to close. The next file here should be a case on the assign-route, the read-only-posture or the serve suite — the fleet face is one server with three postures — and if it is genuinely a new subject, that is a new row and a new directory, stated rather than drifted into.",
  }),
  Object.freeze({
    directory: "test/mesh/worker",
    counts: "direct-children",
    ceiling: 15,
    allowance: 0,
    why: "created by 119/03's own diff and budgeted in it: the 14 suites of this subject plus the index that names them. ITEM 63's layer had 591 and 439 flat siblings because no row existed to make anybody choose; a subject directory born unmetered would rebuild that one level down, which is the blind spot ADR-009 leg 2 exists to close. The next file here should be a case on the driver, the clone or the completion suite; the worker is 119/04's subject and its tests will move with the split, not multiply before it — and if it is genuinely a new subject, that is a new row and a new directory, stated rather than drifted into.",
  }),
  Object.freeze({
    directory: "test/notion",
    counts: "direct-children",
    ceiling: 14,
    allowance: 0,
    why: "created by 119/03's own diff and budgeted in it: the 19 suites of this subject plus the index that names them. ITEM 63's layer had 591 and 439 flat siblings because no row existed to make anybody choose; a subject directory born unmetered would rebuild that one level down, which is the blind spot ADR-009 leg 2 exists to close. The next file here should be a case on the sync, the descriptor or the mapping suite — the vendor surface is deliberately narrow and its controls should stay on it — and if it is genuinely a new subject, that is a new row and a new directory, stated rather than drifted into. 142/09 moved owned suites out to their workspace (18 -> 17); a ceiling that shrinks with the tree is the ratchet working, never headroom. 142/09 moved owned suites out to their workspace (17 -> 14); a ceiling that shrinks with the tree is the ratchet working, never headroom.",
  }),
  Object.freeze({
    directory: "test/planning",
    counts: "direct-children",
    ceiling: 10,
    allowance: 0,
    why: "created by 119/03's own diff and budgeted in it: the 16 suites of this subject plus the index that names them. ITEM 63's layer had 591 and 439 flat siblings because no row existed to make anybody choose; a subject directory born unmetered would rebuild that one level down, which is the blind spot ADR-009 leg 2 exists to close. The next file here should be a case on the tune, proposal or headroom suite; the planning family is a pipeline and a new file should be a new STAGE, which is an ADR-level act — and if it is genuinely a new subject, that is a new row and a new directory, stated rather than drifted into. 142/09 moved owned suites out to their workspace (15 -> 14); a ceiling that shrinks with the tree is the ratchet working, never headroom. 142/09 moved owned suites out to their workspace (14 -> 12); a ceiling that shrinks with the tree is the ratchet working, never headroom. 142/09 moved owned suites out to their workspace (12 -> 10); a ceiling that shrinks with the tree is the ratchet working, never headroom.",
  }),
  Object.freeze({
    directory: "test/run",
    counts: "direct-children",
    ceiling: 24,
    allowance: 0,
    why: "created by 119/03's own diff and budgeted in it: the 27 suites of this subject plus the index that names them. ITEM 63's layer had 591 and 439 flat siblings because no row existed to make anybody choose; a subject directory born unmetered would rebuild that one level down, which is the blind spot ADR-009 leg 2 exists to close. The next file here should be a case on the run-store, the lifecycle or the outcome suite — the run record is one shape and its controls belong beside the leg they constrain — and if it is genuinely a new subject, that is a new row and a new directory, stated rather than drifted into. 28 -> 30 is milestone 126 story 01 adding `run-status-render.test.mjs` and `run-status-document-frozen.test.mjs`, and both name which of the three this row asks for: the RUN RECORD's own shape, from the two sides that story has to keep apart. The first drives what the human render prints for a record — the sixteen keys it used to throw away, and the two time figures derived from the injected instant. The second drives the `--json` document through every one of its six answering paths, asserting it did NOT move. They are two files because they are two claims about one shape and a single suite would let a change to either read as a change to both; neither is a new subject. 142/09 moved owned suites out to their workspace (30 -> 24); a ceiling that shrinks with the tree is the ratchet working, never headroom.",
  }),
  Object.freeze({
    directory: "test/session",
    counts: "direct-children",
    ceiling: 15,
    allowance: 0,
    why: "created by 119/03's own diff and budgeted in it: the 36 suites of this subject plus the index that names them. ITEM 63's layer had 591 and 439 flat siblings because no row existed to make anybody choose; a subject directory born unmetered would rebuild that one level down, which is the blind spot ADR-009 leg 2 exists to close. The next file here should be a case on the identity, the attribution or the transcript suite; a session control that fits none of those is usually a mesh or a run control wearing a session name — and if it is genuinely a new subject, that is a new row and a new directory, stated rather than drifted into. 142/09 moved UI-only suites out to apps/ui/test (36 -> 23); a ceiling that shrinks with the tree is the ratchet working, never headroom. 142/09 moved owned suites out to their workspace (23 -> 21); a ceiling that shrinks with the tree is the ratchet working, never headroom. 142/09 moved the UI test harnesses and their suites out to apps/ui/test (21 -> 17); a ceiling that shrinks with the tree is the ratchet working, never headroom. 142/09 moved owned suites out to their workspace (17 -> 15); a ceiling that shrinks with the tree is the ratchet working, never headroom.",
  }),
  Object.freeze({
    directory: "test/store",
    counts: "direct-children",
    ceiling: 26,
    allowance: 0,
    why: "183/ADR-001 adds the issue store suite, a new durable store with real CLI coverage, with zero allowance. created by 119/03's own diff and budgeted in it: the 20 suites of this subject plus the index that names them. ITEM 63's layer had 591 and 439 flat siblings because no row existed to make anybody choose; a subject directory born unmetered would rebuild that one level down, which is the blind spot ADR-009 leg 2 exists to close. The next file here should be a case on the global-store, the cache or the lock suite — the durable stores are three and a fourth file here should mean a fourth store — and if it is genuinely a new subject, that is a new row and a new directory, stated rather than drifted into. 21 -> 22 is 126/05 adding `sqlite-runtime.test.mjs`. The row said a fourth file here should mean a fourth STORE, and this is not one — it is the suite for the RUNTIME all three durable stores are built on, which is why it sits with them rather than beside either caller: its rows drive the projection store and the effects journal side by side, asserting that the two callers refuse DIFFERENTLY through one shared import home, and a suite that lived in either callers directory could only ever see half of that. 142/09 moved owned suites out to their workspace (22 -> 21); a ceiling that shrinks with the tree is the ratchet working, never headroom. 21 -> 23 is 164/00: sync-local-change-owed (the sync pass over the projection store and the effects journal together: a change takes its row, is owed, and lands once) and sync-command-syncs-own-workspace (every CLI command runs that pass for its own workspace). Neither is a fourth store; both prove the existing two working as one. 23 -> 24 is 164/02: cache-read-own-records-from-disk, the cache read seam's narrowed overlay (a project's own records answer from its files), beside the other cache-read suites. 24 -> 25 is 164/03: sync-doctor-shows-lag, doctor's sync lane over the owed journal steps and the observation baseline together.",
  }),
  Object.freeze({
    directory: "test/testing",
    counts: "direct-children",
    ceiling: 12,
    allowance: 0,
    why: "210/01: 11 -> 12 adds test-importer-scan.test.mjs, the fresh importer/helper/path-mention selection leaf. created by 119/03's own diff and budgeted in it: the 7 suites of this subject plus the index that names them. ITEM 63's layer had 591 and 439 flat siblings because no row existed to make anybody choose; a subject directory born unmetered would rebuild that one level down, which is the blind spot ADR-009 leg 2 exists to close. The next file here should be a case on the registration, the selection or the budget suite; a control about the test tree that fits none of those is the rarest file in this repository and deserves the pause — and if it is genuinely a new subject, that is a new row and a new directory, stated rather than drifted into. 142/09 moved owned suites out to their workspace (8 -> 7); a ceiling that shrinks with the tree is the ratchet working, never headroom. 7 -> 8 is story 144 adding `test-sharded-report.test.mjs`, a case on the REGISTRATION suite this row names: it drives the pure report module behind the sharded whole-tree run — a registered case the run lost, or ran red twice, is a column-0 `not ok`; a case red in the pool and green alone is a `# not isolated` comment; the slowest-files block sums each file across its chunks — without starting a pool. It is its own file because no suite here drives the sharded runner, and folding it into `test-command-contract` would make a change to the runner's accounting read as a change to `aof test`'s face. 8 -> 9 is milestone 190 story 00 adding `test-run-record.test.mjs`: the record `aof test` leaves for every run, the answer a repeat on the same content gets from it, and single-flight — driven against temp git repositories, which `test-command-contract`'s repository-free stubs deliberately are not. 9 -> 11 is 190/04 (ADR-008 §1, §2): `test-layout-check.test.mjs`, the project doctor's test-layout family driven through the shipped doctor over planted configs and git indexes, and `test-plan-commit.test.mjs`, `aof test --plan` and `--commit` over scratch git histories with a spied runner and record store. Both are the test command's subject — what it can select, and a selection made without a run — so they sit with its contract suite rather than in a new directory. 210/04 (210/ADR-008): 12 -> 11 removes test-plan-commit.test.mjs with `--plan` and `--commit`. 210/05: 11 -> 12 adds test-fix-rounds.test.mjs, the fix round, its stop rules and the work's base against temporary repositories.",
  }),
  Object.freeze({
    directory: "test/surfaces",
    counts: "direct-children",
    ceiling: 40,
    allowance: 0,
    why: "142 Plan 09 renamed this layer from test/ui: it holds the surfaces (board, fleet, shell, terminal) mounted against the real server, mesh and assembled application — integration, which is why it is not in apps/ui/test with the UI-only suites. created by 119/03's own diff and budgeted in it: the 55 suites of this subject plus the index that names them. ITEM 63's layer had 591 and 439 flat siblings because no row existed to make anybody choose; a subject directory born unmetered would rebuild that one level down, which is the blind spot ADR-009 leg 2 exists to close. The next file here should be a case on the surface it concerns — the board, the fleet, the home shell and the terminals each already carry one, and design conformance is its own — and if it is genuinely a new subject, that is a new row and a new directory, stated rather than drifted into. 56 -> 57 is 127/04 adding `board-backlog-and-archive.test.mjs`: a case on the BOARD surface (the backlog region, the archive toggle and its mark) that also carries the fleet's one partition lane, over the REAL <Board/> and <Fleet/> mounted against their real faces — the surface this row says the next file here should be a case on, stated as this story's own suite in its STORY.md. 57 -> 58 is milestone 133 story 04 adding `board-diagrams.test.mjs`, the headless suite over `apps/ui/src/board/diagrams.mjs` (the ARCHITECTURE tab's figure states, markup and renderer), beside the board's other ramp suites (`board-freshness`, `board-action`) because it is one more of them. Refine read this row as having a free slot; every ceiling here equals its count, so the rise is stated rather than assumed. 142/09 moved UI-only suites out to apps/ui/test (58 -> 50); a ceiling that shrinks with the tree is the ratchet working, never headroom. 142/09 moved owned suites out to their workspace (50 -> 49); a ceiling that shrinks with the tree is the ratchet working, never headroom. 142/09 moved the UI test harnesses and their suites out to apps/ui/test (49 -> 41); a ceiling that shrinks with the tree is the ratchet working, never headroom. 142/09 moved owned suites out to their workspace (41 -> 40); a ceiling that shrinks with the tree is the ratchet working, never headroom.",
  }),
  Object.freeze({
    directory: "test/work",
    counts: "direct-children",
    ceiling: 54,
    allowance: 0,
    why: "215: 48 -> 50 for auto-approve-command and doctor-auto-approve-lane, the two suites its task 03 plans: the opt-in's one writer through the CLI (which also holds the portal fixture its sibling suites import) and the doctor lane that names the gap. Two subjects, a verb and a doctor lane, as 199 kept its local-config lane apart. created by 119/03's own diff and budgeted in it: the 55 suites of this subject plus the index that names them. ITEM 63's layer had 591 and 439 flat siblings because no row existed to make anybody choose; a subject directory born unmetered would rebuild that one level down, which is the blind spot ADR-009 leg 2 exists to close. The next file here should be a case on the suite for the work-stream act it constrains; this subject has a second level under test/ for the same reason, and an arch control should name record, stream, gate or lifecycle — and if it is genuinely a new subject, that is a new row and a new directory, stated rather than drifted into. 56 -> 57 is 124/00 adding `doctor-depends-lane.test.mjs`, the behavioural suite for the depends lane — a suite for the work-stream act it constrains, which is exactly the shape this row asks the next file to take. 57 -> 58 is 127/02 adding `work-intake-write-side.test.mjs`: the phase door's `phase-backlog-ref` refusal (`work:continue|refine|verify` over a backlog ref, 127/ADR-003 §7) and the mode-less READ side under all three intake settings (127/ADR-005) — a suite for the work-stream act it constrains, driven over 127/01's three-root fixture, and not a case on the promote suite because the act is the door and the readers, which promote does not own. 58 -> 59 is milestone 133 story 03 adding `doctor-diagrams-lane.test.mjs`, the ninth doctor lane's suite, beside its sibling lane suites (`doctor-depends-lane.test.mjs` and the rest) because a lane's behaviour is judged where the other lanes' is. Refine read this row as having a free slot; it had none, because every ceiling here equals its count, so the rise is stated here rather than assumed. 142/09 moved owned suites out to their workspace (58 -> 57); a ceiling that shrinks with the tree is the ratchet working, never headroom. 142/09 moved owned suites out to their workspace (57 -> 52); a ceiling that shrinks with the tree is the ratchet working, never headroom. 142/09 moved the scope-flags/scope-fields agreement suite to @aof/knowledge, whose own memory module is its only subject (52 -> 51); a ceiling that shrinks with the tree is the ratchet working, never headroom. 142/09 moved owned suites out to their workspace (51 -> 49); a ceiling that shrinks with the tree is the ratchet working, never headroom. 142/09 moved owned suites out to their workspace (49 -> 44); a ceiling that shrinks with the tree is the ratchet working, never headroom. 44 -> 45 is 145 adding `loop-wave-plan.test.mjs`, the behavioural suite for the loop wave plan (`planLoopWaves` beside the files partition in `ready-wave.mjs`): a suite for the work-stream act it constrains, beside `story-context-contract.test.mjs`, which already judges that partition. Every ceiling here equals its count, so the rise is stated rather than assumed. 45 -> 46 is 146 adding `work-add-in-stream.test.mjs`, the suite for the capture act under a backlog intake (`--in-stream` on the five add prompts runs `aof work promote` straight after the scaffold): a suite for the work-stream act it constrains, beside `work-intake-write-side.test.mjs`, and not a case on it because that file is 127/02 task 04's traceability wiring. 146 shipped without this rise and the budget went red at verify; the rise is stated here rather than assumed. 46 -> 47 is 161/01 adding `wiki-citations.test.mjs`, the suite for the doctor act that checks the wiki's source citations: the probe's cases and its command-edge cases together, because `doctor-command-core.test.mjs`'s case set is frozen by FF-5311. 161 shipped without this rise and the budget went red at the milestone gate. 213/01 adds the decision register contract suite (ADR-002). 50 -> 52 at 219/06: the row measured 51 at HEAD before this story (a suite arrived without its rise, and the budget was red), and 219/06 adds board-documents.test.mjs, the suite for the document sync of a board that holds them (219/ADR-007): a suite for the work-stream act it constrains, beside board-init.test.mjs, and not a case on it because init installs a template while this moves an item's documents. 52 -> 54 at 219/07 and 219/08, each suite named by its story's PLAN: board-repo.test.mjs, the suite for a product's repos sharing one Linear workspace (219/ADR-008), not a case on board-init.test.mjs because it drives two repos' reads and writes rather than installing a template; and board-archive.test.mjs, the suite for archive on a board that holds the documents (219/ADR-007), not a case on board-documents.test.mjs because the archive door is not the sync's.",
  }),
  Object.freeze({
    directory: "test/work/gate",
    counts: "direct-children",
    ceiling: 9,
    allowance: 0,
    why: "created by 119/03's own diff and budgeted in it: the 9 suites of this subject plus the index that names them. ITEM 63's layer had 591 and 439 flat siblings because no row existed to make anybody choose; a subject directory born unmetered would rebuild that one level down, which is the blind spot ADR-009 leg 2 exists to close. The next file here should be a case on the validate, doctor or grade suite — the gate ladder has a fixed number of rungs and a new file should mean a new rung — and if it is genuinely a new subject, that is a new row and a new directory, stated rather than drifted into. 10 -> 11 is story 137 adding `work-validate-digest-template.test.mjs`, validate's closed key and section sets for a digest record doc — landed without this row and raised at milestone 130's gate; by this row's own rule it is a case the validate suite could absorb, which is the fold the next change here should make. 142/09 moved owned suites out to their workspace (10 -> 9); a ceiling that shrinks with the tree is the ratchet working, never headroom.",
  }),
  Object.freeze({
    directory: "test/work/lifecycle",
    counts: "direct-children",
    ceiling: 11,
    allowance: 0,
    why: "created by 119/03's own diff and budgeted in it: the 15 suites of this subject plus the index that names them. ITEM 63's layer had 591 and 439 flat siblings because no row existed to make anybody choose; a subject directory born unmetered would rebuild that one level down, which is the blind spot ADR-009 leg 2 exists to close. The next file here should be a case on the run, status or dispatch suite; the item lifecycle is a state machine and its edges already have homes — and if it is genuinely a new subject, that is a new row and a new directory, stated rather than drifted into. 142/09 moved owned suites out to their workspace (15 -> 14); a ceiling that shrinks with the tree is the ratchet working, never headroom. 142/09 moved owned suites out to their workspace (14 -> 10); a ceiling that shrinks with the tree is the ratchet working, never headroom. 10 -> 12 is 190/04 (ADR-008 §3, §5): `work-update-test-layout.test.mjs`, `aof work update` printing the test-layout warnings over a real install, and `map-tests-command.test.mjs`, the `/aof:map-tests` prose and its renders. Both sit with `work-test-declared` and `work-test-select`, the story-scoped selection they extend. 210/04 (210/ADR-008): 12 -> 11 removes work-test-select.test.mjs with the selector it drove.",
  }),
  Object.freeze({
    directory: "test/work/record",
    counts: "direct-children",
    ceiling: 4,
    allowance: 0,
    why: "created by 119/03's own diff and budgeted in it: the 4 suites of this subject plus the index that names them. ITEM 63's layer had 591 and 439 flat siblings because no row existed to make anybody choose; a subject directory born unmetered would rebuild that one level down, which is the blind spot ADR-009 leg 2 exists to close. The next file here should be a case on the record suite for the document it concerns; STORY, SPEC, STATE and VERIFICATION each have one and a fifth document is a refine act — and if it is genuinely a new subject, that is a new row and a new directory, stated rather than drifted into. 142/09 moved owned suites out to their workspace (5 -> 4); a ceiling that shrinks with the tree is the ratchet working, never headroom.",
  }),
  Object.freeze({
    directory: "test/work/stream",
    counts: "direct-children",
    ceiling: 38,
    allowance: 0,
    why: "created by 119/03's own diff and budgeted in it: the 30 suites of this subject plus the index that names them. ITEM 63's layer had 591 and 439 flat siblings because no row existed to make anybody choose; a subject directory born unmetered would rebuild that one level down, which is the blind spot ADR-009 leg 2 exists to close. The next file here should be a case on the insert, reindex or promote suite — the stream's write acts are enumerable and a new one is an ADR — and if it is genuinely a new subject, that is a new row and a new directory, stated rather than drifted into. 31 -> 32 is 127/01 adding `work-backlog-archive-enumerate.test.mjs`: the stream gained two ROOTS (`backlog/**`, `archive/`), and the suite drives the one three-root fixture through every executable scenario of the story's five task features — the enumerator, the live-row predicate on next/list, validate and doctor over the three roots, the mint and the shift set. It is one file rather than five because the fixture is one, and it is not a case on the insert, reindex or promote suite because the act it constrains is enumeration, which those suites consume rather than own. 32 -> 33 is 127/02 adding `work-promote-mints-the-number.test.mjs`, THE promote suite — the third of the three write acts this row itself names (insert, reindex, promote), which until 127/02 had no suite of its own because the verb did not exist. It drives the resolver, the mint, the stamp, the `--at` slot-open through the existing reindex engine and the depends check over the one three-root fixture; the insert-* aliases' cases land on the insert suite, as this row asks. 33 -> 34 is 127/03 adding `work-archive-is-a-move.test.mjs`, THE archive suite — the stream's fourth write act (insert, reindex, promote, and now archive), which until 127/03 had no suite because the verb did not exist. It drives the resolver and its refusals, the rename, the crossing-link rewrite, `--done` behind its gate, the `stream.archived` cascade and the fleet cache over the one three-root fixture extended with the archive fixture; a case on the promote suite would be a case on a different act. 34 -> 35 is 127/05 adding `work-this-tree-holds-what-is-live.test.mjs`, the outsider's check over the REAL stream rather than a fixture — the one suite in this lane that reads `wiki/work` itself (through the CLI as a child process and the real board face) after the one real `aof work archive --done`: the root is live items only, every resolving reader answers for the archived 52, every walker excludes it, the link ratchet pinned before the move holds, and the add → promote round trip is proved on a byte-faithful shape copy of the stream. It is not a case on the archive suite because that suite proves the VERB on a fixture and this one proves the TREE; the next accept that moves a folder is what this suite exists to stay green across. 35 -> 36 is 152 adding `work-promote-shows-candidates.test.mjs`, the suite for promote's two read-first modes (`--show-candidates` and `--next-item`): it drives the candidate order, the waiting list with its offenders and the mutual-exclusion refusals over the one three-root fixture. It is a sibling of the promote suite rather than a case on it because the act it constrains is choosing what to promote, which writes nothing, while that suite proves the mint. 36 -> 37 is 168/01 adding `work-prototype-four-moves.test.mjs`: a prototype's four moves are a new stream write act (168/ADR-004) — start through the one mint, continue, log, and stop with the hand-off quoted into the Log — so it earns its own suite rather than a case on the promote suite, whose act is the mint alone. 182/ADR-001: 37 -> 38 adds work-renumber.test.mjs, the suite for the distinct single-item renumber act, its CLI, migration history and memory refresh. It shares fixtures with insertion but never shifts siblings. No allowance.",
  }),
]);

// ── THE DECLARED EXEMPTIONS ──────────────────────────────────────────────────────────────
// Each one is a layer at or under FLAT_LAYER_THRESHOLD direct children. The reason is its
// SHAPE, and leg 6 re-checks the size claim on every run, so the list cannot quietly absorb a
// layer that has started growing.
export const SOURCE_DIRECTORY_EXEMPTIONS = Object.freeze([
  Object.freeze({ directory: "packages/work-loop/test/runtime", why: "154/06: two native runtime phase and durable ask suites, below the eight-file threshold; no allowance or root ceiling increase." }),
  Object.freeze({ directory: "packages/execution/test/fixtures", why: "154/02: public Codex protocol recordings owned by the execution adapter suite; 172/00 adds stand-in-claude.mjs, the stream-json session the conversation suite (and a browser check, through AOF_ARCHITECT_EXECUTABLE) launches. 201/01 adds claude-stand-in.mjs, the print-mode `claude` the model-ask suite and the recall pick's suites (through AOF_RECALL_PICK_EXECUTABLE) launch. Fixtures below the flat-layer threshold, no growth allowance." }),
  Object.freeze({ directory: "packages/contracts/test", why: "142/06: contracts owns its native and domain array suites; independent and aggregate executed counts are checked. No growth allowance. 1 files below the flat-layer threshold." }),
  Object.freeze({ directory: "packages/work-loop/test/support", why: "142/09: shared story fixtures for @aof/work-loop's own suites (two root guards import it). No growth allowance. 1 files below the flat-layer threshold." }),
  Object.freeze({ directory: "packages/core/test/support", why: "142/09: assets-services.mjs builds the assets namespace from core's own assemblers for core's suites. No growth allowance. 1 files below the flat-layer threshold." }),
  Object.freeze({ directory: "packages/execution/test/support", why: "142/09: run-store.mjs builds the run store from @aof/execution's factory for its suites. No growth allowance. 1 files below the flat-layer threshold." }),
  Object.freeze({ directory: "packages/mesh/test/support", why: "142/09: mesh-services.mjs builds the mesh store, registry, relay and launcher lock from @aof/mesh factories for its suites. No growth allowance. 1 files below the flat-layer threshold." }),
  Object.freeze({ directory: "packages/work/test/support", why: "142/09: shared fixture for @aof/work's own suites (moved with its only workspace consumer; two root guards import it). No growth allowance. 1 files below the flat-layer threshold." }),
  Object.freeze({ directory: "packages/effects/test", why: "142/06: effects owns its native and domain array suites; independent and aggregate executed counts are checked. No growth allowance. 4 files below the flat-layer threshold." }),
  Object.freeze({ directory: "packages/foundation/test", why: "142/06: foundation owns its native and domain array suites; independent and aggregate executed counts are checked. No growth allowance. 1 files below the flat-layer threshold." }),
  Object.freeze({ directory: "packages/integration-hyperagent/test", why: "Hyperagent planning integration: the package owns its array suite (index + one suite); independent and aggregate executed counts are checked. No growth allowance. 2 files below the flat-layer threshold." }),
  Object.freeze({ directory: "packages/integration-notion/test", why: "142/06: integration-notion owns its native and domain array suites; independent and aggregate executed counts are checked. No growth allowance. 6 files below the flat-layer threshold." }),
  Object.freeze({ directory: "packages/messaging/test", why: "142/06: messaging owns its native and domain array suites; independent and aggregate executed counts are checked. No growth allowance. 1 files below the flat-layer threshold." }),
  Object.freeze({ directory: "packages/server/test", why: "142/06: server owns its native and domain array suites; independent and aggregate executed counts are checked. No growth allowance. 2 files below the flat-layer threshold." }),
  Object.freeze({ directory: "packages/work-graph/test", why: "142/06: work-graph owns its native and domain array suites; independent and aggregate executed counts are checked. No growth allowance. 5 files below the flat-layer threshold." }),
  Object.freeze({ directory: "packages/specification-by-example/test", why: "135/01 (ADR-001): specification by example owns its domain array suites — the map grammar and the seams it plugs into. No growth allowance. 3 files below the flat-layer threshold. 135/04: 3 -> 4, example-trace.suite.mjs (the trace's id readers and lane cases, ADR-004). 192/02: 4 -> 5, discovery-fragments.suite.mjs (the practice's declared fragments, their bodies for each runtime, and the prose they hand a project with discovery on, 192/ADR-005). 193/04: 5 -> 6, operator-aware-beat.suite.mjs (the operator-aware practice's prose, read from the renders of projects with the switch on and off, 193/ADR-004, ADR-005, ADR-006)." }),
  Object.freeze({ directory: "packages/learning/test", why: "179/01 (ADR-004): teaching owns its domain array suites — the index, the mode descriptor's suite and (179/02) the teach command's frame suite. 179/03 adds the guidance suite, which reads the pedagogy vocabulary and the prompt's `<guidance>` region. No growth allowance. 4 files below the flat-layer threshold; a further suite states which part of the practice it proves." }),
  Object.freeze({ directory: "packages/design-system/test", why: "198/01 (ADR-008): the design-system practice owns its domain array suites — the index and one suite per subject: the token scanner (`tokens`), the drift check (`check`), the block's shape check and its writer (`config`, `use`), and the package's own half of the practice and the extract command (`practice`). Its render-level cases need core and live in test/arch/practices. No growth allowance. 5 files below the flat-layer threshold; a further suite states what new subject it proves." }),
  Object.freeze({"directory":"packages/effects/src","why":"142 Plan 06: this actual workspace source layer replaces compatibility locations. The ceiling equals its delivered file count, with no allowance; growth must state its ownership."}),
  Object.freeze({"directory":"packages/execution/src/terminal","why":"138/ADR-001: owned terminal implementations `screen.mjs`, `session-screen.mjs`, `claude-screens.mjs`; the size claim is checked."}),
  Object.freeze({"directory":"packages/knowledge/src/import","why":"142 Plan 06: this actual workspace source layer replaces compatibility locations. The ceiling equals its delivered file count, with no allowance; growth must state its ownership."}),
  Object.freeze({"directory":"packages/server/src","why":"142 Plan 06: this actual workspace source layer replaces compatibility locations. The ceiling equals its delivered file count, with no allowance; growth must state its ownership."}),
  Object.freeze({"directory":"packages/server/src/commands","why":"142 Plan 06: this actual workspace source layer replaces compatibility locations. The ceiling equals its delivered file count, with no allowance; growth must state its ownership."}),
  Object.freeze({"directory":"apps/ui/src","why":"142 Plan 06: this actual workspace source layer replaces compatibility locations. The ceiling equals its delivered file count, with no allowance; growth must state its ownership."}),
  Object.freeze({"directory":"apps/ui/src/components","why":"142 Plan 06: this actual workspace source layer replaces compatibility locations. The ceiling equals its delivered file count, with no allowance; growth must state its ownership."}),
  Object.freeze({"directory":"apps/ui/src/components/ui","why":"142 Plan 06: this actual workspace source layer replaces compatibility locations. The ceiling equals its delivered file count, with no allowance; growth must state its ownership."}),
  Object.freeze({"directory":"apps/ui/src/config","why":"142 Plan 06: this actual workspace source layer replaces compatibility locations. The ceiling equals its delivered file count, with no allowance; growth must state its ownership."}),
  Object.freeze({"directory":"apps/ui/src/lib","why":"142 Plan 06: this actual workspace source layer replaces compatibility locations. The ceiling equals its delivered file count, with no allowance; growth must state its ownership."}),
  Object.freeze({"directory":"packages/work-graph/src","why":"142 Plan 06: this actual workspace source layer replaces compatibility locations. The ceiling equals its delivered file count, with no allowance; growth must state its ownership."}),
  Object.freeze({"directory":"packages/specification-by-example/src","why":"135/01 (ADR-001): the practice's own package — the map, the answers, the doctor lane, the story probe and the build-door check, each composed into @aof/work's neutral seams by core. 192/02 adds contribution.mjs, the one object core's practices registry reads to append the practice's bundle fragment (192/ADR-005 §1). 193/03 adds operator-lane.mjs, the seventh: the operator lane of the practice, the one function the doctor, `aof work update` and `aof work init-config` ask whether a project that turned operator-aware discovery on has declared no operator profile (193/ADR-006 §5) — a module of its own so the map's lane names no operator code. 7 files below the flat-layer threshold; an eighth module states which part of the practice it is."}),
  Object.freeze({"directory":"packages/core/assets","why":"Chore 207: core's own runtime plumbing after ACD's assets moved to @aof/acd — one direct child, its `bundle.json` declaring the hook members; the hook bodies beneath it are prose and JSON (SUBTREE_OUT_OF_SCOPE). A second direct child is a second kind of plumbing and states which."}),
  Object.freeze({"directory":"packages/acd/src","why":"Chore 207: the methodology's own package holds ACD's assets and one module, contribution.mjs, the one object core's methodology registry reads (FF-20701). 1 file below the flat-layer threshold; the package ships prose, not code, so a second module states which part of the methodology it is."}),
  Object.freeze({"directory":"packages/learning/src","why":"179/01 (ADR-004): the teaching practice's own package — the operator-led mode descriptor core hands to @aof/work's neutral operatorModes seam. 179/02 adds contribution.mjs, the one object core's practices registry reads. 179/03 adds vocabulary.mjs, the stages, rungs and traps named once (ADR-006). 3 files below the flat-layer threshold; each further module states which part of the practice it is."}),
  Object.freeze({"directory":"packages/design-system/src","why":"198/01 (ADR-003, ADR-005, ADR-008): the design-system practice's own package — `contribution.mjs`, the one object core's practices registry reads; `commands.mjs`, the three verbs' descriptors, whose implementations it imports only when a verb runs; and the three pure modules they run: `tokens.mjs` (the code's tokens and the mock-only colours), `check.mjs` (the drift) and `config.mjs` (the one shape check of work.ui.designSystem, which the validator shares). 5 files below the flat-layer threshold; 198/02's `mocks` verbs state their own subject when they arrive."}),
  Object.freeze({"directory":"packages/work-graph/src/commands","why":"142 Plan 06: this actual workspace source layer replaces compatibility locations. The ceiling equals its delivered file count, with no allowance; growth must state its ownership."}),
  Object.freeze({"directory":"packages/work-loop/src/commands","why":"142 Plan 06: this actual workspace source layer replaces compatibility locations. The ceiling equals its delivered file count, with no allowance; growth must state its ownership."}),
  Object.freeze({"directory":"packages/work-loop/src/trigger","why":"142 Plan 06: this actual workspace source layer replaces compatibility locations. The ceiling equals its delivered file count, with no allowance; growth must state its ownership."}),
  Object.freeze({"directory":"packages/work/src/acceptor","why":"142 Plan 06: this actual workspace source layer replaces compatibility locations. The ceiling equals its delivered file count, with no allowance; growth must state its ownership."}),
  // @aof/diagrams — diagramming as its own package (the move out of @aof/work and core), founded as
  // THREE exemptions on 133's precedent: each names its members, so the next slice (the browser half,
  // a separate package) edits no budget line here.
  Object.freeze({ directory: "packages/diagrams/src/commands", why: "the five `diagram:*` verbs — `plan`, `export`, `file` and `scene` (moved from `packages/work/src/commands/diagram` with the package) and `capability` (the opt-out seam's read, new with it); under the threshold." }),
  Object.freeze({ directory: "apps/ui/src/diagram", why: "the diagram editor's routed surface (`/diagram`), the ninth top-level UI directory and the decision `acd-ui-directory-budget`'s row records: `DiagramSurface.tsx` and `diagram-address.mjs` + `.d.mts` (the address vocabulary) — three members, under the threshold; a ninth is a row. 172/03 removed `dock-mount.mjs` + `.d.mts` with the dock (172/ADR-003 §4)." }),
  Object.freeze({ directory: "packages/diagrams-ui/test", why: "@aof/diagrams-ui owns its headless suites: the index, `editor-state` (the scene-draft and review-state cases, moved from apps/ui/test/board-diagrams.suite.mjs with their subject), milestone 170's `compile` and milestone 171's `canvas-anchor` (the canvas overlay's anchor and the one ask path, 171/ADR-001) `library-search` (Find in libraries, 171/ADR-002) and `review-stream` (the editor's side of the pushed records, 171/ADR-003) and `conversation-model` (the conversation panel's threads, 172/ADR-003, which took over 171/ADR-006's `note-threads` pins and replies) — seven members, under the threshold." }),
  Object.freeze({ directory: "packages/diagrams/test", why: "@aof/diagrams owns its domain array suites: the index, `diagram-layout` and `diagram-generator` (moved with their subjects), `package-seams` (the contribution, the lane factory and the listing probe), milestone 170's `mermaid-profile` and `scene-view`, and milestone 171's `house-style` — seven members, under the threshold." }),
  Object.freeze({"directory":"packages/work/src/insertion","why":"142 Plan 06: this actual workspace source layer replaces compatibility locations. The ceiling equals its delivered file count, with no allowance; growth must state its ownership."}),
  Object.freeze({"directory":"packages/work/src/programs","why":"142 Plan 06: this actual workspace source layer replaces compatibility locations. The ceiling equals its delivered file count, with no allowance; growth must state its ownership."}),
  Object.freeze({"directory":"packages/work/src/promote","why":"142 Plan 06: this actual workspace source layer replaces compatibility locations. The ceiling equals its delivered file count, with no allowance; growth must state its ownership."}),
  Object.freeze({"directory":"packages/work/src/tune","why":"142 Plan 06: this actual workspace source layer replaces compatibility locations. The ceiling equals its delivered file count, with no allowance; growth must state its ownership."}),
  Object.freeze({"directory":"packages/core/src/application/bindings/commands/diagram","why":"142 Plan 06: this actual workspace source layer replaces compatibility locations. The ceiling equals its delivered file count, with no allowance; growth must state its ownership."}),
  Object.freeze({"directory":"packages/core/src/application/bindings/commands/messaging","why":"142 Plan 06: this actual workspace source layer replaces compatibility locations. The ceiling equals its delivered file count, with no allowance; growth must state its ownership."}),
  Object.freeze({"directory":"packages/core/src/application/bindings/diagnostics","why":"142 Plan 06: this actual workspace source layer replaces compatibility locations. The ceiling equals its delivered file count, with no allowance; growth must state its ownership."}),
  Object.freeze({"directory":"packages/core/src/application/bindings/diagrams","why":"142 Plan 06: this actual workspace source layer replaces compatibility locations. The ceiling equals its delivered file count, with no allowance; growth must state its ownership."}),
  Object.freeze({"directory":"packages/core/src/application/bindings/discord","why":"142/06 retains only the four deliberate 131/10 DI compositions: gateway.mjs, bot.mjs, replies.mjs and commands.mjs. Messaging owns their implementations; this below-threshold assembly directory has no growth allowance."}),
  Object.freeze({"directory":"packages/core/src/application/bindings/import","why":"142 Plan 06: this actual workspace source layer replaces compatibility locations. The ceiling equals its delivered file count, with no allowance; growth must state its ownership."}),
  Object.freeze({"directory":"packages/core/src/application/bindings/integrations","why":"142 Plan 06: this actual workspace source layer replaces compatibility locations. The ceiling equals its delivered file count, with no allowance; growth must state its ownership."}),
  Object.freeze({"directory":"packages/core/src/application/bindings/loop","why":"142/06 retains only deliberate loop composition below the flat-layer threshold. The ninth file child-drive.mjs and the loop-* root-leaf move from 129/02 are included; work-loop owns the implementations. No growth allowance."}),
  Object.freeze({"directory":"packages/core/src/application/bindings/memory","why":"142 Plan 06: this actual workspace source layer replaces compatibility locations. The ceiling equals its delivered file count, with no allowance; growth must state its ownership."}),
  Object.freeze({"directory":"packages/core/src/application/bindings/notify","why":"142 Plan 06: this actual workspace source layer replaces compatibility locations. The ceiling equals its delivered file count, with no allowance; growth must state its ownership."}),
  Object.freeze({"directory":"packages/core/src/application/bindings/spine","why":"142 Plan 06: this actual workspace source layer replaces compatibility locations. The ceiling equals its delivered file count, with no allowance; growth must state its ownership."}),
  Object.freeze({"directory":"packages/core/src/application/bindings/terminal","why":"142 Plan 06: this actual workspace source layer replaces compatibility locations. The ceiling equals its delivered file count, with no allowance; growth must state its ownership."}),
  Object.freeze({"directory":"packages/core/src/application/bindings/work-acceptor","why":"142 Plan 06: this actual workspace source layer replaces compatibility locations. The ceiling equals its delivered file count, with no allowance; growth must state its ownership."}),
  Object.freeze({"directory":"packages/core/src/application/bindings/work-audit","why":"142 Plan 06: this actual workspace source layer replaces compatibility locations. The ceiling equals its delivered file count, with no allowance; growth must state its ownership."}),
  Object.freeze({"directory":"packages/core/src/application/bindings/work-examples","why":"142 Plan 06: this actual workspace source layer replaces compatibility locations. The ceiling equals its delivered file count, with no allowance; growth must state its ownership."}),
  Object.freeze({"directory":"packages/core/src/application/bindings/work-trigger","why":"142 Plan 06: this actual workspace source layer replaces compatibility locations. The ceiling equals its delivered file count, with no allowance; growth must state its ownership."}),
  Object.freeze({"directory":"packages/core/src/application/bindings/work-tune","why":"142 Plan 06: this actual workspace source layer replaces compatibility locations. The ceiling equals its delivered file count, with no allowance; growth must state its ownership."}),
  Object.freeze({"directory":"packages/core/src/effects","why":"142 Plan 06: this actual workspace source layer replaces compatibility locations. The ceiling equals its delivered file count, with no allowance; growth must state its ownership."}),
  Object.freeze({"directory":"packages/core/src/spine","why":"142 Plan 06: this actual workspace source layer replaces compatibility locations. The ceiling equals its delivered file count, with no allowance; growth must state its ownership."}),
  Object.freeze({"directory":"packages/core/src/work-audit","why":"142 Plan 06: this actual workspace source layer replaces compatibility locations. The ceiling equals its delivered file count, with no allowance; growth must state its ownership."}),
  Object.freeze({"directory":"packages/core/bin","why":"142 Plan 06: this actual workspace source layer replaces compatibility locations. The ceiling equals its delivered file count, with no allowance; growth must state its ownership."}),

  Object.freeze({ directory: "test/fixtures/application", why: "142 Plan 02: one immutable baseline command inventory used by the assembly parity test; data, below the flat-layer threshold." }),
  
  
  
  // milestone 133 — the diagram family, founded by story 01 as FOUR exemptions rather than rows, on
  // 129's `packages/core/src/loop` precedent: a row's ceiling must equal its count, so rows would be edited by
  // stories 01 and 02 in turn. Each names its members through story 02, so 02 edits no budget line.
  
  
  Object.freeze({ directory: "test/smoke", why: "milestone 170 / story 07: hand-run real-browser smokes that are NOT registered suites (they need a Chromium and the playwright-core driver, neither a dependency of this repository) — one member, `diagram-editor.smoke.mjs`, under the threshold. A smoke here is run at a gate and its result recorded in the milestone's VERIFICATION.md; a ninth is a row." }),
  // milestone 134 — the work-examples family (ADR-002), founded by story 02 as THREE exemptions on
  // 133's diagram precedent. Each names every member the milestone plans for it, so stories 03, 04
  // and 05 add files without touching a budget line.
  
  Object.freeze({ directory: "test/examples", why: "milestone 134's example-map suites, seven by the milestone's end: the index, `example-map-parse` and `examples-config-gate` (story 02), `example-answers` (story 03), `doctor-examples-lane` and `continue-door-examples` (story 04), and `refine-discovery-beat` (story 05). 193/02 adds the eighth, `operator-profile`: the operator profile is a new config subject beside the examples gate, not a case on the gate's suite. At the threshold of eight; a ninth is a case on one of these or a row." }),
  Object.freeze({ directory: "test/arch/practices", why: "milestone 192's practice-prose controls: the index, FF-19205 `acd-slot-leaves-nothing-behind`, FF-19206 `acd-fragment-lands-on-every-runtime` and FF-19207 `acd-render-reads-project-config-only` (story 00); 192/02 adds FF-19208. Four members, under the threshold." }),
  // milestone 138 — the terminal family (138/ADR-001 §6), founded by story 00 as FOUR exemptions on
  // 133's precedent. Each names every member the milestone plans for it, story 01's included, so 01
  // adds its files without touching a budget line. A member named here and not yet landed is not a
  // violation; only an absent DIRECTORY is (the stale-exemption rule).
  
  Object.freeze({ directory: "test/terminal", why: "milestone 138's screen suites (138/ADR-001): `index.mjs`, `screen-model`, `session-screen-ready`, `session-screen-verdicts` and `session-screen-evidence` (story 00), and story 01's `claude-screens-registry` — six members, under the threshold." }),
  Object.freeze({ directory: "test/arch/terminal", why: "milestone 138's screen controls (138/ADR-001): `index.mjs`, FF-13801 `acd-screen-has-one-reader` (story 00) and story 01's FF-13802 `acd-screen-registry-is-recorded` — three members, under the threshold." }),
  // milestone 131 — the notify family (ADR-005 §2), founded by story 02 as TWO exemptions on 133's
  // precedent, each naming its members so no later story edits a budget line to land one.
  
  // milestone 165 — the planning family (165/ADR-002, ADR-003, ADR-005), founded by story 01 as an
  // exemption naming story 02's member ahead of time, so 02 adds its file without a budget edit.
  Object.freeze({ directory: "packages/core/src/planning", why: "milestone 165's Cowork packaging: `cowork-plugin` (the aof plugin's file map) and `stored-zip` (the deterministic package writer, FF-16503) from story 01, and story 02's `cowork-planner` (the pinned pm-skills packages) — three members, under the threshold. The `packages/core/src` root is at its ceiling, which is why the family is a directory." }),
  Object.freeze({ directory: "test/notify", why:"milestone 131's notify suites: the index, `notify-form` (task 01), `notify-channels` (tasks 02, 03, 05 and 06) and `notify-discord` (task 04), and story 08's `notify-messaging` (the `aof messaging` family and its store) — five members, under the threshold. 194 adds `notify-global-channel`, the global Discord channel's posting and `aof messaging --global` half: six members, still under the threshold." }),
  // milestone 131 / story 10 — the Discord bot's inbound family (ADR-008), founded as TWO exemptions
  // naming story 11's members ahead of time (the `packages/core/src/loop` precedent), so 11 edits no budget line.
  
  Object.freeze({ directory: "test/discord", why: "milestone 131's Discord bot suites (131/10, 131/11): the index, `discord-fixture.mjs` (the fake gateway, the fake clock and the reply background, shared with `test/arch/loop/acd-loop-ask-answered-from-discord.test.mjs` because `test/support` is at its ceiling), `discord-bot` (task 00), `discord-gateway` (task 01), `discord-replies` (task 03) and story 11's `discord-commands` — six members, under the threshold. 191/07 adds `discord-buttons`, the buttons on a notification and the tap (191/ADR-007, tasks 01 and 02), on the shared fake gateway and the reply background: seven members, still under the threshold. 194 adds `discord-global-channel`, the answering half of the global Discord channel (replies, slash commands and the registrar over projects that inherit it, on the reply background): eight members, at the threshold — the next suite here owes a row." }),
  // milestone 131 / story 08 — the `aof messaging` family (ADR-005 §1, as amended at 131/08), founded
  // as an exemption at one member on `packages/core/src/commands/diagram`'s precedent, because the `packages/core/src/commands`
  // row is at its ceiling with an allowance of 0 and a 70th flat sibling is what that row refuses.
  
  
  
  
  
  
  
  
  Object.freeze({ directory: "test/golden/baselines", why: "203/01: the committed golden baselines, one directory per lane (`work-init` first), every file below it ending `.golden` (203/ADR-003, FF-20303). It holds directories, never files, so its direct children are a lane list, not a layer of modules." }),
  Object.freeze({ directory: "test/golden/fixtures", why: "203/00: `fixture-verb.mjs`, the golden harness's self-test subject, a script that writes what a spec file tells it to. 204/02 adds `user-edit.mjs`, the script a golden step runs to edit a file as a user would between two verbs (204/ADR-001 §5). Two members, below the flat-layer threshold." }),
  Object.freeze({ directory: "test/fixtures", why: "a fixture ROOT whose members live in subdirectories; its direct children are not a flat layer of suites." }),
  // The depth-2 layers the recursive walk surfaces that are UNDER the threshold. Each is a leaf
  // of a directory that already carries a row or an exemption, and each is re-checked for size
  // on every run by the same rule as every other exemption.
  Object.freeze({ directory: "test/fixtures/design-system", why: "198/02: one fixture import, `imported-mock/`, the shape `aof design-system mocks import` writes, which FF-19805 sweeps so it is never vacuous. Data a control reads, not a layer of modules, and a directory with no file of its own." }),
  Object.freeze({ directory: "test/fixtures/graph", why: "one graph fixture — data a suite reads, not a layer of modules, and the only member of its parent that is a directory at all." }),
  Object.freeze({ directory: "test/fixtures/rubric-reports", why: "eight rubric report fixtures — data the rubric suites read, not a layer of modules." }),
  Object.freeze({ directory: "test/integration/support", why: "seven integration helpers, under the threshold." }),
  Object.freeze({ directory: "test/integration", why: "four integration suites plus their subdirectories — a bounded layer under the threshold." }),
  Object.freeze({ directory: "test/support/runtime-loop", why: "154/11: one isolated runtime lifecycle fixture shared by the existing integration feature and explicit verification preparation tool; below the flat-layer threshold. The support root and both integration ceilings stay unchanged." }),
  // 119/03 — the first subject directory under `test/support/`, and the row above asked for it by
  // name: `test/support` was at its ceiling of 68 and its `why` says a 69th belongs in a subject
  // directory rather than beside the other 68. Two helpers answer one question — where a suite
  // lives, and whether it is registered — so they are that directory. Exempt on SIZE, and leg 6
  // re-checks the claim: a third file here is admissible, a ninth is a row.
  Object.freeze({ directory: "test/support/workspace", why: "142 workspace migration: copied-work-runtime.mjs owns isolated source/workspace mutation fixtures; one member below the flat-layer threshold." }),
  Object.freeze({ directory: "test/support/registration", why: "the two suite-location helpers — `registration-surface.mjs` (where a suite may be registered) and `cited-suite-path.mjs` (where a cited suite resolves). One question, two readers, well under the threshold." }),
  // 129/04 — the third subject directory under `test/support/`, born for the same reason the two
  // above were: `test/support` is at its ceiling and its row asks that the next helper land by
  // subject. One member, the wave's real-repo fixture; leg 6 re-checks the size claim on every run.
  Object.freeze({ directory: "test/support/loop", why: "milestone 129 story 04: `lane-fixture.mjs`, the wave tick's fixture — a REAL git repo carrying a milestone whose stories the loop fans into worktree lanes, plus the injected child, registry, timers and signal seams the wave is driven through. One member, well under the threshold; a second helper here is admissible, a ninth is a row. Milestone 160 story 01 adds `git-fake.mjs`, the in-memory git model behind the same exec port that `withLaneRepo({ git: 'fake' })` seeds, so the loop suites whose subject is not git spawn no git (160/ADR-002). Two members, under the threshold. Milestone 222 story 02 adds `code-review-fixture.mjs`, the loop's independent code review driven through the real loop body and run store with the sessions as doubles, which the review-bound suite's three task blocks share. Three members, under the threshold." }),
  Object.freeze({ directory: "test/support/workflow", why: "story 125 (at review): the ONE read boundary for a static lint over a checked-in GitHub Actions workflow — `workflow-lint.mjs` (CRLF normalisation, then the per-line comment strip, in that order for a measured reason). Two readers, the Pages lint and the release lint it was copied from. A subject directory rather than a 69th flat sibling because the `test/support` row above asks exactly that of the next helper; one member, well under the threshold." }),
]);

// ── THE LISTING ──────────────────────────────────────────────────────────────────────────
// A flat array of `{ dir, name, kind }` over `src`, `test` and each of their direct
// subdirectories. It is DATA, which is what lets a probe synthesize one and hand it to the
// same detector the real assertion uses.
export async function readTreeListing(roots = [...workspaceSourceRoots(repoRoot).map(entry => entry.directory), "packages/acd/assets", "packages/core/assets", "test", ...workspaceTestInventory(repoRoot).filter(owner => owner.native.length || owner.suites.length).map(owner => path.relative(repoRoot, path.join(owner.directory, "test")).replaceAll("\\", "/"))]) {
  // RECURSIVE, and that is a correction rather than a flourish (119/01 review). This descended
  // one level, so a directory at depth 2 was invisible to leg 2 — while the rows below tell the
  // next two stories to put their partitions at exactly that depth. A control that meters flat
  // layers and cannot see one level down is item 78's blind spot rebuilt inside its own remedy.
  const listing = [];
  const walk = async (rel, depth = 1) => {
    for (const entry of await readdir(path.join(repoRoot, rel), { withFileTypes: true })) {
      listing.push({ dir: rel, name: entry.name, kind: entry.isDirectory() ? "dir" : "file" });
      // The guard is on the CURRENT directory, not the child: `packages/acd/assets/` is itself a row and
      // must be listed, and it is its SUBTREE that is out of scope.
      if (entry.isDirectory() && (depth < LAYER_DEPTH || roots.some(root => root !== "test" && (rel === root || rel.startsWith(root + "/")))) && !SUBTREE_OUT_OF_SCOPE.has(rel)) {
        await walk(`${rel}/${entry.name}`, depth + 1);
      }
    }
  };
  for (const root of roots) await walk(root);
  return listing;
}

function layersIn(listing) {
  const layers = new Map();
  for (const entry of listing) {
    if (!layers.has(entry.dir)) layers.set(entry.dir, []);
    layers.get(entry.dir).push(entry);
  }
  return layers;
}

/**
 * THE SHIPPED DETECTOR. Returns `{ violations, report }` — the violations are the refusals, the
 * report is the non-failing summary a green run leaves behind as evidence rather than silence.
 */
export function sourceDirectoryBudget(listing, table = SOURCE_DIRECTORY_BUDGETS, exemptions = SOURCE_DIRECTORY_EXEMPTIONS) {
  const layers = layersIn(listing);
  const budgets = new Map((table ?? []).map((entry) => [entry.directory, entry]));
  const exempt = new Map((exemptions ?? []).map((entry) => [entry.directory, entry]));
  const violations = [];
  const rows = [];

  const measure = (directory, counts) => {
    const entries = layers.get(directory);
    if (entries == null) return null;
    const predicate = COUNTING_RULES[counts] ?? COUNTING_RULES["direct-children"];
    return entries.filter((entry) => entry.kind === "file" && predicate(entry.name)).length;
  };

  // (1) EVERY ROW, against the tree. A subject that is gone is a failure, never a skip.
  for (const budget of table ?? []) {
    const measured = measure(budget.directory, budget.counts);
    if (measured === null) {
      violations.push({
        directory: budget.directory,
        measured: null,
        ceiling: budget.ceiling,
        message: `${budget.directory}/ is named in this gate's table and is NOT in the tree. A budgeted subject that no longer exists is a FAILURE, not a skip: the table and the tree must agree in both directions, and a row guarding a directory nobody has reads green while guarding nothing (ADR-009 leg 4).`,
      });
      rows.push({ directory: budget.directory, measured: null, ceiling: budget.ceiling, allowance: budget.allowance });
      continue;
    }
    if (measured > budget.ceiling) {
      violations.push({
        directory: budget.directory,
        measured,
        ceiling: budget.ceiling,
        message: `${budget.directory}/ holds ${measured} counted children, over its ceiling of ${budget.ceiling}. ${budget.why} Raising this number is a decision that needs a stated reason in this table — not a diff.`,
      });
    } else if (measured < budget.ceiling) {
      violations.push({
        directory: budget.directory,
        measured,
        ceiling: budget.ceiling,
        message: `${budget.directory}/ holds ${measured} counted children, BELOW its ceiling of ${budget.ceiling}: ${budget.ceiling - measured} freed slot(s). A layer that shrinks must LOWER its row — a freed slot left in the ceiling is a silent permission for the next file, granted by the story that was removing one (ADR-009 leg 1, shrink-only).`,
      });
    }
    rows.push({ directory: budget.directory, measured, ceiling: budget.ceiling, allowance: budget.allowance });
  }

  // (2) BOTH DIRECTIONS. Every flat layer in the tree owes a row or a declared exemption — a
  //     table naming four of twenty-one passes silently on seventeen.
  for (const [directory, entries] of layers) {
    if (budgets.has(directory)) continue;
    const children = entries.filter((entry) => entry.kind === "file").length;
    const exemption = exempt.get(directory);
    if (exemption == null) {
      violations.push({
        directory,
        measured: children,
        ceiling: null,
        message: `${directory}/ is a flat layer under src/ or test/ holding ${children} direct children, and it is in neither this gate's table nor its exemption list. Every flat layer is a row or a declared exemption — a table naming some of them passes silently on the rest, which is the measured blind spot item 78 names (ADR-009 leg 2).`,
      });
      continue;
    }
    if (children > FLAT_LAYER_THRESHOLD) {
      violations.push({
        directory,
        measured: children,
        ceiling: null,
        message: `${directory}/ is EXEMPT on the claim that it is a small layer, and it now holds ${children} direct children — over the threshold of ${FLAT_LAYER_THRESHOLD}. An exemption is a claim about size and this one has stopped being true: it owes a ROW with a ceiling and a reason. An exemption list that grows a member instead of a row whenever a layer becomes inconvenient is the named way to quietly undo this control.`,
      });
    }
  }

  // (3) …and an exemption naming a directory nobody has is the same failure a stale row is.
  for (const exemption of exemptions ?? []) {
    if (layers.has(exemption.directory)) continue;
    violations.push({
      directory: exemption.directory,
      measured: null,
      ceiling: null,
      message: `${exemption.directory}/ is named in this gate's exemption list and is NOT in the tree. A stale exemption is a stale row with less to show for it.`,
    });
  }

  const report = {
    rows,
    layersSeen: layers.size,
    entriesScanned: listing.length,
    filesCounted: rows.reduce((sum, row) => sum + (row.measured ?? 0), 0),
    exemptions: (exemptions ?? []).map((entry) => entry.directory),
  };
  return { violations, report };
}

/** The violations function by the name the register uses. Same detector, no second copy. */
export function sourceDirectoryBudgetViolations(listing, table = SOURCE_DIRECTORY_BUDGETS, exemptions = SOURCE_DIRECTORY_EXEMPTIONS) {
  return sourceDirectoryBudget(listing, table, exemptions).violations;
}

export const archTests = [
  {
    name: "arch/119 FF-11904: the real src/ and test/ trees are inside every declared ceiling, and the table and the tree agree in BOTH directions",
    run: async () => {
      const listing = await readTreeListing();
      const { violations, report } = sourceDirectoryBudget(listing);
      assert.deepEqual(
        violations.map((violation) => violation.message),
        [],
        "a flat layer is over, under, or outside its declared budget (see the message for the directory, the count and the ceiling)",
      );

      // NON-VACUITY (ADR-009 leg 3): the sweep says how much it saw, so a rename REDS a row
      // rather than emptying the loop and leaving a guard that guards nothing.
      assert.ok(report.entriesScanned > 1000, `the tree was actually walked: ${report.entriesScanned} directory entries`);
      assert.ok(report.layersSeen >= 21, `…across ${report.layersSeen} flat layers (the 21 the contract measures, at minimum)`);
      assert.ok(report.filesCounted > 1000, `…and ${report.filesCounted} files were counted into rows`);
      assert.equal(report.rows.length, SOURCE_DIRECTORY_BUDGETS.length, "every row in the table was measured");
      for (const row of report.rows) {
        // ZERO IS A COUNT, and since 119/03 it is a REACHABLE one. `test/` and `test/arch/` were
        // fully partitioned into subject directories, so the layer that used to hold 591 and 439
        // suites now holds none — and a ceiling of 0 is the strongest sentence this table can
        // write: the layer is emptied and may not regrow, because leg 1 fails on the FIRST file
        // to reappear there. What non-vacuity needs is that the layer was SEEN, which is exactly
        // what a non-null `measured` says; requiring it to be POSITIVE would have forced the story
        // that emptied the layer to leave a file behind to satisfy its own guard.
        assert.ok(Number.isInteger(row.measured), `${row.directory}: it was actually counted, not merely named`);
      }
    },
  },

  {
    name: "arch/119 FF-11904: the ceiling EQUALS the delivered count in every row — every allowance is declared, every one is zero, and every row states what the next growth should do instead",
    run: async () => {
      const listing = await readTreeListing();
      const { report } = sourceDirectoryBudget(listing);
      const measured = new Map(report.rows.map((row) => [row.directory, row.measured]));

      assert.ok(SOURCE_DIRECTORY_BUDGETS.length >= 4, "the table is populated and covers at least the four layers ADR-009 names");
      for (const budget of SOURCE_DIRECTORY_BUDGETS) {
        assert.ok(Number.isInteger(budget.ceiling) && budget.ceiling >= 0, `${budget.directory}: the ceiling is a non-negative integer (0 is what a fully partitioned layer measures — see the note on leg 1)`);
        assert.equal(budget.allowance, 0, `${budget.directory}: the entry DECLARES its allowance and it is 0 — a ceiling set above the delivered tree "for headroom" is the ratifying move 49's bad cut 4 names`);
        assert.ok(
          typeof budget.why === "string" && budget.why.length > 120,
          `${budget.directory}: the row carries a reason naming what the NEXT growth should do instead of adding a sibling`,
        );
        assert.ok(Object.hasOwn(COUNTING_RULES, budget.counts), `${budget.directory}: its counting rule is one of the declared ones, so the ceiling and the sweep cannot disagree`);
        assert.equal(budget.ceiling, measured.get(budget.directory), `${budget.directory}: the ceiling IS the delivered count, with no headroom`);
      }

      // The four layers ADR-009 names by name are rows, whatever else the table has grown to.
      for (const required of ["packages/core/src", "packages/core/src/application/bindings/commands", "test", "test/arch"]) {
        assert.ok(SOURCE_DIRECTORY_BUDGETS.some((budget) => budget.directory === required), `${required}/ is one of the four layers ADR-009 names, and it is a row`);
      }
      // …and this story's own two new directories are budgeted in the diff that creates them.
      // …and every directory this MILESTONE's moves create is budgeted in the diff that creates it —
      // 119/01's two, then 119/02's three. A family budgeted only once it has grown is 49's bad cut 4
      // one directory down, and this row is the reason `packages/core/src/commands/` itself was ever unmetered.
      for (const created of ["packages/mesh/src", "packages/work/src", "packages/core/src/application/bindings/commands/mesh", "packages/core/src/application/bindings/commands/assets", "packages/core/src/application/bindings/commands/graph"]) {
        assert.ok(SOURCE_DIRECTORY_BUDGETS.some((budget) => budget.directory === created), `${created}/ is created by this milestone's diff and budgeted in it`);
      }
    },
  },

  {
    name: "arch/119 FF-11904: every flat layer under src/ and test/ is a row or a declared exemption, and an exemption is a checked claim about SIZE rather than a curated list",
    run: async () => {
      const listing = await readTreeListing();
      const layers = layersIn(listing);
      const named = new Set([...SOURCE_DIRECTORY_BUDGETS.map((budget) => budget.directory), ...SOURCE_DIRECTORY_EXEMPTIONS.map((entry) => entry.directory)]);

      const unentered = [...layers.keys()].filter((directory) => !named.has(directory));
      assert.deepEqual(unentered, [], "every flat layer under src/ and test/ owes a row or a declared exemption");
      assert.ok(layers.size >= 21, `non-vacuity: ${layers.size} flat layers were enumerated`);

      for (const exemption of SOURCE_DIRECTORY_EXEMPTIONS) {
        const entries = layers.get(exemption.directory);
        assert.ok(entries != null, `${exemption.directory}/ is exempt and must exist — a stale exemption guards nothing`);
        const children = entries.filter((entry) => entry.kind === "file").length;
        assert.ok(
          children <= FLAT_LAYER_THRESHOLD,
          `${exemption.directory}/ is exempt on a size claim and holds ${children} direct children, over the threshold of ${FLAT_LAYER_THRESHOLD} — it owes a row`,
        );
        assert.ok(typeof exemption.why === "string" && exemption.why.length > 30, `${exemption.directory}: the exemption carries its own reason`);
      }
    },
  },

  {
    name: "arch/119 FF-11904: the detector FIRES on a synthesized sibling in a budgeted layer, and is quiet on the clean listing in the same lane — with nothing written to disk",
    run: async () => {
      const clean = await readTreeListing();
      // DERIVED from the table, not typed: the `packages/core/src/mesh` row moves when 119/04 splits the
      // god-node inside it, and a probe that hard-codes today's count fails then for a reason
      // that has nothing to do with the property it exists to prove.
      const row = SOURCE_DIRECTORY_BUDGETS.find((budget) => budget.directory === "packages/mesh/src");
      const planted = [...clean, { dir: row.directory, name: "a-new-flat-sibling.mjs", kind: "file" }];
      assert.notDeepEqual(planted, clean, "the plant LANDED — the synthesized listing differs from the clean one");

      const violations = sourceDirectoryBudgetViolations(planted);
      assert.ok(violations.length >= 1, "a new sibling in a budgeted layer fires the shipped detector");
      const fired = violations.find((violation) => violation.directory === row.directory);
      assert.ok(fired != null, `the refusal names the directory: ${JSON.stringify(violations)}`);
      assert.equal(fired.measured, row.ceiling + 1, "…and the measured count it saw");
      assert.equal(fired.ceiling, row.ceiling, "…and the ceiling it was over");
      assert.deepEqual(sourceDirectoryBudgetViolations(clean), [], "…and the CLEAN listing, in this same lane, returns none");

      // The plant is a value in this process. Nothing was created, so nothing can be left behind.
      const after = await readTreeListing();
      assert.equal(after.length, clean.length, "no directory or file was created on disk to produce the violation");
    },
  },

  {
    name: "arch/119 FF-11904: a renamed budgeted directory REDS its row rather than emptying it, and a shrunk layer must lower its row",
    run: async () => {
      const clean = await readTreeListing();

      // (a) THE RENAME. `packages/core/src/mesh` becomes `packages/core/src/meshes` in the listing; the row must fail naming
      //     the subject it could not find, never pass on an empty sweep (ADR-009 legs 3 and 4).
      const renamed = clean.map((entry) => {
        if (entry.dir === "packages/mesh/src") return { ...entry, dir: "packages/core/src/meshes" };
        if (entry.dir === "packages/core/src" && entry.name === "mesh") return { ...entry, name: "meshes" };
        return entry;
      });
      assert.notDeepEqual(renamed, clean, "the rename LANDED in the synthesized listing");
      const renameViolations = sourceDirectoryBudgetViolations(renamed);
      assert.ok(
        renameViolations.some((violation) => violation.directory === "packages/mesh/src" && /NOT in the tree/u.test(violation.message)),
        `the sweep fails naming the budgeted subject it could not find: ${JSON.stringify(renameViolations.map((violation) => violation.directory))}`,
      );

      // (b) THE SHRINK. A layer below its ceiling must lower the row — a freed slot left in the
      //     ceiling is a silent permission for the next file.
      // Any member of the layer, chosen from the listing — naming one couples the probe to a file
      // that a later story is free to rename.
      const member = clean.find((entry) => entry.dir === "packages/mesh/src" && entry.kind === "file");
      const shrunk = clean.filter((entry) => !(entry.dir === member.dir && entry.name === member.name));
      assert.equal(shrunk.length, clean.length - 1, "the removal LANDED in the synthesized listing");
      const shrinkViolations = sourceDirectoryBudgetViolations(shrunk);
      const freed = shrinkViolations.find((violation) => violation.directory === "packages/mesh/src");
      assert.ok(freed != null && /freed slot/u.test(freed.message), `a shrunk layer fails until its row is lowered: ${JSON.stringify(shrinkViolations.map((violation) => violation.message))}`);
      const lowered = SOURCE_DIRECTORY_BUDGETS.map((budget) => (budget.directory === "packages/mesh/src" ? { ...budget, ceiling: budget.ceiling - 1 } : budget));
      assert.deepEqual(sourceDirectoryBudgetViolations(shrunk, lowered), [], "…and lowering the row to the new measured count clears it");

      // (c) …and RAISING a row never clears anything: the raise is itself the finding.
      const raised = SOURCE_DIRECTORY_BUDGETS.map((budget) => (budget.directory === "packages/mesh/src" ? { ...budget, ceiling: budget.ceiling + 1 } : budget));
      assert.ok(
        sourceDirectoryBudgetViolations(clean, raised).some((violation) => violation.directory === "packages/mesh/src"),
        "raising a row above its measured count never clears anything — the headroom IS the finding",
      );
    },
  },

  {
    name: "arch/119 FF-11904: an unentered layer and an exemption that has outgrown its claim both fire on the shipped detector",
    run: async () => {
      const clean = await readTreeListing();

      // (a) a flat directory added later with NO entry: the sweep fails naming it and its count.
      const added = [...clean, { dir: "packages/core/src", name: "panels", kind: "dir" }, { dir: "packages/core/src/panels", name: "panels.mjs", kind: "file" }];
      const addedViolations = sourceDirectoryBudgetViolations(added);
      const unentered = addedViolations.find((violation) => violation.directory === "packages/core/src/panels");
      assert.ok(unentered != null, `a new flat layer with no entry fires: ${JSON.stringify(addedViolations.map((violation) => violation.directory))}`);
      assert.equal(unentered.measured, 1, "…naming the directory and its count");

      // (b) an EXEMPT layer that crosses the threshold owes a row, and the list cannot absorb it.
      const grown = [...clean];
      for (let index = 0; index <= FLAT_LAYER_THRESHOLD; index += 1) grown.push({ dir: "packages/core/src/spine", name: `grown-${index}.mjs`, kind: "file" });
      const grownViolations = sourceDirectoryBudgetViolations(grown);
      assert.ok(
        grownViolations.some((violation) => violation.directory === "packages/core/src/spine" && /owes a ROW/u.test(violation.message)),
        `an exemption that has outgrown its size claim fires: ${JSON.stringify(grownViolations.map((violation) => violation.directory))}`,
      );
      assert.deepEqual(sourceDirectoryBudgetViolations(clean), [], "…and the CLEAN listing, in this same lane, returns none");
    },
  },

  // ── milestone 138 / story 00, task 01 — the terminal family is founded and registered ──────────
  {
    name: "138/00 task01 — terminal exemptions remain declared; 154/04 adds one owned Codex settings module without allowance",
    run: async () => {
      const planned = {
        "packages/execution/src/terminal": ["screen.mjs", "session-screen.mjs", "claude-screens.mjs"],
        "test/terminal": ["index.mjs", "screen-model", "session-screen-ready", "session-screen-verdicts", "session-screen-evidence", "claude-screens-registry"],
        "test/arch/terminal": ["index.mjs", "acd-screen-has-one-reader", "acd-screen-registry-is-recorded"],
      };
      // 215 — the recordings outgrew the exemption with `trust.permissions`: a row now, citing 138/ADR-001.
      const screens = SOURCE_DIRECTORY_BUDGETS.find((budget) => budget.directory === "test/fixtures/claude-screens");
      assert.ok(screens != null && screens.ceiling === 9 && screens.allowance === 0, "test/fixtures/claude-screens/ is a row at its delivered count");
      assert.match(screens.why, /138\/ADR-001/u);
      for (const member of ["ready", "first-run", "usage-limit", "trust", "mcp-approval", "login", "ready.classic", "mcp-approval.multi", "trust.permissions"]) assert.ok(screens.why.includes(`\`${member}`), `the row names ${member}`);
      for (const [directory, members] of Object.entries(planned)) {
        const exemption = SOURCE_DIRECTORY_EXEMPTIONS.find((entry) => entry.directory === directory);
        assert.ok(exemption != null, `${directory}/ is a declared exemption`);
        assert.match(exemption.why, /138\/ADR-001/u, `${directory}: the exemption cites 138/ADR-001`);
        for (const member of members) assert.ok(exemption.why.includes(`\`${member}`), `${directory}: the exemption names ${member}`);
        assert.equal(SOURCE_DIRECTORY_BUDGETS.some((budget) => budget.directory === directory), false, `${directory}/ is an exemption, not a row`);
      }
      const srcRow = SOURCE_DIRECTORY_BUDGETS.find((budget) => budget.directory === "packages/core/src");
      assert.deepEqual({ ceiling: srcRow.ceiling, allowance: srcRow.allowance }, { ceiling: 32, allowance: 0 }, "154/04 adds codex-settings beside claude-settings after Plan 06 retired root forwards; 169/01 adds the integration registry; 179/02 adds the practices registry; 183/ADR-001 adds the issue store; chore 207 adds the methodology registry; no growth allowance");
      assert.deepEqual(sourceDirectoryBudgetViolations(await readTreeListing()), [], "the budget's own run over the live tree is green");
    },
  },
  {
    name: "138/00 task01 outline — the terminal exemptions hold only while the family stays small, and a family that is gone is a stale exemption",
    run: async () => {
      const clean = await readTreeListing();
      // The live listing with `directory` replaced by `count` synthesized files, or removed (null).
      const withLayer = (directory, count) => {
        const cut = directory.lastIndexOf("/");
        const parent = directory.slice(0, cut);
        const name = directory.slice(cut + 1);
        const rest = clean.filter((entry) => entry.dir !== directory && !(entry.dir === parent && entry.name === name));
        if (count == null) return rest;
        const files = Array.from({ length: count }, (_, index) => ({ dir: directory, name: `member-${index}.mjs`, kind: "file" }));
        return [...rest, { dir: parent, name, kind: "dir" }, ...files];
      };
      const rows = [
        { directory: "packages/execution/src/terminal", count: 3, fires: null },
        { directory: "packages/execution/src/terminal", count: 8, fires: null },
        { directory: "packages/execution/src/terminal", count: 9, fires: /owes a ROW/u },
        { directory: "test/terminal", count: 9, fires: /owes a ROW/u },
        { directory: "test/fixtures/claude-screens", count: 9, fires: null },
        { directory: "test/fixtures/claude-screens", count: 10, fires: /over its ceiling/u },
        { directory: "packages/execution/src/terminal", count: null, fires: /NOT in the tree/u },
      ];
      for (const row of rows) {
        const label = `${row.directory}/ ${row.count == null ? "absent" : `holding ${row.count} direct files`}`;
        const named = sourceDirectoryBudgetViolations(withLayer(row.directory, row.count)).filter((violation) => violation.directory === row.directory);
        if (row.fires == null) {
          assert.deepEqual(named, [], `${label}: no violation`);
        } else {
          assert.equal(named.length, 1, `${label}: exactly one violation, naming the directory`);
          assert.match(named[0].message, row.fires, label);
        }
      }
    },
  },
  {
    name: "138/00 task01 — the terminal suites are registered through two indexes and one registry import each, and each index spreads every suite it imports and reads no directory",
    run: async () => {
      // Line-wise and CRLF-tolerant: a binding is spread when a line is exactly `...<binding>` with or
      // without its trailing comma.
      const lines = (text) => text.split(/\r?\n/u).map((line) => line.trim());
      const spreads = (text, binding) => lines(text).filter((line) => line === `...${binding}` || line === `...${binding},`).length;
      const runner = await readFile(path.join(repoRoot, "scripts", "test.mjs"), "utf8");
      // The specifier is counted, and the binding named, as 131/02 does: FF-11901 keeps the one
      // import extractor in `test/support/module-family.mjs`.
      for (const [index, binding] of [["../test/terminal/index.mjs", "terminalTests"], ["../test/arch/terminal/index.mjs", "archTerminalTests"]]) {
        assert.equal(runner.split(`"${index}"`).length - 1, 1, `scripts/test.mjs imports ${index} exactly once`);
        assert.ok(lines(runner).includes(`import { tests as ${binding} } from "${index}";`), `…as ${binding}`);
        assert.equal(spreads(runner, binding), 1, `…and spreads what it exports (${binding}) once`);
      }
      for (const index of ["test/terminal/index.mjs", "test/arch/terminal/index.mjs"]) {
        const source = await readFile(path.join(repoRoot, index), "utf8");
        assert.doesNotMatch(source, /readdir/u, `${index} decides nothing by readdir`);
        const bindings = lines(source).map((line) => /^import \{ (?:\w+ as )?(\w+) \} from "\.\/[^"]+\.test\.mjs";$/u.exec(line)?.[1]).filter(Boolean);
        assert.ok(bindings.length > 0, `${index} imports its suites`);
        for (const binding of bindings) assert.equal(spreads(source, binding), 1, `${index} spreads ${binding} once`);
      }
    },
  },
  {
    // 191/07 task03 (131/10 R1: a new module in a swept family names the sweep's control in `files:`):
    // the `test/discord` exemption is a claim about its members, so its reason names every suite in it.
    name: "191/07 task03 — the test/discord exemption's reason names each of its suites, discord-buttons among them",
    run: async () => {
      const row = SOURCE_DIRECTORY_EXEMPTIONS.find((entry) => entry.directory === "test/discord");
      assert.ok(row != null, "NOT FOUND: the test/discord exemption");
      const suites = (await readdir(path.join(repoRoot, "test", "discord"))).filter((name) => name.endsWith(".test.mjs")).map((name) => name.slice(0, -".test.mjs".length));
      assert.ok(suites.includes("discord-buttons"), `NON-VACUOUS: test/discord holds discord-buttons.test.mjs — found ${suites.join(", ")}`);
      const unnamed = (why) => suites.filter((stem) => !why.includes(`\`${stem}\``));
      assert.deepEqual(unnamed(row.why), [], `the test/discord row's reason names each suite as \`<name>\` — it leaves out ${unnamed(row.why).join(", ")}`);
      assert.deepEqual(unnamed(row.why.replaceAll("`discord-buttons`", "the buttons suite")), ["discord-buttons"], "red probe: a reason that drops discord-buttons is caught, by name");
    },
  },
];
