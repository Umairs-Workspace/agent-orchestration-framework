---
doc: state
---
# 215 · A workspace can opt in to auto-approving claude's repository prompts — State

## Progress

- [x] 00 · The opt-in is a per-person key — built 2026-11-30
- [x] 01 · A prompt no one can answer stops the lane by name — built 2026-11-30
- [x] 02 · The opt-in answers for the main checkout before a lane spawns — built 2026-11-30
- [x] 03 · An operator finds and adopts the opt-in — built 2026-11-30
- [x] 04 · A real loop on a never-opened repository — verified 2026-11-30 (VERIFICATION.md, claude 2.1.332)

## Notes & decisions in flight

- **Measured on the installed claude 2.1.332 (2026-11-30)**, against an isolated `CLAUDE_CONFIG_DIR`
  and a fixture repository with a `.claude/settings.json` pre-approving 5 permissions and a `.mcp.json`
  declaring two stdio servers, started in a lane worktree under `.aof/mesh/dispatch-worktrees/`:
  nothing recorded → "Quick safety check" (now `test/fixtures/claude-screens/trust.permissions.json`);
  the main checkout trusted → "2 new MCP servers found in this project"; the main checkout trusted
  with both servers decided in `projects[<root>]` → the input box. This is the PLAN's probe repeated,
  and most of task 04's E4 at the claude level; task 04 itself (a real `aof work loop`) is still owed.
- **claude 2.1.332 MOVES the MCP decisions.** On its first start after the pre-write it removed
  `enabledMcpjsonServers`/`disabledMcpjsonServers` from `projects[<root>]` in `~/.claude.json` and
  wrote them to `<root>/.claude/settings.local.json`. The pre-write still works (the lane reached its
  input box), but a decision the operator already made may live in the project's settings, so the
  readers (the halt remedy, the doctor lane, "a decision already made stands") read both places.
- **A sequential loop's drive runs in the main checkout.** There the kept per-worktree write (Q4)
  would trust the whole repository, which Q2 reserves for the opt-in, and which task 02's "without
  the opt-in the main checkout is never trusted by aof" forbids. So `drive.mjs` writes it there only
  under the opt-in; in a lane's worktree it writes it as before. Q4's own reason ("it trusts only that
  one worktree, never the repository") is the rule this keeps.
- **The canonical root is read, not spawned.** `repositoryRootOf` follows the worktree's `.git` file to
  `commondir`, as `workspace.mjs`'s `mainCheckoutOf` already does, and answers the parent of the common
  directory (Q7's answer) through its real path, which is the cwd claude keys by. No `git` spawn, so no
  new runtime-audit entry.
- **The doctor lane is silent where claude has never run** (no claude config at all) and where the
  config cannot be read (that is the `claude-trust` degrade's). Without the first, every workspace on a
  machine with no claude, and every doctor test, would warn.
- The worktree write's `claude-trust` degrade now names the config file (E6): the degrade throttle keeps
  the first event per code, and a bare JSON parse error named nothing.
- The three audited files whose code changed (`config-inspect.mjs`, `work/doctor.mjs`, work-loop's
  `loop.mjs`) were re-stamped in `scripts/workspace-runtime-audit.json`; each call and its argv are
  unchanged.

- **Fix round on the controls (2026-11-30).** The wide run reddened the controls a new command, lane,
  key and recording reach, every one by design: FF-6901 (the verb spelled `work.loop` itself — the raw
  setting's read and write moved into `loop-bounds.mjs` as `autoApproveSettingIn`/`withAutoApproveSetting`),
  FF-12901's pinned key set and key order, the catalog counts and command inventory, the work ids list,
  the CLI bijection's probe argv (`--off` on a fixture with no opt-in writes nothing), the work package's
  import allow-list, the doctor lane rosters, FF-11904's ceilings (`packages/work/src/commands` 42 -> 43,
  core's `bindings/commands` 62 -> 63, `test/fixtures/claude-screens` an exemption made a row at 9), the
  `aof work find` module ceiling (768 -> 770: the command and its binding, as 168/01's prototype) and the
  loop shell's line bound (2366 -> 2369: the remedy and refusal live in `runtime-invocation.mjs`, the
  shell keeps the `trust` collaborator and three call sites). Each raise carries its reason in the row.
  A second pass found `test/loop` (68 -> 69, the planned halt suite) and `test/work` (48 -> 50, the two
  planned task 03 suites) over their rows; the portal fixture, first written to `test/support` (at its
  ceiling), now lives in `test/work/auto-approve-command.test.mjs` and its siblings import it.

## Feedback (for retro)

Archived 2026-11-30 at accept: these notes graduated into `RETROSPECTIVE.md` (R1, R2) and `VERIFICATION.md` (F-01, F-02). The `test-sharded-report` "160/04 The pool stops when its parent dies" timeout under load is not this story's. It is left for the regression gate, as the note recorded.
