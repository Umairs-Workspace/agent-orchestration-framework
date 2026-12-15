import { defaultApplication as _aofApplication } from "aof/default-application";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
const invoke = _aofApplication.invoke;
const isLegalTransition = _aofApplication.execution.runs.isLegalTransition;
const runLoopBody = _aofApplication.loop.commandTools.loop.runLoopBody;
import { completingDriver, loopFixture, replaceStatus } from "../../loop/loop-command-probe.test.mjs";
import { stripComments } from "../../support/source-slice.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..", "..");
const RECORD_KEYS = Object.freeze(["runId", "itemRef", "state", "attempt", "outcome", "sessionId", "brief", "createdAt", "updatedAt", "failureReason", "heartbeatAt", "retryOf", "reclaimedAt", "node", "resumeAfter", "spend", "asks"]);
// 102/00 — EIGHT since the producer gained its loop id. 53/ARCHITECTURE.md's FF-5307 entry
// describes seven; that milestone is `done` and its delivered register is not edited, so the
// superseding statement lives in 102/tasks/00 and the control it pins is widened here.
// 126/02 (ADR-004 §5) appends the NINTH key, `supervised`, by the same additive-supersession
// discipline 102/00 used for the eighth (`id`). The eight before it keep their names, order and
// meanings; 126/01's contract anticipated this move and left it to this story.
// 141 appended the tenth, `thinking`, by the same additive discipline.
// 228/03 (ADR-004 §2) appended `parent` last.
const LOOP_KEYS = Object.freeze(["loopRunId", "scope", "level", "cap", "phase", "cycle", "startedAt", "id", "supervised", "thinking", "promotedFrom", "refine", "sessions", "parent"]);
const STATES = Object.freeze(["queued", "running", "done", "failed", "cancelled"]);
const EDGES = Object.freeze(["queued>running", "queued>cancelled", "running>done", "running>failed", "running>cancelled"]);

async function modulesUnder(dir) {
  const out = [];
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const target = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...await modulesUnder(target));
    else if (entry.name.endsWith(".mjs")) out.push(target);
  }
  return out;
}

function sourceFilesUnder(dir) {
  const rel = path.relative(root, dir).replaceAll("\\", "/");
  // Account for unstaged deletions too. Removing a file changes the pinned digest below;
  // the check must measure that change rather than fail while opening the retired lockfile.
  const deleted = new Set(execFileSync('git', ['ls-files', '--deleted', '-z', '--', rel], {
    cwd: root, encoding: 'utf8', windowsHide: true,
  }).split('\0').filter(Boolean));
  // 154/10: new source is part of the working tree before it is staged too.
  // Otherwise a new component is invisible here until the verification snapshot.
  return execFileSync("git", ["ls-files", "--cached", "--others", "--exclude-standard", "-z", "--", rel], {
    cwd: root,
    encoding: "utf8",
    windowsHide: true,
    maxBuffer: 16 * 1024 * 1024,
  }).split("\0").filter(Boolean).filter(file => !deleted.has(file)).map((file) => path.join(root, file));
}

async function normalizedDigest(file) {
  return createHash("sha256").update((await readFile(file, "utf8")).replace(/\r\n/gu, "\n")).digest("hex");
}

// THE `ui/` FREEZE, lifted into one assertion over (path, content) pairs (131/05 task 03), so a case
// can hand it an edited tree in memory and watch it refuse. The tree is git's tracked and new files read from
// the working tree, including new nonignored source: path then LF-normalised content, in path order.
async function uiTreePairs() {
  const manifest = JSON.parse(await readFile(path.join(root, "apps/ui/package.json"), "utf8"));
  // Include the new public development helper before it enters the Git index too.
  const publicFiles = Object.values(manifest.exports ?? {}).map(target => path.resolve(root, "apps", "ui", target));
  // 142 Plan 09: `apps/ui/test/` holds the UI-only suites, which verify the frozen tree rather than being part of it.
  // They are excluded, not re-pinned: the digest below is the one pinned before the tests moved in, and every file
  // under `apps/ui/src/` plus the manifest is still hashed.
  const uiTests = path.join(root, "apps", "ui", "test") + path.sep;
  const frozen = sourceFilesUnder(path.join(root, "apps", "ui")).filter((file) => !file.startsWith(uiTests));
  const files = [...new Set([...frozen, ...publicFiles])].sort((left, right) => left < right ? -1 : left > right ? 1 : 0);
  return Promise.all(files.map(async (file) => [path.relative(root, file).replaceAll("\\", "/"), await readFile(file, "utf8")]));
}

function assertUiFrozen(pairs) {
  const hash = createHash("sha256");
  for (const [rel, content] of pairs) {
    hash.update(`${rel}\0`);
    // Plan 03 changes one import to its owning public package and declares that
    // dependency. Normalize only those exact ownership edits; the UI behavior
    // and every other byte still have to match the existing frozen digest.
    let normalized = content.replace(/\r\n/gu, "\n");
    if (rel === "apps/ui/src/board/action.mjs") normalized = normalized.replace('"@aof/messaging/form"', '"../../../src/notify/form.mjs"');
    if (rel === "apps/ui/package.json") normalized = normalized.replace('    "@aof/messaging": "workspace:*",\n', '');
    // 142 Plan 09: the UI-only suites run through the workspace's own `test` script; that one added line is the whole manifest change.
    if (rel === "apps/ui/package.json") normalized = normalized.replace(',\n    "test": "node ../../scripts/test-workspace.mjs @aof/ui"', '');
    hash.update(normalized);
    hash.update("\0");
  }
  // RE-PINNED by 119/01 — 11 lines across 9 files under `apps/ui/src/{board,fleet,home,terminal}/`,
  // in `.ts`, `.mjs` and `.d.mts`. EVERY ONE is a comment citation of a module this story
  // moved (`packages/core/src/mesh-*` -> `packages/core/src/mesh/*`, `packages/core/src/board-worker-stream.mjs` -> `packages/core/src/cache-read.mjs`);
  // no component, style, route, export or behaviour changed. `git diff 7893d02c..HEAD -- ui/`
  // is the whole of it, and it is the diff to read before accepting this pin.
  //
  // RE-PINNED AGAIN by 119/03, same species and the same test applied: 12 files under
  // `apps/ui/src/{app,fleet,home,terminal}/`, 36 changed lines, and EVERY ONE is a comment citation
  // of a SUITE this story moved (`test/x.test.mjs` -> `test/<subject>/x.test.mjs`). Measured
  // rather than asserted — `git show adca2f80 -- ui/` filtered to non-comment changed lines is
  // EMPTY — so the zero-board-change contract holds and only the pin moves. That measurement is
  // the condition of accepting this pin: a re-pin taken without it converts the freeze into a
  // rubber stamp, which is the one way a digest gate quietly stops being one.
  // RE-PINNED 2026-09-11 for an operator-requested FLEET change, and the contract this pin
  // guards is measured intact: `git diff -- ui/` is five files, all under `apps/ui/src/fleet/`
  // (`scope.mjs` + `.d.mts`, `Fleet.tsx`, `RepoPicker.tsx`, `FilterBanner.tsx`) — a third
  // narrowing over milestone rows by work status, open by default, and the workspace cards
  // as a second door into the repo narrowing. NOTHING under `apps/ui/src/board/` moved, no run
  // record key is read that was not read before, and the loop's state still rides the run
  // record with no face of its own — which is what 53/ADR-004 froze this tree to protect.
  // The pin is a proxy for that contract, not for the fleet's look; it moves with the diff.
  //
  // RE-PINNED by 127/04 (ADR-006 §2–§4; DESIGN.md surfaces 1 and 2), measured the same way:
  // `git diff d7806cb..b8cd0a1 -- ui/` is 9 files, 376 insertions, all under `apps/ui/src/board/`
  // (`ArchivedPill.tsx` new; `Board.tsx`, `BoardLanes.tsx`, `DetailPanel.tsx`, `Overview.tsx`,
  // `api.ts`, `model.ts`) and `apps/ui/src/fleet/{api.ts,scope.mjs}` — the backlog rows, the
  // `Show archived` toggle threading `includeArchived` into the LIST request, the archived pill,
  // and the fleet's backlog partition. Filtered to added lines that name a run record (`runs`,
  // `runId`, `run.state`, `run.brief`, `heartbeat`, `retryOf`) the diff is EMPTY: the board reads
  // the WORK LIST differently and no run-record key it did not read before, so the loop's state
  // still rides the run record with no face of its own. Re-pinned at aof:verify 127.
  //
  // RE-PINNED by 142 Plan 04: `ui/` moved to `apps/ui/` (paths are part of the digest). Measured the same way:
  // `git diff -M HEAD` over the moved tree, filtered to non-comment changed lines, is EMPTY apart from one CSS
  // comment continuation, plus the two developer-facing citations inside `shell-layout.mjs`'s refusal text (now
  // `apps/ui/src/...`; the dock test asserts the new path). The config editor placeholder `e.g. src, ui/src` is an
  // example path scope for the operator's own repository, not this tree, and was left untouched on purpose.
  //
  // RE-PINNED by 130/03 (ADR-005 §5-§6; ADR-006 §3), measured the same way: `git diff -- ui/`
  // is EIGHT files, all under `apps/ui/src/fleet/` — `api.ts`, `runs.mjs`, `runs.d.mts`,
  // `scope.mjs`, `scope.d.mts`, `Fleet.tsx` (the six the ADR named) plus
  // `assign-affordance.mjs` and `assign-affordance.d.mts` (the one orchestrator generalised
  // by two additive options, `refusalCopy` / `timedOut`, so the loop line's Stop rides the
  // assign affordance's machine instead of a second copy of its deadline race). It is the
  // fleet node card's loop line and its Stop: `presence.loops[]` rendered beside the pinned
  // current-work lines, ONE button on the serving node's card, `fleetApi.loopStop` the one
  // fetch. NOTHING under `apps/ui/src/board/` moved (`git diff -- apps/ui/src/board/` is empty);
  // `packages/core/src/board-ui.mjs`'s digest above is UNCHANGED (959ebf96…), as is `packages/core/src/run-store.mjs`'s;
  // and the `ui/` diff reads NO run record at all — every `runId` it names is a field of the
  // presence record's additive `loops[]` entry (the node's projection of its own run
  // records, packages/core/src/mesh/presence.mjs), so the loop's state still rides the run record with no
  // face of its own and the board's frozen seam is byte-identical. `work:loop` stays
  // BOARD_DEFERRED; no `/api/work/loop` exists.
  //
  // RE-PINNED by the placeholder-node-name rename (2026-09-23, operator request), measured the
  // same way: `git diff -- ui/` is ONE file, `apps/ui/src/fleet/assign-affordance.mjs`, 4 lines,
  // all COMMENTS — a fixture node name in prose, swapped for a same-length placeholder. No
  // code moved, nothing under `apps/ui/src/board/`, no run-record key read.
  //
  // RE-PINNED by 133/04 (ADR-007 §3-§5; DESIGN §"Surface — the ARCHITECTURE tab"), measured the same
  // way: `git diff -- ui/` is FIVE files, all under `apps/ui/src/board/` — `diagrams.mjs` + `.d.mts`
  // (new; the figure states, markup and renderer), `Markdown.tsx` (an optional `images` prop and
  // the `DiagramMarkdown` wrapper), `api.ts` (`ARCHITECTURE` in `DocName`, an optional member on
  // `doc`) and `DetailPanel.tsx` (the tab, the Records row, one call). Filtered to added lines that
  // name a run record (`runs`, `runId`, `run.state`, `run.brief`, `heartbeat`, `retryOf`) the diff
  // holds only two COMMENT lines (a citation of the `runs.mjs` contract, and "runs no script"): no
  // run-record key is read, and the loop's state still rides the run record with no face of its own.
  //
  // RE-PINNED at `aof:verify 133` (F-133-01/02, story 04 task 03), measured the same way: THREE
  // files, all under `apps/ui/src/board/` — `diagrams.mjs` + `.d.mts` (the expand hook on a populated
  // figure, `diagramFileUrl`, and a `link` override that points the block's `diagrams/` links at
  // `/api/diagram/file`), `Markdown.tsx` (the full-size `DiagramViewer` over the same data URI, presented as the shell's fullscreen occupant through `requestFullscreen`)
  // and `DetailPanel.tsx` (one `itemRef` prop on the one call). The run-key filter over the
  // added lines hits nothing: no run-record key is read.
  //
  // RE-PINNED by 131/05 (ADR-006 §2, §4; DESIGN §1): an ask face, not a loop face. Measured the
  // same way, with `AskCard.tsx` in the index: `git diff --numstat -- ui/` is SIX files, all
  // under `apps/ui/src/board/` — `AskCard.tsx` (new, 122), `DetailPanel.tsx` (+2: the import and the
  // mount), `action.mjs` (+89 −1: `askCardState` and the header relabel), `action.d.mts` (+33 −2),
  // `api.ts` (+47: `AskFact`, `AnswerDocument`, `workApi.answer`) and `Board.tsx` (+5 −3: the
  // silent list poll also arms while a row carries an ask, and its comment). What it reads is the ask
  // fact on a list row and the answer route. Filtered to added lines that name a run record, the
  // only hits are the ask fact's and the answer document's own `runId` keys and the card's React
  // key: no run-record key, cycle, level or loop state is read, so the loop's state still rides
  // the run record with no face of its own.
  // 142: only ui/package-lock.json is retired in favor of the authoritative root yarn.lock.
  // 142/06 adds explicit exports and the Node-only vite-cli development helper.
  // The helper resolves Vite from its UI owner; browser sources, styles and run/board reads
  // are unchanged. The complete remaining tree, including this public helper, stays pinned.
  // RE-PINNED by 142 Plan 09: `apps/ui/package.json` loses four dependencies nothing in the tree imports
  // (`@dnd-kit/core`, `@dnd-kit/sortable`, `@dnd-kit/utilities`, `tunnel-rat`). Measured: recomputing this digest
  // with the previous manifest reproduces the previous pin (181fc155…); the four deleted lines are the whole diff,
  // and no file under `apps/ui/src` changed.
  // RE-PINNED by 142's CodeQL fixes (js/incomplete-multi-character-sanitization): the detail panel's HTML-comment
  // strip runs to a fixed point. Measured: `git diff --numstat -- apps/ui/src` is TWO files, both under
  // `apps/ui/src/board/` — `Markdown.tsx` (+31: `stripHtmlComments`, the fixed-point loop over a linear `htmlCommentsOnce` scan) and `DetailPanel.tsx` (+2 −2: the
  // import and the one call that replaces the single-pass regex). No run-record key, cycle, level or loop state is read.
  // RE-PINNED by 135/03 (ADR-005) and at `aof:verify 135` (F-135-01): a rule heading, not a loop face. 135/03
  // changed the tree without re-pinning, and its verify both re-pins and extracts. Measured with `TasksTab.tsx` in
  // the index: `git diff --numstat 10879bef -- apps/ui/src` is THREE files, all under `apps/ui/src/board/`:
  // `TasksTab.tsx` (new, 134: the TASKS tab moved out whole, with its rule grouping), `DetailPanel.tsx` (+2 −96:
  // the import and the mount stay) and `api.ts` (+3 −1: `TaskScenario.rule`). What it reads is a scenario's
  // rule title on the tasks route. No run-record key, cycle, level or loop state is read.
  // RE-PINNED by 154/10 (ADR-008; DESIGN /config), measured against 154/09:
  // exactly App.tsx (+scope-load guard, settings mount and global explanation)
  // and RuntimeSettings.tsx (new configuration-only form with checked load/save payloads), both under apps/ui/src/config/.
  // No board, fleet, manifest, style, run-record read or execution route changes.
  // Native inputs save only /api/config/sections; no loop face or sidecar store.
  // The new component is in the census before staging, and the existing one-character
  // mutation probe still checks every source, including this new region.
  // RE-PINNED by 156 at `aof:verify 153` (156 changed the tree without re-pinning). Measured:
  // `git diff --numstat af85ca30 -- apps/ui/src` is ONE file, `apps/ui/src/config/RuntimeSettings.tsx`
  // (+33 −22): phase models and effort move to `work.agents.session`, the assistant is shown per phase
  // as inferred from its model, and the default assistant folds into a disclosure. It reads the
  // configuration preview only. No board, fleet, run-record key, cycle, level or loop state is read.
  // The same verify gives the new `Default assistant` disclosure the form's focus-ring tokens (154/10's
  // accessible-form contract), a class-only change to the same file.
  // RE-PINNED by 162 (ADR-002, ADR-003, ADR-005), measured: `git diff --numstat origin/main -- apps/ui/src`
  // is nine files under `apps/ui/src/{fleet,home}/` plus two new ones under `apps/ui/src/components/`
  // (`loop-line.mjs` and its `.d.mts`, `fleetLoopLines` MOVED out of `fleet/runs.mjs`, which re-exports
  // it, and given the drive's progress segment). The fleet and the home read the loop entry's three
  // appended presence keys and the session row's appended `loopRunId`; nothing under
  // `apps/ui/src/board/` changed, and the board reads no run-record key, cycle, level or loop state.
  // RE-PINNED by 167/00 (ADR-001), measured: `git diff --numstat -- apps/ui/src` is TWO files, `apps/ui/src/board/api.ts`
  // and `apps/ui/src/fleet/api.ts`: each polled GET names its client in an `X-AOF-Client` header (`board` | `fleet`), so
  // the daemon counts its requests by client and knows a view is open. No run-record key, cycle, level or loop state is read.
  // RE-PINNED by 167/02 (ADR-004), measured: `git diff --numstat -- apps/ui/src` is the two `api.ts` files (the conditional GET:
  // a remembered `ETag` per URL, a `304` answering the same object), `Board.tsx`, `DetailPanel.tsx`, `Fleet.tsx` and `Home.tsx` (each
  // poll built from the one cadence instead of a `setInterval`), and the new `lib/poll-cadence.mjs` + `.d.mts`. What the polls
  // read is unchanged; no run-record key, cycle, level or loop state is read, and the loop still has no face of its own.
  // RE-PINNED by 168/03, measured: `git diff --numstat -- apps/ui/src` past 167/02 is the board's `BoardLanes.tsx`,
  // `DetailPanel.tsx`, `model.ts`, `status.tsx` and `api.ts`, and `fleet/Fleet.tsx`: a prototype is a work item the
  // board lists and opens (its lane, its four status words, its tab set, moved to `model.ts` as `tabsFor`). No run-record
  // key, cycle, level or loop state is read, and the loop still has no face of its own.
  // RE-PINNED at `aof:verify 162` (F-01, F-03), measured: `git diff --numstat -- apps/ui/src` past 168/03
  // is six files — `components/loop-line.{mjs,d.mts}` (the quiet tone exported as `LOOP_QUIET_CLASS`,
  // and a comment naming the span formatter's fenced twin), `fleet/runs.{mjs,d.mts}` (one re-export
  // line each), and `fleet/Fleet.tsx` and `home/Home.tsx` (the tone read from that constant). Class
  // and import edits only; nothing under `apps/ui/src/board/` changed. The same verify (F-06) adds
  // `terminal/input-policy.{mjs,d.mts}` and `terminal/TerminalControl.tsx`: the read-only badge's title
  // is the mount's stated cause when it has one. Still nothing under `apps/ui/src/board/`.
  // RE-PINNED by PR #13 (Excalidraw drafts), measured: `git diff --numstat origin/main -- apps/ui/src` is
  // FIVE files, all under `apps/ui/src/board/`: `ExcalidrawEditor.tsx` (new, 237: the native draft editor
  // and review panel), `diagrams.mjs` (+92) and `diagrams.d.mts` (+16: scene name/fingerprint and review
  // helpers), `Markdown.tsx` (+45 −20: the lazy editor and its viewer controls) and `DetailPanel.tsx`
  // (+4 −4: threads `onRunAgent` to the editor). It reads `/api/diagram/scene` only. No fleet or home
  // file, run-record key, cycle, level or loop state is read.
  // RE-PINNED when diagramming became its own package pair (@aof/diagrams-ui, the browser half), measured:
  // `git diff --numstat HEAD -- apps/ui/src apps/ui/package.json apps/ui/vite.config.ts` is SEVEN files —
  // `board/ExcalidrawEditor.tsx` (−237: MOVED whole to `packages/diagrams-ui/src/`), `board/diagrams.mjs` (−92)
  // and `board/diagrams.d.mts` (−16: the editor's pure state MOVED to that package's `editor-state.mjs`/`.d.mts`;
  // the figure stays), `board/Markdown.tsx` (+3 −1: the same one lazy `import()`, now of `@aof/diagrams-ui/editor`),
  // `package.json` (+1 −1: `@aof/diagrams-ui` in, `@excalidraw/excalidraw` out), `index.css` (+2: Tailwind
  // `@source` for the library) and `vite.config.ts` (+3 −2: the SDK fonts resolved through the library's seam).
  // Nothing new is read: the board's one read of `/api/diagram/scene` moved with the editor, and no fleet or
  // home file, run-record key, cycle, level or loop state is read.
  // RE-PINNED by the diagrams opt-out seam, measured on top of the move above: `git diff --numstat HEAD --
  // apps/ui/src` adds `board/api.ts` (+8: the `DiagramCapability` type and `workApi.diagramCapability`, one GET
  // of `/api/diagram/capability`), `board/Markdown.tsx` (+25 −6: `DiagramMarkdown` asks the injected
  // `capability` once per mount and the viewer shows Edit draft only when the editor is on) and
  // `board/DetailPanel.tsx` (+1 −1: the one call passes the asker). It reads the capability answer only; no
  // fleet or home file, run-record key, cycle, level or loop state is read.
  // RE-PINNED by the `/diagram` route, measured on top of the two above: `git diff --numstat HEAD -- apps/ui/src`
  // now also holds `app/routes.mjs` (+7: the fifth addressable row and its comment), `app/routes.d.mts` (+3 −3:
  // `diagram` in `RouteId`), `app/shell-nav.mjs` (+7 −1) and `app/shell-nav.d.mts` (+4: the exported unlisted set, so the bar keeps four and the nav suite derives its expectation from it),
  // `app/shell-layout.mjs` (+2: the editor is `content:fixed`), `main.tsx` (+4: the surface, handed its address)
  // and FIVE new files under `apps/ui/src/diagram/` (the surface, its address vocabulary and its dock mount, each
  // `.mjs` with its `.d.mts`); `board/Markdown.tsx` (+46 −43 net of the move) turns Edit draft into a LINK built
  // by the surface's address module and drops the lazy editor, and `board/DetailPanel.tsx` (+4 −4) drops the
  // `onRunAgent` thread PR #13 added. Nothing new is read: the editor's reads moved with it to the diagram
  // surface and its dock binds a `local-pty` exactly as the board's does; no fleet or home file, run-record
  // key, cycle, level or loop state is read.
  // RE-PINNED by milestone 170 (ADR-010: the diagram is Excalidraw's scene, read as Mermaid), measured:
  // `git diff --numstat HEAD -- apps/ui/src` is ONE file, `board/diagrams.mjs` (+2 −1): the pasted block's
  // Source link may now name the `.excalidraw` scene and is pointed at `/api/diagram/file` like the HTML, SVG
  // and PNG. Nothing new is read; no fleet or home file, run-record key, cycle, level or loop state is read.
  // RE-PINNED at the merge of main into PR #13 (2026-10-23): both histories above stack on one tree; the hash is that tree's.
  // RE-PINNED at 170's import (2026-10-24): `board/diagrams.mjs` (+1 −1) is a comment, its milestone citation
  // renumbered 200 → 170 when the temporary milestone entered the stream. No code changes.
  // RE-PINNED at `aof:verify 170` (2026-10-24, STATE's opt-out finding): `git diff --numstat HEAD -- apps/ui/src`
  // is ONE file, `diagram/DiagramSurface.tsx` (+22 −1): the surface asks `/api/diagram/capability` before it
  // imports the editor, so a directly opened `/diagram` on a project with diagrams off fetches none of the
  // SDK. It reads the capability answer only; no fleet or home file, run-record key, cycle, level or loop
  // state is read.
  // RE-PINNED at 170's UAT (2026-10-24, F-170-10): `diagram/DiagramSurface.tsx` (+11 −7 on the above): a server
  // that answers the capability 404 (the fleet origin) is told apart from a project with diagrams off, and the
  // page says to open the diagram from the project's own board. Same one read; nothing new is read.
  // RE-PINNED by 171/04 (ADR-005: a note reaches the open session), measured: `git diff --numstat HEAD --
  // apps/ui/src` is SIX files. `terminal/input-policy.mjs` (+69) and `.d.mts` (+38): the pure later-input rule
  // and the one record of what a live session is typed — the mount's command, moved here from the control
  // with its account, then later input. `terminal/TerminalControl.tsx` (+17 −18): optional
  // `laterInputs`/`onLaterInput`/`onSessionReady` props and the socket wired to that record (the session
  // effect's dependency list unchanged; 839 of its 840 lines). `diagram/dock-mount.mjs` (+22) and `.d.mts`
  // (+15): the surface's pure delivery decision. `diagram/DiagramSurface.tsx` (+42 −7): its one `deliver`
  // function, the keyed dock, and the surface sized by the shell's `CONTENT_FIXED_HEIGHT_CLASS` as the board is
  // (it was `h-full`, so an open dock covered the editor's bar). Nothing new is read: no fleet or home file,
  // run-record key, cycle, level or loop state.
  // RE-PINNED at 171's verify (F-171-01: the dock typed a mount's command before claude's REPL could take
  // it). `terminal/input-policy.mjs` + `.d.mts`: the record reads the session's output through the byte gate
  // (`@aof/contracts/tui-ready`) and types the command once it holds, or at `COMMAND_READY_CAP_MS`.
  // `terminal/TerminalControl.tsx` (3 lines changed, none added): paint hands its chunk to the record, and the
  // 700 ms fallback became the cap. Then, live (claude 2.1.310), a `text\r` written once the REPL was up
  // landed its carriage return as a new line: `input-policy.mjs` types every input through one serial
  // outbox — a bracketed paste, then its Enter as a separate write after the settle (the driver's 70/06 rule).
  // Nothing new is read: no fleet or home file, run-record key, cycle, level or loop state.
  // RE-PINNED by 172/02 (172/ADR-003 §4): `diagram/DiagramSurface.tsx` (+6 −61) renders the editor alone —
  // no dock, no `onDeliver`, no delivery state — because the editor now posts each ask to the board's
  // server, whose headless architect session answers into the panel. Only that file changed; it reads
  // nothing new (its one read is still `/api/diagram/capability`), and the dock's modules are retired in 172/03.
  // RE-PINNED by 172/03 (172/ADR-003 §4, superseding m171/ADR-005), measured: `git diff --numstat HEAD --
  // apps/ui/src` is FIVE files, all removal. `diagram/dock-mount.mjs` (−87) and `.d.mts` (−31) are deleted:
  // the surface's dock posture author and its delivery decision, with no caller since 172/02.
  // `terminal/input-policy.mjs` (+12 −51) and `.d.mts` (+1 −27) lose the later-input rule, `flushLaterInputs`
  // and the record's later-input fields; the mount command's readiness gate and outbox (F-171-01) stay.
  // `terminal/TerminalControl.tsx` (+5 −10) loses the three later-input props and their effect. Nothing new
  // is read: no fleet or home file, run-record key, cycle, level or loop state.
  // RE-PINNED at 180's verify (F-180-02, 180/DESIGN Surface 1), measured against e9aec287: TWO files.
  // `config/App.tsx` (+18 −36) gains the Memory section's legacy notice, its payload fields and the
  // message effect keyed on the section, and its section metadata moves out whole to the new
  // `config/sections.tsx` (51 lines: the section list, label, JSON, count and hint helpers). Nothing new is
  // read: no fleet or home file, run-record key, cycle, level or loop state.
  // RE-PINNED by 229/06 (229/ADR-007 §1), measured: the board's build action reads `Build` and copies `/aof:build <ref>`
  // (`board/action.mjs`, `action.d.mts`), the board posts the door at `/api/work/build` and types the phase `build`
  // (`board/api.ts`, `Board.tsx`, `DetailPanel.tsx`), the fleet's phase picker and the runtime form name the phase
  // `build` (`fleet/Fleet.tsx`, `fleet/api.ts`, `fleet/assign-affordance.d.mts`, `config/RuntimeSettings.tsx`). Only
  // the word moved: no route, run key, cycle, level or loop state is read that was not read before.
  // 236/02–04 add the delivery label, decision summary and responsive breadcrumb.
  // Detail refresh follows the selected record. The freshness reader stays the sole owner of syncedAt.
  assert.equal(hash.digest("hex"), "d636853a79f199fc82925c8e1f64f99a328fa2635865153ce89fb47a25a6a5f6", "ui/ changed despite the zero-board-change contract");
}

export const archTests = [
  {
    name: "arch/53 FF-5307 (acd-loop-state-rides-the-run-record): 154/10 the new execution config region is in the frozen source census before staging",
    run: async () => {
      const pairs = await uiTreePairs();
      assert.ok(pairs.some(([rel]) => rel === "apps/ui/src/config/RuntimeSettings.tsx"));
      assertUiFrozen(pairs);
    },
  },
  {
    name: "arch/53 FF-5307 (acd-loop-state-rides-the-run-record): brief.loop round-trips unchanged through work:run-status with exactly ten keys",
    run: async () => {
      const fx = await loopFixture();
      try {
        const driver = completingDriver(fx, {
          onCommand(command) {
            if (command === "/aof:verify 03/01") replaceStatus(path.join(fx.storyDir, "STORY.md"), "done");
            if (command === "/aof:verify 03") replaceStatus(path.join(fx.milestoneDir, "SPEC.md"), "done");
          },
        });
        const state = await runLoopBody({ scope: "03", startedAt: "2026-08-17T00:00:00.000Z" }, { ...fx.ctx, agentSessionDriverOptions: driver.options, report: () => {} });
        assert.ok(state.driven.length > 0, "the loop drive minted records");
        const status = await invoke("work:run-status", { ref: "03/01" }, fx.ctx);
        assert.ok(status.runs.length > 0, `run-status returned ${status.runs.length} records`);
        const record = status.runs.find((run) => run.brief?.loop != null);
        assert.ok(record, "work:run-status exposes the loop-minted brief");
        assert.deepEqual(Object.keys(record), RECORD_KEYS);
        assert.deepEqual(Object.keys(record.brief.loop), LOOP_KEYS);
        assert.equal(record.brief.loop.loopRunId, state.loopRunId);
        assert.equal(record.brief.loop.scope, "03");
        assert.equal(record.brief.loop.startedAt, "2026-08-17T00:00:00.000Z");
      } finally {
        await fx.cleanup();
      }
    },
  },
  {
    name: "arch/53 FF-5307 (acd-loop-state-rides-the-run-record): the closed five-edge run machine is driven over all twenty-five pairs",
    run: async () => {
      const actual = [];
      let visited = 0;
      for (const from of STATES) for (const to of STATES) {
        visited += 1;
        if (isLegalTransition(from, to)) actual.push(`${from}>${to}`);
      }
      assert.equal(visited, 25);
      assert.deepEqual(actual, EDGES);
      assert.equal(actual.some((edge) => { const [from, to] = edge.split(">"); return from === to; }), false);
    },
  },
  {
    name: "arch/53 FF-5307 (acd-loop-state-rides-the-run-record): the pure engine has no effect source and no loop store or command-side file write exists",
    run: async () => {
      const engine = stripComments(await readFile(path.join(root, "packages", "work-loop", "src", "engine.mjs"), "utf8"));
      assert.doesNotMatch(engine, /node:(?:fs|fs\/promises|child_process|process|os)|Date\.now\s*\(|new\s+Date\s*\(|\bimport\s*\(/u);
      const command = stripComments(await readFile(path.join(root, "packages", "work-loop", "src", "commands", "loop.mjs"), "utf8"));
      assert.doesNotMatch(command, /\b(?:writeFile|mkdir|rename)\s*\(/u);
      const modules = await modulesUnder(path.join(root, "packages", "core", "src"));
      assert.ok(modules.length > 150, `src was actually walked: ${modules.length} modules`);
      const stores = modules.filter((file) => /(?:^|[-/\\])loop(?:[-/\\].*)?[-]store\.mjs$/u.test(path.relative(root, file)));
      assert.deepEqual(stores, [], `loop facts must not acquire a sidecar store: ${stores.join(", ")}`);
    },
  },
  {
    name: "arch/53 FF-5307 (acd-loop-state-rides-the-run-record): frozen store and board read surfaces remain byte-identical to the milestone base",
    run: async () => {
      // `packages/core/src/run-store.mjs` is RE-PINNED at its post-55/02 digest, not dropped (55/VERIFICATION
      // F-55-02-1): 55/02's change to the store is in scope, and the repair to a seam a story
      // legitimately moved is a new pin, never a deleted entry — an unpinned file is covered by
      // no byte-freeze at all. `packages/core/src/board-ui.mjs` stays at the milestone base: 55/01's
      // groundedness route was removed rather than blessed (F-55-01-1), so this seam never moved.
      const pins = new Map([
        // RE-PINNED by 119/01: each carries exactly one changed line, and it is a path citation of
        // a module this story moved — `packages/core/src/mesh-presence.mjs` → `packages/core/src/mesh/presence.mjs` in the
        // store, and `packages/core/src/board-worker-stream.mjs` → `packages/core/src/cache-read.mjs` in the command. No
        // behaviour, no export and no signature moved in either.
        // RE-PINNED by 126/02 for ONE additive export: `isRunning`, the `isLegalTransition`
        // sibling. The declaration predicate must answer "is this attempt still in flight" without
        // SPELLING a run state — this store owns that vocabulary — and the only alternative was a
        // second home for it in the engine. Nothing else in the file moved: no behaviour, no
        // signature, no existing export. Re-pinned rather than dropped (55/VERIFICATION F-55-02-1).
        // RE-PINNED by 130/06 (130/ADR-007 §3): `retryRun`'s carry, when the caller passes no
        // brief, drops `brief.loop` (a new private `carriedBrief`). Measured live: `aof work resume`
        // re-minted a dead loop's lineage under its loop id, and `--stop` aimed at that dead loop.
        // Every loop retry passes its own brief, so the loop's lineage is byte-for-byte what it
        // was. No export, no signature and no state edge moved.
        // RE-PINNED by 134/03 (134/ADR-003 §3): ONE additive export, `recordAnswers` — the one
        // writer of a person's answers, which ride `brief.answers` (no seventeenth key, FF-6908) —
        // and `completeRun` stamping them at settle beside spend, with a `settleSpend` option the
        // driven settles turn off because they settle spend themselves. `carriedBrief` drops
        // `answers` beside `loop`, so a retry stamps its own. No state edge moved, and a settle with
        // no tokened answer writes exactly what it wrote before.
        // RE-PINNED by 131/01 (131/ADR-003 §3): the SEVENTEENTH key, `asks`, appended last by
        // 68/ADR-001's additive discipline (`buildRecord` `[]`, `normalizeRecord` reading a non-array
        // forward as `[]`); three owner-side writers, `openRunAsk`, `parkRunAsk` and `answerRunAsk`,
        // each a no-state-change persist shaped like `heartbeat`; and `staleRunningRuns` skipping a
        // running run whose last ask is unanswered. No state edge moved and no existing signature changed.
        // RE-PINNED by 142: the same store body is factory-wrapped in execution; diagnostics and
        // work-answer readers are supplied, spend is composed locally without a module cycle.
        // Source-body comparison and persisted-byte parity accompany the unchanged schema/edge checks.
        // Plan 01 moves only the strict freshness predicate to contracts; the store returns the same function.
        // 142/06 exports the existing pure retry predicates by identity for framework module ceilings.
        // Their bodies and the run writer are unchanged; the public factory returns those same functions.
        // RE-PINNED by 154/01 (ADR-002): an opt-in execution envelope is validated before mint,
        // preserved on read, and pinned on retry. Absence retains the seventeen-key legacy
        // record and original native identity; actual-store scenarios prove that shape and
        // refused retries preserve prior bytes. No state edge, board reader or UI file changed.
        // RE-PINNED by 154/06 (ADR-001/004): native question tokens and choices ride
        // the existing ask ledger; native session writes can stamp an explicit cold-fix
        // reason, and native settlement excludes Claude transcripts. Legacy record
        // keys and state edges remain unchanged and are exercised by the loop suites.
        // RE-PINNED by 154/08 (ADR-007): metadata in brief.runtimeObservation,
        // retry-local facts and serialized item writes. Seventeen legacy keys and
        // five state edges still pass; board/UI pins and Claude spend are unchanged.
        // RE-PINNED by 158 (ADR-002): two changed sites, the reducer import and
        // atomic brief settlement at an existing transition. Pending native review
        // evidence cannot survive owner loss or finish a run successfully. Record
        // keys, legal edges, board/UI and the sole run writer remain unchanged.
        // RE-PINNED by 167/06 (ADR-008): one export, `readRun` — the existing one-record read, so the
        // presence seam reads a running run's own record for a loop's last activity. No key, state
        // edge, writer or board/UI reader changed.
        // RE-PINNED by chore 206 (2026-11-12, host sleep): settle stamps an OPTIONAL `suspended` span
        // list on the record, and the lineage budget subtracts it. No required key, state edge, writer
        // or board/UI reader changed; the commit that made the change left this pin stale.
        // RE-PINNED by `--reclaim` and the boot horizon (2026-11-17): the stale scan and the sweep over
        // it take an OPTIONAL `ownerHorizon`, and a running run THIS node minted that was last alive
        // before it is a candidate inside its heartbeat window (`ownerGone`, beside `isStale` in
        // contracts). Absent, the scan is the threshold's alone, byte for byte. No key, state edge or
        // writer changed: the reclaim is the one edge it was, and a waiting run is still exempt.
        // RE-PINNED by the regression gate (2026-11-23): a MOVE, no byte of any body changed. Chore 195
        // (052dc1df) put `suspendedSpansFor` inside the failure-classification section, between
        // `RETRYABLE_REASONS` and `isRetryable`, which pushed the three exports the shipped loop records
        // cite by line (`isRetryable`, `shouldRetry`, `createRunStore`; FF-5810) 19 lines down. It now
        // sits below the store factory, so those citations hold again. Same exports, same call site.
        // RE-PINNED by 222/01 (ADR-002): one owner-side writer, `recordReviewResult`, a no-state-change
        // persist shaped like `recordRuntimeEvent` that puts a review run's validated verdict on its opaque
        // `brief.reviewResult` while the run is still running. No record key, state edge, existing writer
        // or board/UI reader changed, and the line-cited exports above it did not move.
        // RE-PINNED by 222/02 (ADR-003): the same writer also records the loop's decision over that
        // verdict (`brief.reviewDecision`), so a resume replays the decision instead of retaking it.
        // Same no-state-change persist, same opaque brief; nothing else in the seam moved.
        // RE-PINNED by 228/02 (ADR-003 §1, FF-22803): the stale scan's parked-ask exemption now holds only
        // while the item is not `done` (`item.status !== "done" &&` on the one existing skip), so a run
        // parked on an accepted item is judged on staleness like any other. An item handed without a status
        // keeps the exemption. Fix round: the scan and `reclaimStaleRuns` also take an optional
        // `include(run, item)` predicate, the caller's say over which runs may be taken (the run-start
        // sweep knows whose owner is alive; the store stays fleet-blind), and the comment above the
        // skip says who resolves a status. No record key, state edge, writer or board/UI reader changed,
        // and the line-cited exports did not move.
        // 230/03 reviewed the store change. 230/00 adds baseline and sealed trees only inside brief.capture.
        // 230/04 reviewed the store change. Only the owning review can record its checked result inside the existing brief.
        // 230/05 reviewed the store change. Dispositions append on the existing owner record. Mint clears supplied progress.
        ["packages/execution/src/runs.mjs", "582f9653d2a3b1b105af6dd0050f21660c61fb2fd72472faf6f474cb7551a9f8"],
        // RE-PINNED by 126/01 (ADR-003 §4), and the invariant it belongs to is NARROWED in the
        // open rather than quietly worked around: `53/ADR-004`'s intent was that loop state needs
        // no new FACE — which remains true and is why the `--json` document is untouched by that
        // story, key for key, on all six of its producing sites. Its LETTER froze the file, and a
        // renderer that printed two of the record's sixteen keys was the defect 126 was framed
        // from. So: the DOCUMENT is frozen, the RENDER is not. What moved is `cli.render` and the
        // helpers beneath it; `run()`, the input schema and `json: (result) => result` are
        // byte-identical. Re-pinned rather than dropped, per 55/VERIFICATION F-55-02-1 — an
        // unpinned file is covered by no byte-freeze at all.
        // RE-PINNED by 142: work owns the unchanged command body; core supplies execution and cache services.
        // RE-PINNED by 229/06 (229/ADR-007 §3): the status verb reads each run record through the translation table
        // (`currentRunRecords`), so a record written with phase `continue` is answered as `build`, and its line prints
        // that. The record on disk and every key of the document are unchanged (+3 −1). No state edge moved.
        ["packages/work/src/commands/run-status.mjs", "771e908c2feecfe4340f03df1b1b5cf7e481dedaaf77f576acaac3ef40ef83b7"],
        // RE-PINNED by 127/04 (ADR-006 §2, task 02): `/api/work/list` threads `includeArchived=1`
        // through to `work:list`'s own `all` — the ONE parameter that story adds. The run/board seam
        // is otherwise untouched: no run key, no loop-state read, the envelope's shape unchanged.
        // Re-pinned rather than dropped, per 55/VERIFICATION F-55-02-1 (aof:verify 127).
        // RE-PINNED by 133/04 (ADR-007 §2): `/api/work/doc` forwards a `member` param to `work:doc`,
        // and only when it is present and non-blank, so a request without one is byte-identical. No
        // run key, no loop-state read, and no route added. Re-pinned rather than dropped, per
        // 55/VERIFICATION F-55-02-1. And again at `aof:verify 133` (F-133-02, story 04 task 03): a
        // second exported handler, `handleDiagramApi`, serves `/api/diagram/file` from `diagram:file`
        // OUTSIDE the `/api/work` namespace; `handleWorkApi` is byte-identical. No run key is read.
        // RE-PINNED by 131/04 (ADR-006 §3): one hoisted admission and one route onto `work:answer`;
        // no run key is read; every GET route's body is byte-identical. The measured
        // `git diff -- packages/core/src/board-ui.mjs`, non-comment lines: the five write branches match on
        // pathname and call `admitWriteRequest` (the three phase doors now `return await`), the new
        // `/api/work/answer` branch, `admitWriteRequest` + `sendMethodNotAllowed`, the
        // `./static-serve.mjs` import of `isLoopbackHost`, and `readJsonBody` refusing a non-object
        // body `invalid-body`. Re-pinned rather than dropped, per 55/VERIFICATION F-55-02-1.
        // RE-PINNED by PR #13: one `/api/diagram/scene` branch onto `diagram:scene`; no run key, GETs unchanged.
        // RE-PINNED by 142: transport factory relocation only; all exported function bodies
        // match the prior source and HTTP integration tests retain routing/persistence coverage.
        // RE-PINNED by 167/00 (ADR-001): one optional `countRequest` port, called once per `/api/work*` request; no route body or run key changed.
        // RE-PINNED by 167/02 (ADR-004): `/api/work/list` answers through static-serve's `sendTaggedJson` (`ETag`/`304`); same envelope.
        // RE-PINNED by the diagrams opt-out seam: one GET `/api/diagram/capability` branch onto
        // `diagram:capability` (+16, all inside `handleDiagramApi`, with the absent-package answer); no
        // admission added, no run key read, `handleWorkApi` byte-identical.
        // RE-PINNED by milestone 170 (ADR-013): `readJsonBody` takes the route's own limit (default 1 MB, every
        // board write unchanged) and the diagram scene route alone passes 16 MB, because Publish carries the
        // editor's SVG and a base64 PNG (+5 −3). No admission, route or run-key read changes.
        // RE-PINNED at the merge of main into PR #13 (2026-10-23): both re-pins above stack on the one merged file.
        // RE-PINNED by 170's import review: `readJsonBody` gathers the body as bytes and decodes it once, so a
        // character split across chunks is no longer U+FFFD (+9 −3). Same limits, routes, admission and answers.
        // RE-PINNED by 171/02 (ADR-003): one GET `/api/diagram/events` branch inside `handleDiagramApi` and its
        // `streamDiagramEvents`: an event stream that invokes `diagram:scene` `stamp`/`read` only and carries no
        // record; its watcher and degrade reporter arrive from core's binding (171 verify: no `node:fs` here, no
        // silent catch). No admission, write route or run key; `handleWorkApi` byte-identical.
        // RE-PINNED at 172/02 for 172/00 (ADR-002 §1, §3; +39 −1), whose own lane missed it: one POST
        // `/api/diagram/conversation` branch and its `deliverConversation` (it passes `admitWriteRequest`
        // before its body, invokes `diagram:scene` `session` only, and hands the answer to the injected
        // `conversations` port, or answers 503 without one), and `streamDiagramEvents` forwarding that port's
        // events as `conversation` events. No run key, cycle or loop state is read; `handleWorkApi` byte-identical.
        // RE-PINNED by 229/06 (229/ADR-007 §1): the build door's route follows its phase, `/api/work/continue` →
        // `/api/work/build` (two literals, one comment). The same `handlePhaseDoor` answers it, behind the same
        // admission; no run key, cycle or loop state is read, and `handleWorkApi` is otherwise byte-identical.
        // 236/02 opts list and doc reads into delivery via X-AOF-Delivery.
        ["packages/server/src/board-ui.mjs", "cda487d71c2bf29318b10d15a56b7b97f8c4448d10cda545f7f30c164f2828ec"],
      ]);
      for (const [rel, digest] of pins) assert.equal(await normalizedDigest(path.join(root, rel)), digest, `${rel}: frozen run/board seam changed`);
      const uiPairs = await uiTreePairs();
      assert.ok(uiPairs.length > 100, `ui tree was actually read: ${uiPairs.length} files`);
      assertUiFrozen(uiPairs);
    },
  },
  {
    // 131/05 task 03 — the re-pin did not loosen the freeze: one character appended to any tracked
    // `apps/ui/src` file, in memory and one file at a time, turns the pinned assertion red.
    name: "arch/53 FF-5307 (acd-loop-state-rides-the-run-record): a one-character edit to any file under apps/ui/src turns the ui/ freeze red",
    run: async () => {
      const pairs = await uiTreePairs();
      assertUiFrozen(pairs);
      const sources = pairs.map(([rel], index) => [rel, index]).filter(([rel]) => rel.startsWith("apps/ui/src/"));
      assert.ok(sources.length > 100, `every apps/ui/src file is edited in turn: ${sources.length}`);
      for (const [rel, index] of sources) {
        const edited = pairs.map((pair, at) => (at === index ? [pair[0], `${pair[1]}x`] : pair));
        assert.throws(() => assertUiFrozen(edited), /ui\/ changed despite the zero-board-change contract/u, `${rel} + one character is caught`);
      }
    },
  },
];
