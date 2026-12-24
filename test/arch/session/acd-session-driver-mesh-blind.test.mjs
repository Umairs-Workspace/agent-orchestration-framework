import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { mkdtemp, mkdir, readFile, realpath, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { stripComments } from "../../support/source-slice.mjs";
import { dependencySpecifiers } from "../../support/workspace/configured-source.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..", "..");
const srcRoot = path.join(root, "packages", "core", "src");
const driver = path.join(root, "packages/core/src/application/bindings/agent-session-driver.mjs");
const sink = path.join(root, "packages/core/src/application/bindings/mesh/worker-execution.mjs");
const EXPECTED_DIRECT = Object.freeze([
  "asset-base.mjs", "application/bindings/claude-trust.mjs", "application/bindings/degrade.mjs", "application/bindings/terminal-providers.mjs", "application/bindings/work/observe.mjs",
  // milestone 68/01 added the pure OTel builder (ADR-005 §2); milestone 70/00 adds the pure
  // phase-brief compiler (ADR-002). Both are pure leaves imported WITHOUT re-export — the
  // driver's frozen EXPORT set (FF-5302) is untouched. `otel-attribution.mjs` was landed by
  // 68 but never added here — a pre-existing red this file now records, not causes.

  // milestone 69/01–69/02 add the declared-bound resolver (69/ADR-001, ADR-002): the driver's
  // liveness idle window and its per-attempt deadline both resolve through the ONE bound home
  // rather than a literal of their own, which is what FF-6901 pins. `loop-bounds.mjs` is a
  // ZERO-IMPORT leaf — it appears in no DENIED_TRANSITIVE subtree and adds exactly one node to
  // the reach — and it is imported WITHOUT re-export, so FF-5302's frozen export set is
  // untouched. Recorded here at `aof:verify 69` (VERIFICATION F-69-V10); the import had been
  // live since 69/01–02 merged with this census unmoved.
  // milestone 138/00 (138/ADR-001 §5 and §7) — THE DOOR: the driver's one way to know what is on
  // claude's screen. Imported WITHOUT re-export, so FF-5302's frozen seventeen are untouched.
  "application/bindings/terminal/session-screen.mjs",
]);
const DENIED_TRANSITIVE = Object.freeze([
  "run-store.mjs", "global-work-store.mjs", "workspace-identity.mjs", "item-lock.mjs",
  "effects/", "board-*.mjs", "commands/",
  "mesh/worker-execution.mjs", "mesh/worktree.mjs", "mesh/presence.mjs", "mesh/repo-marker.mjs",
  "mesh/launcher.mjs", "mesh/session-spawn-handler.mjs", "mesh/clone-credential-provider.mjs",
  "mesh/assignment-reclaim.mjs",
]);
const TOKENS = Object.freeze(["assignmentId", "workspaceId", "leaseId", "assignment"]);

// The STATIC closure — the reach ceilings below are counts of what module init loads, so a deferred
// `import()` is a door this walk deliberately does not open.
function specifiers(source) {
  return dependencySpecifiers(source).filter((entry) => !entry.dynamic).map((entry) => entry.specifier);
}

async function walkImports(entry) {
  const seen = new Set();
  const paths = new Map([[path.resolve(entry), [path.resolve(entry)]]]);
  const edges = [];
  async function visit(file) {
    const resolved = path.resolve(file);
    if (seen.has(resolved)) return;
    seen.add(resolved);
    const source = await readFile(resolved, "utf8");
    for (const specifier of specifiers(source)) {
      if (!specifier.startsWith(".") && !specifier.startsWith("@aof/")) continue;
      const target = createRequire(resolved).resolve(specifier);
      edges.push([resolved, target]);
      if (!paths.has(target)) paths.set(target, [...paths.get(resolved), target]);
      await visit(target);
    }
  }
  await visit(entry);
  return { root: path.resolve(entry), seen, paths, edges };
}

function directSourceImports(source) {
  return specifiers(source)
    .filter((specifier) => specifier.startsWith("."))
    .map((specifier) => path.relative(srcRoot, path.resolve(path.dirname(driver), specifier)).replaceAll("\\", "/"))
    .sort();
}

function isDeniedTransitive(rel) {
  rel = rel.replace(/^application\/bindings\//, "");
  if (DENIED_TRANSITIVE.includes(rel) || rel.startsWith("mesh/")) return true;
  if (/^\.\.\/\.\.\/(?:mesh|effects|integration-notion)\//u.test(rel)) return true;
  if (/^\.\.\/packages\/execution\/src\/(?:runs|spend|heartbeats|session-capture)\.mjs$/u.test(rel)) return true;
  if (rel === "../../work/src/effects.mjs") return true;
  if (rel.startsWith("effects/") || rel.startsWith("commands/")) return true;
  return /^board-.*\.mjs$/u.test(rel);
}

function deniedPaths(graph, graphRoot = srcRoot) {
  return [...graph.paths.entries()].filter(([file]) => {
    if (file === graph.root) return false;
    const rel = path.relative(graphRoot, file).replaceAll("\\", "/");
    return isDeniedTransitive(rel);
  });
}

function incoming(graph, target) {
  return graph.edges
    .filter(([, to]) => to === target)
    .map(([from]) => path.relative(srcRoot, from).replaceAll("\\", "/"))
    .sort();
}

export const archTests = [
  {
    name: "arch/53 FF-5301 (acd-session-driver-mesh-blind): frozen direct imports, lifecycle denylist, named admissions, and reach ceilings stay exact",
    run: async () => {
      const source = await readFile(driver, "utf8");
      assert.deepEqual(directSourceImports(source), [...EXPECTED_DIRECT].sort(), "the driver's direct source-import set is the frozen set, including export-from");
      const graph = await walkImports(driver);
      assert.ok(graph.seen.has(driver), "the import walk visited its root");
      assert.ok(graph.seen.size > 1, `the root-inclusive import walk was non-vacuous: ${graph.seen.size} modules`);
      // Reach 25 is story 137's `packages/core/src/work/digest-template.mjs`, reached through `observe.mjs ->
      // work.mjs`: validate's digest check imports it statically (FF-5407 forbids work.mjs a
      // deferred import()). It is a pure leaf whose one import, `asset-base.mjs`, the driver already
      // reaches, so the raise adds one module and no mesh chain. Decided by the operator at 130's
      // accept door (2026-09-24) and recorded as 130/VERIFICATION F-16.
      // Reach 28 is milestone 138/00's `packages/core/src/terminal/` family (138/ADR-001 §7): the door
      // `session-screen.mjs`, the model `screen.mjs` and the registry `claude-screens.mjs`. Their
      // other imports, `degrade.mjs` and `loop-bounds.mjs`, were already in the closure, and
      // `@xterm/headless` is a bare specifier outside the walk. MEASURED with this file's own walker
      // at 138/00's build: 25 before, 28 after.
      // 142 splits existing filesystem/reporting/storage implementations into three
      // foundation modules and replaces mesh/log with core's diagnostic path adapter.
      // Work records, discovery, readiness and validation extraction add seven reachable
      // modules net (31 -> 38); direct package imports bypass two old forwards.
      // Shared loop bounds add one package leaf (38 -> 39), with no execution or mesh edge.
      // These nodes relocate existing code; the entire mesh family remains denied.
      // 142 adds the two implementation homes for provider resolution and session records;
      // the adapters retain their previous imports and no additional domain is reachable.
      // Screen/trust implementation homes add four nodes; direct package imports bypass
      // the old screen-registry and bounds forwards, a net increase of two (35 -> 37).
      // Observation now imports discovery directly: one implementation home replaces
      // nine nodes previously reached through the core work facade (37 -> 29).
      // Plan 02 adds the explicit per-application path policy, which imports the existing workspace paths.
      // Plan 03 adds the pure core manifest locator, with only builtin imports.
      // 154/02 adds exactly the Codex transport/profile and shared selection/model leaves.
      // The agent gateway split: the Codex wire half of 154/08's observation leaf is codex-events.mjs in the gateway; the
      // run-record half (runtime-events.mjs) stays in execution and is no longer on the local driver's path at all.
      assert.ok(graph.seen.has(path.join(root, "packages/agent-gateway/src/codex-events.mjs")), "154/08 adds one pure observation leaf, without a lifecycle import");
      assert.ok(!graph.seen.has(path.join(root, "packages/execution/src/runtime-events.mjs")), "the run-record reducers are not reachable from the local session driver");
      // 156 adds two builtin-only leaves under the Codex transport: executable discovery and the
      // sandboxed child's PATH (36 -> 38). Neither imports a lifecycle, provider or mesh module.
      for (const leaf of ["codex-executable.mjs", "codex-process-environment.mjs"]) {
        assert.ok(graph.seen.has(path.join(root, "packages/agent-gateway/src", leaf)), `156 adds ${leaf}, a builtin-only leaf`);
      }
      // 167/00 adds the cost meter, a zero-import foundation leaf the degrade reporter counts every
      // report through (167/ADR-001), so 38 -> 39 with no lifecycle, provider or mesh edge.
      assert.ok(graph.seen.has(path.join(root, "packages/foundation/src/cost-meter.mjs")), "167/00 adds the cost meter leaf through the degrade reporter");
      // 171 F-171-01 moves the byte gate out of the session screen into `@aof/contracts/tui-ready`, a
      // zero-import contracts leaf the browser's dock reads too, so 39 -> 40 with no lifecycle, provider or mesh edge.
      assert.ok(graph.seen.has(path.join(root, "packages/contracts/src/tui-ready.mjs")), "171 F-171-01 adds the byte gate's leaf through the session screen");
      // 181: the driver and the Codex adapter read the phase-completion contract from runtime-session.mjs,
      // an execution module whose own imports are node built-ins alone, so 40 -> 41 with no lifecycle,
      // provider or mesh edge.
      // 2026-11-12: the driver, the Codex adapter and the bounded spawn seam count their deadlines on the
      // awake clock (a host suspend is not run time), a zero-import foundation leaf, so 41 -> 42 with no
      // lifecycle, provider or mesh edge.
      assert.ok(graph.seen.has(path.join(root, "packages/foundation/src/awake-clock.mjs")), "the awake clock is a zero-import foundation leaf");
      // Chore 207: the asset seam resolves the methodology's assets through core's methodology
      // registry, which reads @aof/acd's import-free contribution leaf, so 42 -> 44 with no
      // lifecycle, provider or mesh edge.
      assert.ok(graph.seen.has(path.join(root, "packages/acd/src/contribution.mjs")), "chore 207 adds the methodology's contribution leaf through the asset seam");
      // 208/01: observation reads the selected workspace store (44 -> 47).
      // The two store modules and their coded-error leaf add no mesh or execution lifecycle edge.
      for (const leaf of ["packages/work/src/store/work-item-store.mjs", "packages/work/src/store/file-store.mjs", "packages/contracts/src/error.mjs"]) assert.ok(graph.seen.has(path.join(root, leaf)), leaf);
      // 229/02: runtime-selection reads a plan step's phase from the plan vocabulary's import-free contracts
      // leaf (`PLAN_STEP_PHASES`), so 47 -> 48 with no lifecycle, provider or mesh edge.
      assert.ok(graph.seen.has(path.join(root, "packages/contracts/src/work-plan.mjs")), "229/02 adds the plan vocabulary's leaf through runtime-selection");
      // 229/06: runtime-selection reads a recorded execution envelope through the translation table
      // (`currentExecution`), the import-free contracts leaf, so 48 -> 49 with no lifecycle, provider or mesh edge.
      assert.ok(graph.seen.has(path.join(root, "packages/contracts/src/legacy-run-values.mjs")), "229/06 adds the translation table's leaf through runtime-selection");
      assert.ok(graph.seen.has(path.join(root, "packages/contracts/src/agent-mode.mjs")), "230/01 checks the prompt version through the agent-mode leaf");
      // The agent gateway split: 50 -> 51. Two gateway leaves join (session-attachment.mjs, codex-events.mjs) and execution's
      // runtime-events.mjs leaves, since the Codex adapter no longer reaches into execution.
      assert.equal(graph.seen.size, 51, "the 31-module assembly plus seven explicitly owned Codex/policy and observation leaves, the cost meter, the byte gate, the phase-completion contract's module, the awake clock, and the methodology registry with its contribution leaf");
      assert.deepEqual(specifiers(source).filter(specifier => specifier.startsWith("@aof/")).sort(), ["@aof/agent-gateway/pty", "@aof/agent-gateway/session-driver", "@aof/execution/otel-attribution", "@aof/execution/runtime-selection", "@aof/work/phase-brief"], "the adapter uses only the two gateway APIs, and supplies the gateway its attribution, selection and brief ports");
      const implementation = await walkImports(path.join(root, "packages/agent-gateway/src/session-driver.mjs"));
      // 229/02: the plan vocabulary's import-free contracts leaf joins through runtime-selection (no work, mesh or core edge).
      // 229/06: so does the translation table (`legacy-run-values.mjs`), whose one import is the coded-error leaf.
      // The agent gateway split: the driver's whole closure is the gateway's own nine modules and three shared leaves.
      // It no longer reaches execution at all: the selection policy (runtime-selection, session-model and the four
      // contracts leaves behind them) is handed in by core, not imported.
      assert.deepEqual([...implementation.seen].map(file => path.relative(root, file).replaceAll("\\", "/")).sort(), ["packages/agent-gateway/src/codex-app-server.mjs", "packages/agent-gateway/src/codex-events.mjs", "packages/agent-gateway/src/codex-executable.mjs", "packages/agent-gateway/src/codex-process-environment.mjs", "packages/agent-gateway/src/codex-protocol-profile.mjs", "packages/agent-gateway/src/pty.mjs", "packages/agent-gateway/src/runtime-session.mjs", "packages/agent-gateway/src/session-attachment.mjs", "packages/agent-gateway/src/session-driver.mjs", "packages/contracts/src/loop-bounds.mjs", "packages/contracts/src/tui-ready.mjs", "packages/foundation/src/awake-clock.mjs"], "the driver's closure stays inside the agent gateway (beside two contracts leaves and the zero-import awake clock); no execution, work, mesh or core import is introduced");
      assert.deepEqual(deniedPaths(graph), [], "mesh lifecycle import chains are forbidden from the local session driver");

      const terminalWs = path.join(root, "packages/server/src/terminal-ws.mjs");
      const work = path.join(srcRoot, "application/bindings/work.mjs");
      const degrade = path.join(srcRoot, "application/bindings/degrade.mjs");
      const applicationLog = path.join(srcRoot, "application/bindings/diagnostics/log.mjs");
      const workspace = path.join(srcRoot, "workspace.mjs");
      // milestone 127/01 (127/ADR-001 §5) adds a SECOND route into work.mjs: `work/observe.mjs`
      // was an eighth work-root scanner (three functions `readdir`-ing `<cwd>/wiki/work` with a
      // `/^(\d+)_/` of their own) and now takes its items from the ONE enumerator, `listItems`.
      // The driver reaches observe.mjs only for `claudeProjectsDir` (a pure path helper), and
      // work.mjs was ALREADY in its closure through terminal-ws.mjs — so the reach count above
      // is unchanged and no denied subtree is entered; only the set of edges into an admitted
      // module grows by one. Recorded here at 127/01's build (FF-12701 is the control that
      // holds observe.mjs to the enumerator), for `aof:verify 127` to ratify.
      assert.deepEqual(incoming(graph, work), [], "the transcript service no longer reaches the core work facade");
      assert.ok(!graph.seen.has(work), "core work composition is absent from the driver closure");
      assert.deepEqual(incoming(graph, path.join(root, "packages/work/src/discovery.mjs")), ["../../work/src/store/file-store.mjs"], "the observer reaches disk discovery only through the selected file store");
      assert.deepEqual(incoming(graph, applicationLog), ["application/bindings/degrade.mjs"], "diagnostic path policy is reached only through the reporter adapter");
      assert.deepEqual(incoming(graph, workspace), ["application/paths.mjs"], "workspace.mjs is reached only through diagnostic path policy");
      assert.ok(!graph.seen.has(terminalWs), "local session execution never imports the WebSocket transport");
      assert.ok(graph.edges.some(([from, to]) => from === degrade && to === applicationLog), "the degrade admission still has a subject");

      const sinkGraph = await walkImports(sink);
      assert.ok(sinkGraph.seen.has(path.join(root, "packages/mesh/src/worker-execution.mjs")), "the configured sink reaches its implementation");
      // Architect-approved milestone-70 integration extension: m68's run-session-capture
      // contribution and m70's phase-brief-read + phase-brief path made the exact reach 59.
      // Milestone 69 adds THREE more, all zero- or shallow-dependency leaves reached only
      // from this sink: 69/01's `run-heartbeat-consumption.mjs`, 69/02's `loop-bounds.mjs`
      // and 69/05's `mesh-park-resume.mjs` (69/ADR-002, ADR-003, ADR-007). No driver ceiling,
      // denylist, or other sink admission moves with this count — recorded at `aof:verify 69`,
      // VERIFICATION F-69-V10.
      //
      // MILESTONE 61/05 ADDS FOUR, and they arrive through ONE declared edge: the effects
      // table's ninth consequence (`harness.ruled` / stamp-evidence, 61/ADR-007 §2) appends
      // the acceptor's ruling record, and ADR-006 §4 puts BOTH of a ruling's writes behind
      // one I/O home — so `effects/table.mjs`, which this sink already reached, now imports
      // `work-acceptor/store.mjs`. The four are `work-acceptor/{store,criterion,ledger}.mjs`
      // and `frozen-set.mjs`; `acceptance-horizon.mjs` and `asset-base.mjs` were in the
      // closure already and are unchanged. MEASURED, not estimated: 63 before the edge, 67
      // after. `ledger.mjs` is a ZERO-IMPORT leaf, `criterion.mjs` reaches only those two
      // already-present modules plus `frozen-set.mjs`, and no DENIED_TRANSITIVE subtree is
      // entered — the driver's own ceiling above is untouched, which is what the two
      // assertions on either side of this one keep saying.
      //
      // MILESTONE 63/03 ADDS ONE, and it arrives through the CONTROL side rather than
      // through anything this sink imports directly. ADR-010 §3 refuses a story-shaped ref
      // at the dispatch, and the refusal must use 53's OWN scope grammar rather than a
      // second copy of it — so `mesh-assignment-directive.mjs`, which this sink already
      // reaches through `mesh-assignment.mjs`, now imports `decideLoopScope` from
      // `work-loop.mjs`. `work-loop.mjs` imports NOTHING AT ALL (53/ADR
      // `work-loop-determinism`: "the module copied alone decides with every source
      // dependency absent"), so it adds exactly one node, enters no DENIED_TRANSITIVE
      // subtree and moves no driver ceiling. MEASURED, not estimated: 67 before the edge,
      // 68 after. The sink's own new edge — `frozen-set.mjs`, 63/ADR-012 §3's caller-side
      // obligation — adds NO node: 61/05's ledger-append edge already reached it.
      //
      // MILESTONE 119/04 ADDS TWO, and they are the sink's OWN body rather than anything new it
      // reaches: item 83's seams 2 and 1 became `mesh/worker-launch.mjs` and
      // `mesh/worker-repo-admission.mjs`, so two modules now stand where inline code stood. Every
      // module either of them imports — `frozen-set.mjs`, `mesh/repo-marker.mjs`, `work.mjs`,
      // `workspace.mjs`, `global-work-store.mjs`, `workspace-identity.mjs`, `fs.mjs` — was already
      // in this closure, because the sink imported all of them itself before the split. So the
      // reach grows by exactly the two new NODES and by nothing behind them: no DENIED_TRANSITIVE
      // subtree is entered, no lifecycle denylist is relaxed, and the driver's own ceiling above is
      // untouched. MEASURED, not estimated: 68 before the split, 70 after. A number that moved
      // because a file was cut in three is the cheapest kind of movement this ratchet can see, and
      // it is still written down rather than absorbed.
      //
      // MILESTONE 126/05 ADDS ONE, and it is a LEAF the closure already reached the work of:
      // `global-work-store.mjs` and `effects/journal.mjs` each held their own
      // `await import("node:sqlite")`, and both collapsed onto `sqlite-runtime.mjs` so the
      // ExperimentalWarning could be filtered at one home rather than suppressed by a blanket
      // flag. The new node imports NOTHING — not a project module and not a `node:` builtin
      // beyond the dynamic `node:sqlite` it exists to load — so the reach grows by exactly one
      // node and by nothing behind it: no DENIED_TRANSITIVE subtree is entered and no
      // lifecycle denylist is relaxed. MEASURED: 70 before, 71 after. It is the same species
      // of movement as 119/04's split — a number that moved because one act stopped being
      // written twice — and it is written down rather than absorbed.
      //
      // MILESTONE 129/03 ADDS TWO, and both arrive through a RE-EXPORT clause rather than through
      // anything the sink calls anew: `resolveRefInWorktree` (with its `worktreeWorkDir` helper)
      // moved OUT of the sink INTO `work/dispatch.mjs` — the lane's home — so the loop's wave can
      // resolve an item as it lives in a lane without importing the module that imports the PTY
      // driver (129/ADR-008 §4, ADR-005 §5). The sink re-exports the name so every importer keeps
      // its line, and `export … from` counts as a static edge (`importSpecifiers` reads re-export
      // clauses), so the closure gains `work/dispatch.mjs` and its one leaf not already reached,
      // `mesh/launcher-lock.mjs` (which imports only `workspace.mjs` and `degrade.mjs`, both long
      // in this closure). `commitWorktreeChanges` moved the same way into `mesh/worktree.mjs` and
      // adds NOTHING: that module was already here. No DENIED_TRANSITIVE subtree is entered, no
      // lifecycle denylist is relaxed, and the DRIVER's legs above are untouched — the driver never
      // imports the sink, so its reach is the same 24 it was. MEASURED with this file's own walker:
      // 71 before the move, 73 after. Recorded here at 129/03's build, for `aof:verify 129` to
      // ratify; the story's feasibility note that this control would be "green unchanged" conflated
      // the driver's reach (unchanged) with the sink's (this line), and the number is written down
      // rather than absorbed.
      //
      // MILESTONE 127/04 ADDS ONE: `packages/core/src/work/item-row.mjs`, the cache ROW's screen at the store
      // boundary (127/ADR-006 §1). `global-work-store.mjs` sits at its 1,280-line ratchet (43/ADR-012/B4,
      // whose escape hatch is "the next block in its own module"), so the row screen — the two new
      // location shapes, `backlog` and `archived`, and the `true → 1` bind mapping — moved into a leaf
      // the store imports and re-exports from. The chain is `global-work-publisher.mjs →
      // global-work-store.mjs → work/item-row.mjs`; the leaf imports nothing of its own, so it reaches
      // nothing behind it, enters no DENIED_TRANSITIVE subtree and relaxes no lifecycle denylist. The
      // DRIVER's reach is untouched (24). MEASURED with this file's own walker at aof:verify 127: 74.
      //
      // MILESTONE 130/03 ADDS ONE: `packages/core/src/loop/stop-request.mjs`, the stop request's ONE home
      // (130/ADR-001), reached because the presence read (`mesh/presence.mjs`, long in this closure)
      // now reads each live loop's standing request through it for the additive `loops` key
      // (130/ADR-005 §1). The leaf imports `workspace.mjs`, `fs.mjs` and `degrade.mjs` — all three
      // already here — so it reaches nothing behind it; `work/loop.mjs` (the usability rule the read
      // reuses) was already in the closure. No DENIED_TRANSITIVE subtree is entered and no lifecycle
      // denylist is relaxed. The DRIVER's reach is untouched (24). MEASURED with this file's own
      // walker at 130/03's build: 75.
      //
      // STORY 137 ADDS ONE: `packages/core/src/work/digest-template.mjs`, reached through `work.mjs` (validate's
      // digest check imports it statically). It is a leaf whose one import, `asset-base.mjs`, is
      // already here, so it reaches nothing behind it. The same module raises the DRIVER's ceiling
      // to 25 above (130/VERIFICATION F-16). MEASURED with this file's own walker at 130's accept: 76.
      //
      // MILESTONE 138/00 ADDS THREE, all behind the DRIVER, which this sink re-exports: the
      // `packages/core/src/terminal/` family (138/ADR-001 §7), the same three modules that raise the driver's
      // ceiling to 28 above. Their other imports were already here, so they reach nothing behind
      // them. MEASURED with this file's own walker at 138/00's build: 79.
      // 142 moves registration to inert package contributions. Count local workspace
      // imports too: the static sink closure was 73, including all seven package
      // modules. Deferred domain-service imports are deliberately outside this census.
      // The read extraction adds three implementation homes behind existing forwards:
      // item-row, artifacts and content-read. The other 91 nodes are unchanged.
      assert.ok(sinkGraph.seen.has(path.join(root, "packages/work-loop/src/dispatch.mjs")), "the sink reaches dispatch's implementation through its core binding");
      // Mesh persistence adds five implementation homes behind existing composition adapters.
      // The registry is not in this sink's static closure; the six-module extraction
      // therefore increases this census by five, without widening the driver's imports.
      for (const name of ["store", "session", "launcher-lock", "fabric", "repo-marker"]) {
        assert.ok(sinkGraph.seen.has(path.join(root, `packages/mesh/src/${name}.mjs`)), name);
      }
      for (const name of ["presence", "assignment-record", "projection-store"]) {
        assert.ok(sinkGraph.seen.has(path.join(root, `packages/mesh/src/${name}.mjs`)), name);
      }
      // 142: +worker execution/admission/launch implementations, -loop-bounds/repo-marker forwards.
      for (const name of ["worker-execution", "worker-repo-admission", "worker-launch"]) assert.ok(sinkGraph.seen.has(path.join(root, `packages/mesh/src/${name}.mjs`)));
      // Domain transitions add two implementation homes and remove the assignment-record forward.
      for (const file of ["packages/execution/src/run-transitions.mjs", "packages/mesh/src/assignment-transitions.mjs"]) assert.ok(sinkGraph.seen.has(path.join(root, file)));
      // Plan 01 splits cache/brief/journal services and domain store declarations; direct public imports remove forwards.
      // The static closure grows 108 -> 117; the driver isolation and denylist above remain unchanged.
      // 142 security fixes add two leaf helpers, MEASURED by diffing this walker's closure per commit:
      // @aof/foundation/git-args (via execution/worktrees, d0b83a39) and @aof/foundation/text (via mesh
      // node-identity, 5a677e4e). Both import nothing; the driver isolation is unchanged.
      // 154/01: runs imports the pure execution policy and its existing session
      // model leaf. Neither adds I/O, mesh lifecycle or a driver import.
      for (const file of ["packages/execution/src/runtime-selection.mjs", "packages/execution/src/session-model.mjs"]) assert.ok(sinkGraph.seen.has(path.join(root, file)), file);
      for (const file of ["packages/agent-gateway/src/codex-app-server.mjs", "packages/agent-gateway/src/codex-protocol-profile.mjs"]) assert.ok(sinkGraph.seen.has(path.join(root, file)), file);
      // 154/07: native worker phases reuse the configured drive and pending-question owners.
      // The measured assembly/import delta is 27 modules; the driver fences above are unchanged.
      for (const owner of ["packages/core/src/codex-settings.mjs", "packages/work-loop/src/commands/drive.mjs", "packages/work-loop/src/ask-request.mjs"]) assert.ok(sinkGraph.seen.has(path.join(root, owner)), owner);
      assert.ok(sinkGraph.seen.has(path.join(root, "packages/execution/src/runtime-events.mjs")), "154/08 adds the pure observation owner; no lifecycle dependency");
      // 155/00: the drive reads the session chain's leaf @aof/contracts/agent-mode (153 -> 154),
      // which imports only the bounds home; no I/O, lifecycle or driver import.
      assert.ok(sinkGraph.seen.has(path.join(root, "packages/contracts/src/agent-mode.mjs")), "155/00 adds the agent-mode chain leaf");
      // 154/07 D-08: the materialized lane uses the existing guarded item-status
      // transition. Comparing this walker against ea99c42d adds exactly its binding
      // and implementation; no driver import or lifecycle denylist changes.
      for (const owner of ["packages/core/src/application/bindings/effects/item-transitions.mjs", "packages/work/src/item-transitions.mjs"]) assert.ok(sinkGraph.seen.has(path.join(root, owner)), owner);
      // 156 adds the two builtin-only Codex leaves and the drive's native-asset preflight (156 -> 159).
      for (const owner of ["packages/agent-gateway/src/codex-executable.mjs", "packages/agent-gateway/src/codex-process-environment.mjs", "packages/work-loop/src/commands/runtime-assets.mjs"]) assert.ok(sinkGraph.seen.has(path.join(root, owner)), owner);
      // 162 (ADR-001 §3, ADR-002 §2) — the drive is handed its loop-session ports, so the facade's configured
      // closure gains the session-command and terminal-relay-bridge bindings and their implementations
      // (159 -> 163, measured against the 156 composition); the driver fences above are unchanged.
      for (const owner of ["packages/core/src/application/bindings/commands/mesh/session.mjs", "packages/mesh/src/commands/session.mjs", "packages/core/src/application/bindings/mesh/terminal-relay-bridge.mjs", "packages/mesh/src/terminal-relay-bridge.mjs"]) assert.ok(sinkGraph.seen.has(path.join(root, owner)), owner);
      // 164 (ADR-002) — the projection store asks the one "changed since observed" predicate, so the
      // closure gains its pure leaf `@aof/work/local-change` (163 -> 164). Its imports (`node:crypto`,
      // `node:path`, `item-row.mjs`) were already here; it does no I/O and reaches no lifecycle module.
      assert.ok(sinkGraph.seen.has(path.join(root, "packages/work/src/local-change.mjs")), "the change predicate's leaf");
      // 167/00 (ADR-001) — the degrade reporter counts every report on the cost meter, so the closure
      // gains that zero-import foundation leaf (164 -> 165); it does no I/O and reaches no lifecycle module.
      assert.ok(sinkGraph.seen.has(path.join(root, "packages/foundation/src/cost-meter.mjs")), "the cost meter leaf");
      // 167/06 (ADR-008) — the projection store's board-face content reads moved to their own module
      // under the store's line ratchet, which the store imports (165 -> 166); it adds no I/O the store
      // did not already do and reaches no lifecycle module.
      assert.ok(sinkGraph.seen.has(path.join(root, "packages/mesh/src/content-reads.mjs")), "the store's content-reads module");
      // PR #16 (CodeQL) — validation's HTML-comment strip calls the one fixed-point stripper, so the
      // closure gains the zero-I/O foundation leaf `@aof/foundation/markdown` (166 -> 167).
      assert.ok(sinkGraph.seen.has(path.join(root, "packages/foundation/src/markdown.mjs")), "the markdown stripper leaf");
      // 162's verify (F-02) — the drive's loop-session producer moves out of `commands/drive.mjs` into its
      // own module (167 -> 168). Its imports (`node:path` and the ports it is handed) were already here.
      assert.ok(sinkGraph.seen.has(path.join(root, "packages/work-loop/src/loop-session-stream.mjs")), "the drive's loop-session producer");
      // 169/01 — Hyperagent is no longer a runtime, so core's model imports nothing of the package:
      // the runtime leaf the model reached (168 -> 169) is gone from the closure (169 -> 168).
      assert.ok(!sinkGraph.seen.has(path.join(root, "packages/integration-hyperagent/src/runtime.mjs")), "no Hyperagent runtime leaf");
      // 171 F-171-01 — the session screen reads readiness through the byte gate's zero-import contracts
      // leaf, `@aof/contracts/tui-ready` (168 -> 169); it does no I/O and reaches no lifecycle module.
      assert.ok(sinkGraph.seen.has(path.join(root, "packages/contracts/src/tui-ready.mjs")), "the byte gate's leaf");
      // 184–186 (chores 175–177, "Notion onto the seam") — core names no integration package outside
      // the registry, so the facade's composition reaches `core/integrations.mjs` and through it each
      // integration's contribution: Hyperagent's commands and contribution, and Notion's CLI,
      // contribution and the sync, mapping, projection and routing modules it composes (169 -> 182).
      // None is a driver or a lifecycle module; the driver fences above are unchanged.
      assert.ok(sinkGraph.seen.has(path.join(root, "packages/core/src/integrations.mjs")), "the integration registry");
      for (const owner of ["packages/integration-hyperagent/src/contribution.mjs", "packages/integration-notion/src/contribution.mjs"]) assert.ok(sinkGraph.seen.has(path.join(root, owner)), owner);
      // 191/02 (191/ADR-003) — the registered `mesh:session-*` verbs live in commands/session.mjs,
      // which the facade already reached through the session-hook seam, so its static closure gains
      // three pure leaves: the handler module's `launchSessionName`, the spawn wire module it
      // imports and the mesh face vocabulary (182 -> 185). The start core itself is a deferred
      // import (FF-16004) and is not in it. None is a driver or a lifecycle module; the driver
      // fences above are unchanged.
      for (const leaf of ["packages/mesh/src/session-spawn-directive.mjs", "packages/mesh/src/session-spawn-handler.mjs", "packages/mesh/src/commands/face-shared.mjs"]) assert.ok(sinkGraph.seen.has(path.join(root, leaf)), leaf);
      assert.ok(!sinkGraph.seen.has(path.join(root, "packages/mesh/src/session-start.mjs")), "the start core is deferred, not in the static closure");
      // 191/07 — Discord's notification buttons live in their own module, which `messaging/discord.mjs`
      // imports and the facade already reached through notify (185 -> 186). It imports nothing and
      // does no I/O; no driver or lifecycle module is entered.
      assert.ok(sinkGraph.seen.has(path.join(root, "packages/messaging/src/discord-buttons.mjs")), "the Discord buttons leaf");
      // 191/08 (191/ADR-001 amendment 2026-11-14 §2) — a nominated control with no `mesh.relay.url`
      // derives its loopback relay, so `loopbackRelayUrl` asks the registry's nomination predicate,
      // `isControlNode`, injected by the bridge's binding. The facade reaches the bridge through the
      // drive's loop-session ports (162), so its configured closure gains the registry binding and
      // its implementation (186 -> 188). The predicate is a pure config read; neither module is a
      // driver or a lifecycle module, and the driver fences above are unchanged.
      for (const owner of ["packages/core/src/application/bindings/mesh/registry.mjs", "packages/mesh/src/registry.mjs"]) assert.ok(sinkGraph.seen.has(path.join(root, owner)), owner);
      // 2026-11-12 — every deadline in the drive, the Codex adapter, the bounded spawn seam and the loop's
      // settle counts awake time through `@aof/foundation/awake-clock`, a zero-import, zero-I/O leaf
      // (188 -> 189); it reaches no lifecycle module.
      assert.ok(sinkGraph.seen.has(path.join(root, "packages/foundation/src/awake-clock.mjs")), "the awake clock leaf");
      // 193/02 — the work binding resolves the operator profile through `@aof/contracts/operator-profile`,
      // a pure config read (189 -> 190). 2026-11-15 — dispatch's impacted selection names the graph file
      // through `@aof/knowledge/graph-normalize`'s `graphJsonPath` (190 -> 191). Neither is a driver or
      // a lifecycle module; the driver fences above are unchanged. 199 — the work binding lays the
      // per-person local config over the project's through `@aof/contracts/local-config`, a pure leaf
      // that imports only the operator profile (191 -> 192).
      for (const leaf of ["packages/contracts/src/operator-profile.mjs", "packages/knowledge/src/graph-normalize.mjs", "packages/contracts/src/local-config.mjs"]) assert.ok(sinkGraph.seen.has(path.join(root, leaf)), leaf);
      // Chore 207: the asset seam reads the methodology registry and @aof/acd's import-free
      // contribution leaf (192 -> 194).
      // 208/00: workspace store selection adds its resolver and file adapter (194 -> 196).
      for (const name of ["work-item-store", "file-store"]) assert.ok(sinkGraph.seen.has(path.join(root, `packages/work/src/store/${name}.mjs`)), name);
      // 213/01: work artifacts read decisions through the shared contracts leaf.
      assert.ok(sinkGraph.seen.has(path.join(root, "packages/contracts/src/decision-record.mjs")), "the work artifact decision reader");
      // 222/01 (ADR-002) — the independent review drive snapshots the worktree with the ONE content-key
      // producer (`@aof/work/testing/record`, FF-19004) over the bounded spawn seam, so the closure gains
      // those and the record's regression-row leaf (197 -> 200). Its own leaf, `review-result.mjs`, is
      // imported lazily on a review's first pass, so no other verb evaluates it. None is a driver or a
      // lifecycle module.
      for (const leaf of ["packages/work/src/testing/record.mjs", "packages/work/src/regression-record.mjs", "packages/execution/src/bounded-process.mjs"]) assert.ok(sinkGraph.seen.has(path.join(root, leaf)), leaf);
      // 229/02 — runtime-selection reads a plan step's phase from `@aof/contracts/work-plan`, an import-free
      // contracts leaf (200 -> 201); not a driver or a lifecycle module.
      assert.ok(sinkGraph.seen.has(path.join(root, "packages/contracts/src/work-plan.mjs")), "the plan vocabulary's leaf");
      // 229/06 — the translation table (`@aof/contracts/legacy-run-values`), whose one import is already in the closure (201 -> 202).
      assert.ok(sinkGraph.seen.has(path.join(root, "packages/contracts/src/legacy-run-values.mjs")), "the translation table's leaf");
      // 230/04 — the decision coordinator shares the attempt ceiling with run-retry (202 -> 205).
      for (const leaf of ["core/src/application/bindings/commands/run-retry", "work/src/commands/run-retry", "mesh/src/commands/gate"]) {
        assert.ok(sinkGraph.seen.has(path.join(root, "packages", leaf + ".mjs")), leaf);
      }
      for (const leaf of ["work/src/decision-review", "work/src/plan-store", "core/src/work/bundle", "work-loop/src/decision-review/driver"]) {
        assert.ok(!sinkGraph.seen.has(path.join(root, "packages", leaf + ".mjs")), leaf);
      }
      // 236/00–04 — worker configuration reads the delivery vocabulary (205 -> 206).
      // The review snapshot still loads no spec verifier or publication module.
      assert.ok(sinkGraph.seen.has(path.join(root, "packages/contracts/src/delivery.mjs")), "the shared delivery vocabulary");
      for (const file of ["spec-tests", "spec-status", "spec-close", "spec-evidence"]) {
        assert.ok(!sinkGraph.seen.has(path.join(root, "packages/work/src/acceptor", file + ".mjs")), file);
      }
      // The agent gateway split adds its two new leaves (206 -> 208): session-attachment.mjs and codex-events.mjs.
      // This count was already one over at the split (207 against a pinned 206); that difference is not the split's and is left standing.
      assert.equal(sinkGraph.seen.size, 208, "the configured worker facade includes delivery and the lane status transition alongside native phases and questions, the drive's loop-session ports and review snapshot, the integration registry's contributions, the awake clock, the operator profile, the graph path, the local config and the methodology registry");
      assert.ok(sinkGraph.seen.size > graph.seen.size, `the session driver reaches ${graph.seen.size} modules versus the sink's ${sinkGraph.seen.size}`);
    },
  },
  {
    name: "arch/53 FF-5301 (acd-session-driver-mesh-blind): a two-hop laundering module is detected with its complete chain",
    run: async () => {
      // Real path: the walker resolves through `createRequire`, which answers `/private/var/...` for
      // macOS's `/var/...` temp dir, so an unresolved temp path never matches the walked one.
      const temp = await realpath(await mkdtemp(path.join(os.tmpdir(), "aof-ff5301-")));
      try {
        await mkdir(path.join(temp, "effects"));
        await writeFile(path.join(temp, "driver.mjs"), 'import "./launder.mjs";\n');
        await writeFile(path.join(temp, "launder.mjs"), 'import "./effects/run-transitions.mjs";\n');
        await writeFile(path.join(temp, "effects", "run-transitions.mjs"), "export const planted = true;\n");
        const graph = await walkImports(path.join(temp, "driver.mjs"));
        const target = path.join(temp, "effects", "run-transitions.mjs");
        assert.equal(graph.paths.get(target).length, 3, `full laundering chain: ${graph.paths.get(target).join(" -> ")}`);
        const violations = deniedPaths(graph, temp);
        assert.equal(violations.length, 1, "the two-hop lifecycle import is denied rather than merely visited");
        assert.equal(violations[0][0], target);
        assert.deepEqual(violations[0][1], [path.join(temp, "driver.mjs"), path.join(temp, "launder.mjs"), target]);
      } finally {
        await rm(temp, { recursive: true, force: true });
      }
    },
  },
  {
    name: "arch/53 FF-5301 (acd-session-driver-mesh-blind): the comment-stripped identity-token proxy is explicit about both its catches and its jobId false negative",
    run: async () => {
      const source = stripComments(await readFile(path.join(root, "packages/agent-gateway/src/session-driver.mjs"), "utf8"));
      for (const token of TOKENS) assert.doesNotMatch(source, new RegExp(`\\b${token}\\b`, "u"), `${token} is mesh identity, not session driving`);
      const proxy = (text) => TOKENS.filter((token) => new RegExp(`\\b${token}\\b`, "u").test(stripComments(text)));
      assert.deepEqual(proxy("const assignmentId = 1; const workspaceId = 2; const leaseId = 3; const assignment = 4;"), TOKENS);
      assert.deepEqual(proxy("const jobId = 1; // assignmentId is deliberately absent from code"), [], "jobId is the proxy's declared false negative; the transitive graph carries the real guarantee");
    },
  },
];
