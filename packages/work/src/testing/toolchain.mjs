import path from "node:path";
import { statSync } from "node:fs";

// Application composition supplies execution, graph and shared work services.
export function createWorkToolchain({ runBounded }) {
// THE ONE HOME FOR A PROJECT-DECLARED TOOLCHAIN — milestone 72 / story 00, ADR-001 §1, §2, §2a,
// §2b, §3, §5, §5a, §5b, §6 and ADR-007 §5. FF-7201 is the control.
//
// aof is INSTALLED into repositories that are not this one. `scripts/test.mjs` is this repo's
// script and exists in none of them, so a command that hard-codes it works here and lies
// everywhere else — story 87 is what that failure looks like when it ships. And the aof process
// must not import project test code, because importing executes it (66/ADR-004 §2, 59/FF-5904;
// 880 modules in this repo, measured). A runner that can be neither imported nor hard-coded
// leaves exactly one shape: a DECLARATION, and a BOUNDED SPAWN of what it names.
//
// FOUR RULES, and every one of them is a refusal to guess:
//
//   1. THE DECLARATION IS THE ONLY SPELLER OF THE PROGRAM. `work.test` is read here and nowhere
//      else, the way `src/loop-bounds.mjs` is the one home for `work.loop.*`. No program name is
//      spelled in this file in an executable position, so a guessed default cannot exist as text.
//      An absent declaration is an ANSWER — a coded refusal naming the key — never a fallback to
//      some package manager's `test` script: a guessed program is a program nobody declared, and
//      the operator would learn what aof assumed only from the failure.
//
//   2. `deadlineMs` IS REQUIRED (ADR-001 §2a), and this is a conscious DEPARTURE from
//      `src/loop-bounds.mjs`'s `positiveInteger(value, fallback)` idiom. The gap is measured, not
//      theoretical: `runBounded`'s own `DEFAULT_DEADLINE_MS` is 60_000 and this repo's suite needs
//      900_000, so a silent fallback would kill aof's own run at 60s and report `deadline-expired`
//      — a bound nobody chose, failing a run nobody could see the cause of. A fallback is right
//      where the default is a POLICY; it is wrong where the correct value is a property of the
//      project's toolchain and only the project knows it.
//
//   3. PATH RESOLUTION HAPPENS IN FRONT OF THE SEAM'S DOOR, NEVER BY RELAXING IT (ADR-001 §5).
//      `argumentVectorProblem` (`src/work-audit/spawn.mjs:98-113`) CONJOINS its two conditions at
//      `:102` — `SHELL_SHAPED.test(command) && !exists(command)` — and the seam documents the
//      intent at `:79-81`. Driven: bare `node` → `exited`/0; a bare package-manager name →
//      `not-started`, `spawn … ENOENT`. So the door refuses a shell STRING and lets a bare NAME
//      through to the operating system, where a missing program surfaces far from its cause and
//      blames the seam. Resolving here turns that into a coded refusal naming the declaration, and
//      leaves the door exactly as strict as it was.
//
//   4. ONE BOUNDED SEAM, REUSED (ADR-001 §5). Every child process this milestone starts comes from
//      `runBounded` — argument vector, no shell, deadline armed, kill on expiry. This module
//      authors no second bounded spawn and imports the process module nowhere.
//
// TWO DECLARATIONS ARE COMPILED HERE, AND THEY DIFFER IN ABSENCE (ADR-007 §5, ADR-008 §2).
// `work.test` absent is a refusal; `work.worktree.prepare` absent is a silent no-op — an optional
// step nobody declared is not an error. A declaration that is PRESENT and does not compile is a
// refusal for both, raised at COMPILE time rather than at the door, because *present and naming no
// command* was neither absent nor failed, and that is the gap where a typo becomes an invisible
// non-install. The two are deliberately NOT unified behind one resolver that carries the test
// runner's absence refusal into the prepare key: the field faults are shared, the absence answer
// is not.
//
// THE PATH RESOLVER IS A FOURTH DERIVATION, KNOWINGLY (ADR-001 §5b). Three exist and all three are
// module-private — `src/terminal-providers.mjs:33` (the only one that handles `PATHEXT`
// correctly, and the shape copied here), `src/tool-store.mjs:143`, `src/config-inspect.mjs:567`.
// Reuse is impossible without writing outside this story's set and extraction would touch three
// modules this milestone does not own, so ~18 lines are re-derived and the one-home debt is
// ledgered rather than paid by an unscoped refactor.


// ── THE KEYS THIS MODULE OWNS ────────────────────────────────────────────────────────────────
//
// Spelled once, as data, for the same reason `LOOP_BOUND_CONFIG_KEYS` is: a census that asks
// "which module reads this key" needs the key to exist as text somewhere, and the honest place for
// it is the module that owns it. FF-7201 asserts this list has exactly one reader in `src/`.
const TOOLCHAIN_CONFIG_KEYS = Object.freeze([
  "work.test.instructions",
  "work.test.command",
  "work.test.args",
  "work.test.selectArgs",
  "work.test.selectProgramArgs",
  "work.test.roots",
  "work.test.suiteSuffixes",
  "work.test.couplings",
  "work.test.exclude",
  "work.test.deadlineMs",
  "work.test.report",
  "work.test.gate",
  "work.worktree.prepare",
]);

// ── THE REFUSAL CODES (ADR-001 §5a) ──────────────────────────────────────────────────────────
//
// Three answers for the test runner because there are three different REPAIRS: declare something,
// fix the field the message names, install (or re-declare) the program. Rendering them identically
// is 63/ADR-010 §7's defect. The prepare step carries its own two for the same reason — a refusal
// that said `test-runner-…` about a worktree step would send the reader to the wrong key.
const TEST_RUNNER_UNDECLARED = "test-runner-undeclared";
const TEST_RUNNER_DECLARATION_INVALID = "test-runner-declaration-invalid";
const TEST_RUNNER_UNRESOLVABLE = "test-runner-unresolvable";
const WORKTREE_PREPARE_DECLARATION_INVALID = "worktree-prepare-declaration-invalid";
const WORKTREE_PREPARE_UNRESOLVABLE = "worktree-prepare-unresolvable";
// 210/ADR-008 — a key the testing rewrite removed. Removed, not deprecated: a config that still
// carries it is refused by name, so nothing half-works under the old selection's words.
const TEST_CONFIG_KEY_REMOVED = "test-config-key-removed";

const TOOLCHAIN_REFUSAL_CODES = Object.freeze([
  TEST_RUNNER_UNDECLARED,
  TEST_RUNNER_DECLARATION_INVALID,
  TEST_RUNNER_UNRESOLVABLE,
  "test-instructions-missing",
  TEST_CONFIG_KEY_REMOVED,
  WORKTREE_PREPARE_DECLARATION_INVALID,
  WORKTREE_PREPARE_UNRESOLVABLE,
]);

// How the runner's output is READ (ADR-001 §2b). Hard-coding a format would be the
// "works in one repo and lies in every other" shape this module opens by refusing, and the tree
// already settles the question: `work.rubric` declares `report.format` beside its command. An
// unknown format is a refusal, never a silent fall-through to raw text.
const REPORT_FORMATS = Object.freeze(["tap"]);
const DEFAULT_REPORT_FORMAT = "tap";

// The two verdicts a run that FINISHED can carry. An outcome that produced no verdict carries
// neither — see `toolchainReport`.
const TOOLCHAIN_VERDICTS = Object.freeze(["passed", "failed"]);

// SHIMS ARE NOT PROGRAMS, and this is measured rather than fastidious: Node 22 throws `EINVAL` on
// a batch file spawned without a shell, `runBounded` catches it and reports `not-started`. Since
// the no-shell rule forbids handing the argv to an interpreter, a `.cmd`/`.bat`/`.ps1` shim is
// undeclarable — which is the correct outcome (a shim IS a shell script) and must be SAYABLE, so
// it is a coded refusal naming the remedy rather than a bare ENOENT three layers away.
const SHIM_EXTENSIONS = Object.freeze([".cmd", ".bat", ".ps1"]);

const DEFAULT_PATHEXT = ".COM;.EXE;.BAT;.CMD";

const SHIM_REMEDY = "declare an executable and the script it runs (an interpreter plus a path to its runner script), never a shim — this seam hands the operating system an argument vector and no shell reads it";

// ── THE PATH RESOLVER (ADR-001 §5b) ──────────────────────────────────────────────────────────

// A stat that answers the only question asked of it. A path that is not there throws, and that is
// the ORDINARY answer here rather than a degrade worth reporting: "is this a file" is exactly what
// the caller wants to know, and it is the caller that turns a `false` into a coded refusal naming
// the declaration.
function defaultIsFile(candidate) {
  try {
    return statSync(candidate).isFile();
  } catch {
    return false;
  }
}

// THE PATH FLAVOUR FOLLOWS THE PLATFORM BEING RESOLVED FOR, never the host's. In production the
// two are the same value, so this changes nothing there; what it buys is that the win32 rows and
// the POSIX rows both mean what they say wherever they are driven, and a rule only half of CI can
// check is a rule half of CI never checks.
const flavour = (platform) => (platform === "win32" ? path.win32 : path.posix);

// The extensions an executable may carry on this platform. On win32 `PATHEXT` is honoured so a
// resolution matches what the shell itself would find — and so the diagnosis of an undeclarable
// shim is accurate rather than a bare "not found". `PATHEXT` is returned upper-cased by Windows
// (`node.EXE`), so every comparison against it is case-insensitive.
function executableExtensions(env, platform) {
  if (platform !== "win32") return [""];
  return String(env.PATHEXT ?? DEFAULT_PATHEXT)
    .split(";")
    .map((entry) => entry.trim())
    .filter(Boolean);
}

// Every place a bare name could be, in the order the shell would look. A name that ALREADY carries
// a known extension is tried as itself rather than as `node.exe.EXE`.
function pathCandidates(name, env, platform) {
  const listed = env.PATH ?? env.Path ?? "";
  if (!listed) return [];
  const here = flavour(platform);
  const extensions = executableExtensions(env, platform);
  const lowered = name.toLowerCase();
  const alreadyExtended = extensions.some((extension) => extension !== "" && lowered.endsWith(extension.toLowerCase()));
  const suffixes = alreadyExtended ? [""] : extensions;
  const candidates = [];
  for (const directory of listed.split(here.delimiter).filter(Boolean)) {
    for (const suffix of suffixes) candidates.push(here.join(directory, `${name}${suffix}`));
  }
  return candidates;
}

// A declared command resolved to a program on disk, or null when it resolves nowhere.
//
// Three forms, one rule each, and the rule is the shell's own: a command carrying a path separator
// is a PATH (absolute, or relative to the project root); anything else is a bare NAME looked up on
// `PATH`. `isFile` is injected — and it is `isFile` rather than `exists` because a directory
// exists and cannot be run, and on Windows a bare package-manager name resolves to an
// extensionless POSIX shell script that is a perfectly good file and is not a program either
// (which is why the win32 lookup never tries the bare candidate).
//
// `platform` is injected for the same reason `runBounded`'s door injects `exists`: the win32 rows
// are the ones this repo's control node runs and the POSIX rows are the ones its workers run, and
// a rule that can only be driven on the machine you happen to be sitting at is a rule half of CI
// never checks.
function resolveProgram(command, options = {}) {
  const {
    env = process.env,
    projectRoot = process.cwd(),
    platform = process.platform,
    isFile = defaultIsFile,
  } = options;
  if (typeof command !== "string" || command.length === 0) return null;
  const here = flavour(platform);
  // A separator makes it a PATH rather than a name — and `\` is one only where the platform says
  // so, because a backslash is a legal character in a POSIX filename.
  const separated = command.includes("/") || (platform === "win32" && command.includes("\\"));
  if (separated || here.isAbsolute(command)) {
    // An absolute path is returned UNALTERED: normalising it would hand the caller a string the
    // declaration never said, and the declaration is the thing a refusal has to name.
    const candidate = here.isAbsolute(command) ? command : here.resolve(projectRoot, command);
    return isFile(candidate) ? candidate : null;
  }
  for (const candidate of pathCandidates(command, env, platform)) {
    if (isFile(candidate)) return candidate;
  }
  return null;
}

// Why a resolved program cannot be launched, or null when it can. Separate from `resolveProgram`
// because "nothing is there" and "the thing there is a shim" are two different repairs, and the
// second one needs the remedy spelled out.
function shimProblem(resolved, platform = process.platform) {
  if (typeof resolved !== "string") return null;
  const extension = flavour(platform).extname(resolved).toLowerCase();
  return SHIM_EXTENSIONS.includes(extension) ? extension : null;
}

// ── THE COMPILERS ────────────────────────────────────────────────────────────────────────────

function refusal(code, key, message, command = null) {
  return Object.freeze({ ok: false, code, key, command, message });
}

const isPlainObject = (value) => value != null && typeof value === "object" && !Array.isArray(value);

// A string array, or the index of the element that is not a string. Returns null when the value is
// absent (the caller decides whether absence is legal), `-1` when the value is present and is not
// an array at all.
function stringArrayProblem(value) {
  if (value === undefined) return null;
  if (!Array.isArray(value)) return -1;
  const bad = value.findIndex((entry) => typeof entry !== "string");
  return bad >= 0 ? bad : null;
}

// THE FIELD FAULTS, SHARED BY BOTH DECLARATIONS (ADR-007 §5). What is deliberately NOT shared is
// the absence answer: this function is only ever reached with a declaration that is PRESENT.
// `fields` says which optional fields this declaration may carry, so the prepare step is not
// silently granted a `selectArgs` nobody expands.
function compileStep(declared, prefix, invalidCode, fields) {
  const fault = (field, message) => refusal(invalidCode, `${prefix}.${field}`, `${prefix}.${field} ${message}`);

  if (typeof declared.command !== "string" || declared.command.length === 0) {
    return fault("command", "must name one executable as a non-empty string — the declaration is the only speller of the program, and there is no default to fall back to");
  }

  const argsProblem = stringArrayProblem(declared.args);
  if (argsProblem === -1) return fault("args", "must be an array — one element per argument, never one string a shell would re-split");
  if (argsProblem != null) return fault("args", `holds a non-string at index ${argsProblem} — every element reaches the child verbatim, so it must already be a string`);

  if (fields.selectArgs) {
    const selectProblem = stringArrayProblem(declared.selectArgs);
    if (selectProblem === -1) return fault("selectArgs", "must be an array — it is an argv TEMPLATE in which `{file}` expands once per selected file, not a string");
    if (selectProblem != null) return fault("selectArgs", `holds a non-string at index ${selectProblem} — an argv template is a vector of strings`);
  }

  if (fields.roots) {
    const rootsProblem = stringArrayProblem(declared.roots);
    if (rootsProblem === -1) return fault("roots", "must be an array of paths naming where suite files live");
    if (rootsProblem != null) return fault("roots", `holds a non-string at index ${rootsProblem} — each root is a path`);
  }

  if (fields.report && declared.report !== undefined) {
    if (!isPlainObject(declared.report)) return fault("report", "must be an object saying how to READ the runner's output");
    const format = declared.report.format ?? DEFAULT_REPORT_FORMAT;
    if (!REPORT_FORMATS.includes(format)) {
      return fault("report", `names the unknown format ${JSON.stringify(format)} — a failures-only report has to know which lines are failures, and guessing is the shape this declaration exists to refuse (known: ${REPORT_FORMATS.join(", ")})`);
    }
  }

  if (!Number.isSafeInteger(declared.deadlineMs) || declared.deadlineMs <= 0) {
    return fault("deadlineMs", "must be a positive whole number of milliseconds, and it is REQUIRED — a guessed bound is the same species as a guessed program, and the seam's own default would kill a long suite at a duration nobody chose");
  }

  return null;
}

// The program half, run only once the fields compile: resolve in FRONT of the seam's door, and
// turn "resolves nowhere" and "resolves to a shim" into two coded refusals that each name the
// command AS DECLARED — the string the operator would have to edit.
function compileProgram(command, unresolvableCode, key, options) {
  const resolved = resolveProgram(command, options);
  if (resolved == null) {
    return {
      problem: refusal(
        unresolvableCode,
        key,
        `the declared command ${JSON.stringify(command)} resolves to no executable file — it is on no PATH entry, and it is at no path under the project root. ${SHIM_REMEDY}.`,
        command,
      ),
    };
  }
  const shim = shimProblem(resolved, options.platform ?? process.platform);
  if (shim != null) {
    return {
      problem: refusal(
        unresolvableCode,
        key,
        `the declared command ${JSON.stringify(command)} resolves to ${JSON.stringify(resolved)}, a ${shim} shim, and a shim is a shell script: ${SHIM_REMEDY}.`,
        command,
      ),
    };
  }
  return { resolved };
}

// An exclusion list is `[{ paths, why }]`: `paths` a non-empty array of globs naming test-shaped
// files the runner does not run, `why` the stated reason (190/ADR-008 §7).
function exclusionDeclarationProblem(exclude) {
  if (exclude === undefined) return null;
  if (!Array.isArray(exclude)) return "must be an array of { paths, why } entries";
  for (const [index, entry] of exclude.entries()) {
    if (!isPlainObject(entry)) return `entry ${index} must be an object with paths and why`;
    if (!Array.isArray(entry.paths) || stringArrayProblem(entry.paths) != null || entry.paths.length === 0) return `entry ${index}'s paths must be a non-empty array of globs`;
    if (typeof entry.why !== "string" || entry.why.trim() === "") return `entry ${index} must say why, as a non-empty string`;
  }
  return null;
}

// THE TEST RUNNER (ADR-001 §2). Absent is a refusal naming the key; present-and-faulty is a
// refusal naming the field; well-formed-and-unresolvable is a refusal naming the command. Three
// codes, three repairs. No program is ever substituted for the one that was not declared.
function resolveTestToolchain(config, options = {}) {
  const declared = config?.work?.test;
  if (!isPlainObject(declared)) {
    return refusal(
      TEST_RUNNER_UNDECLARED,
      "work.test",
      "no test runner is declared: set `work.test` in the project's aof config to an object naming the program to run, its invariant arguments, its selection template and its deadline. aof runs what the project declares and guesses nothing — a guessed program is a program nobody declared.",
    );
  }

  // 210/ADR-008: couplings fed the retired selector. Present at all is the refusal, naming the key.
  if (declared.couplings !== undefined) {
    return refusal(TEST_CONFIG_KEY_REMOVED, "work.test.couplings", "work.test.couplings was removed with the old test selection (210/ADR-008) — run /aof:map-tests to carry its entries into the project's testing instructions (work.test.instructions) and delete the key.");
  }

  // 210/ADR-001: absence is advisory; a declared file must be usable before any run.
  const instructions = declared.instructions;
  if (instructions !== undefined) {
    if (typeof instructions !== "string" || instructions.trim() === "" || path.posix.isAbsolute(instructions)
      || path.win32.isAbsolute(instructions) || instructions.replaceAll("\\", "/").split("/").includes("..")) {
      return refusal(TEST_RUNNER_DECLARATION_INVALID, "work.test.instructions", "must be a non-empty project-relative file path");
    }
    if (!defaultIsFile(path.resolve(options.projectRoot ?? process.cwd(), instructions))) {
      return refusal("test-instructions-missing", "work.test.instructions", `the declared testing instructions file ${JSON.stringify(instructions)} does not exist or is not a file`, instructions);
    }
  }

  const fault = compileStep(declared, "work.test", TEST_RUNNER_DECLARATION_INVALID, {
    selectArgs: true,
    roots: true,
    report: true,
  });
  if (fault != null) return fault;

  // THE SELECTION'S OWN PROGRAM (160/ADR-003). Optional, and it REPLACES `args` only when a launch
  // carries a selection — the gate's `args` (144) is the precedent. Absent is an answer: a
  // selection launches exactly as it did before the key existed.
  const selectProgramProblem = stringArrayProblem(declared.selectProgramArgs);
  if (selectProgramProblem === -1) {
    return refusal(TEST_RUNNER_DECLARATION_INVALID, "work.test.selectProgramArgs", "work.test.selectProgramArgs must be an array, one argument each — it replaces work.test.args when a launch carries a selection, never one string a shell would re-split");
  }
  if (selectProgramProblem != null) {
    return refusal(TEST_RUNNER_DECLARATION_INVALID, "work.test.selectProgramArgs", `work.test.selectProgramArgs: index ${selectProgramProblem} holds a non-string — every element reaches the child verbatim, so it must already be a string`);
  }

  // 190/ADR-003 §1 — WHAT A SUITE IS. Optional: absent keeps today's predicate (`.test.mjs`).
  // Present and malformed is a refusal naming the key, never a silent guess. A suffix starts at
  // a separator: "." (`.test.mjs`, `.spec.ts`) or "_" (Go's `_test.go`, Python's `_test.py`), so a
  // bare word such as `test.mjs`, which would also match `contest.mjs`, is still refused.
  const suffixesProblem = stringArrayProblem(declared.suiteSuffixes);
  if (declared.suiteSuffixes !== undefined && (suffixesProblem != null || declared.suiteSuffixes.length === 0 || declared.suiteSuffixes.some((suffix) => !/^[._]./u.test(suffix)))) {
    return refusal(TEST_RUNNER_DECLARATION_INVALID, "work.test.suiteSuffixes", "work.test.suiteSuffixes must be a non-empty array of file suffixes, each starting with \".\" or \"_\" (as `.test.mjs` or `_test.go`) — it is what makes a file under a declared root a suite");
  }
  // 190/ADR-008 §7 — test-shaped files the runner does not run. Absent excludes nothing.
  const exclusionProblem = exclusionDeclarationProblem(declared.exclude);
  if (exclusionProblem != null) {
    return refusal(TEST_RUNNER_DECLARATION_INVALID, "work.test.exclude", `work.test.exclude ${exclusionProblem} — an exclusion removes files from the whole suite, so one that does not compile would drop suites on a guess`);
  }

  const { problem, resolved } = compileProgram(declared.command, TEST_RUNNER_UNRESOLVABLE, "work.test.command", options);
  if (problem != null) return problem;

  return Object.freeze({
    ok: true,
    toolchain: Object.freeze({
      instructions: instructions ?? null,
      suiteSuffixes: Object.freeze([...(declared.suiteSuffixes ?? [".test.mjs"])]),
      // 190/ADR-008 §6 — only a DECLARED suffix list reshapes the whole suite's walk; absent keeps
      // the walk's pre-190 pair, so an undeclared project's whole suite does not move.
      suiteSuffixesDeclared: declared.suiteSuffixes !== undefined,
      exclude: Object.freeze((declared.exclude ?? []).map((entry) => Object.freeze({
        paths: Object.freeze([...entry.paths]),
        why: entry.why,
      }))),
      command: declared.command,
      program: resolved,
      args: Object.freeze([...(declared.args ?? [])]),
      selectArgs: Object.freeze([...(declared.selectArgs ?? [])]),
      // A whole-only program is still usable for an approved full gate. A
      // narrower request must never silently drop its file arguments.
      selectionProblem: declared.selectArgs?.some(arg => arg.includes(FILE_TOKEN)) ? null
        : "work.test.selectArgs must include {file} for a focused run. No tests ran.",
      selectProgramArgs: declared.selectProgramArgs === undefined ? null : Object.freeze([...declared.selectProgramArgs]),
      roots: Object.freeze([...(declared.roots ?? [])]),
      deadlineMs: declared.deadlineMs,
      // The WHOLE report block is carried, with only `format` defaulted: `work.rubric.report`
      // ships a `floor` beside its format, and a compiler that kept one key would silently drop
      // whatever the reader downstream of it was declared to need.
      report: Object.freeze({ ...(declared.report ?? {}), format: declared.report?.format ?? DEFAULT_REPORT_FORMAT }),
    }),
  });
}

// THE WORKTREE PREPARE STEP (ADR-007 §1, §5). ABSENT IS A SILENT NO-OP — no refusal, no warning,
// no step — because an optional declaration nobody made is not a fault. PRESENT AND FAULTY IS A
// REFUSAL, raised here at compile time and not at the door, because a typo that produced a silent
// non-install is the failure this clause exists to prevent, and it must be told apart from the
// step simply being absent.
function resolveWorktreePrepare(config, options = {}) {
  const declared = config?.work?.worktree?.prepare;
  if (declared == null) return Object.freeze({ ok: true, prepare: null });

  if (!isPlainObject(declared)) {
    return refusal(
      WORKTREE_PREPARE_DECLARATION_INVALID,
      "work.worktree.prepare",
      "work.worktree.prepare is present and is not an object — a declared step must name a command, its arguments and its deadline. Absent means no step at all; present means it has to compile.",
    );
  }

  const fault = compileStep(declared, "work.worktree.prepare", WORKTREE_PREPARE_DECLARATION_INVALID, {
    selectArgs: false,
    roots: false,
    report: false,
  });
  if (fault != null) return fault;

  const { problem, resolved } = compileProgram(
    declared.command,
    WORKTREE_PREPARE_UNRESOLVABLE,
    "work.worktree.prepare.command",
    options,
  );
  if (problem != null) return problem;

  return Object.freeze({
    ok: true,
    prepare: Object.freeze({
      command: declared.command,
      program: resolved,
      args: Object.freeze([...(declared.args ?? [])]),
      deadlineMs: declared.deadlineMs,
    }),
  });
}

// THE GATE'S WHOLE-TREE PROGRAM (144). `work.test` is the program every scope launches; the
// regression gate may launch a different one over the same whole tree — this repo's sharded runner —
// and only the gate does. So it is a THIRD declaration, compiled here beside the other two, and it
// differs from both in what it carries: no command (the gate runs `work.test.command`, so one
// program resolution answers both), an `args` vector that REPLACES `work.test.args` for the gate run
// only, an optional `jobsArgs` template in which `{jobs}` expands once, and an optional
// `budgetMinutes` the gate holds the run to, with an optional `budgetArgs` template in which
// `{minutes}` expands once (160/ADR-006 §1): the budget reaches the program through it, and the gate's
// own launch deadline is the budget plus a two-minute grace for the runner's report. ABSENT IS AN ANSWER — the gate runs
// `work.test` exactly as before, so a project that declares nothing sees no change. PRESENT AND
// FAULTY is the test runner's own refusal, keyed by the field, raised at compile time exactly as
// the other two are.
const TEST_GATE_KEY = "work.test.gate";
const JOBS_TOKEN = "{jobs}";
const MINUTES_TOKEN = "{minutes}";
// 190/ADR-005 §1, §2 — where the gate program writes its machine report, and the list of files a
// resumed run plans. Spelled by the declaration's templates, like the two above, so the gate never
// spells another program's flags.
const REPORT_TOKEN = "{report}";
const FILES_TOKEN = "{files}";
// The runner's report outlives its budget by this much before the gate's own deadline stops it.
const BUDGET_GRACE_MS = 2 * 60 * 1000;

function resolveTestGate(config) {
  const declared = config?.work?.test?.gate;
  if (declared == null) return Object.freeze({ ok: true, gate: null, allowTargeted: true });
  const fault = (field, message) =>
    refusal(TEST_RUNNER_DECLARATION_INVALID, `${TEST_GATE_KEY}.${field}`, `${TEST_GATE_KEY}.${field} ${message}`);

  if (!isPlainObject(declared)) {
    return refusal(
      TEST_RUNNER_DECLARATION_INVALID,
      TEST_GATE_KEY,
      `${TEST_GATE_KEY} is present and is not an object — it must carry the gate's \`args\` vector, and optionally \`jobsArgs\` and \`budgetMinutes\`. Absent means the gate runs \`work.test\`; present means it has to compile.`,
    );
  }

  if (declared.allowTargeted !== undefined && typeof declared.allowTargeted !== "boolean") {
    return fault("allowTargeted", "must be a boolean");
  }
  // Policy is independent of a replacement full-suite runner. A project can
  // opt out while keeping the ordinary work.test command for full regression.
  const allowTargeted = declared.allowTargeted ?? true;
  if (declared.allowTargeted !== undefined && Object.keys(declared).length === 1) {
    return Object.freeze({ ok: true, gate: null, allowTargeted });
  }
  if (declared.args === undefined) return fault("args", "is required — it is the argument vector the gate runs in place of work.test.args, and a gate declaration without one names no program");
  const argsProblem = stringArrayProblem(declared.args);
  if (argsProblem === -1) return fault("args", "must be an array — one element per argument, never one string a shell would re-split");
  if (argsProblem != null) return fault("args", `holds a non-string at index ${argsProblem} — every element reaches the child verbatim, so it must already be a string`);

  const jobsProblem = stringArrayProblem(declared.jobsArgs);
  if (jobsProblem === -1) return fault("jobsArgs", `must be an array — it is an argv TEMPLATE in which \`${JOBS_TOKEN}\` expands once, not a string`);
  if (jobsProblem != null) return fault("jobsArgs", `holds a non-string at index ${jobsProblem} — an argv template is a vector of strings`);
  if (declared.jobsArgs !== undefined && declared.jobsArgs.filter((element) => element.includes(JOBS_TOKEN)).length !== 1) {
    return fault("jobsArgs", `must carry the \`${JOBS_TOKEN}\` token in exactly one element — it is where the operator's worker count goes`);
  }

  const budgetProblem = stringArrayProblem(declared.budgetArgs);
  if (budgetProblem === -1) return fault("budgetArgs", `must be an array — it is an argv TEMPLATE in which \`${MINUTES_TOKEN}\` expands once, not a string`);
  if (budgetProblem != null) return fault("budgetArgs", `holds a non-string at index ${budgetProblem} — an argv template is a vector of strings`);
  if (declared.budgetArgs !== undefined && declared.budgetArgs.filter((element) => element.includes(MINUTES_TOKEN)).length !== 1) {
    return fault("budgetArgs", `must carry the \`${MINUTES_TOKEN}\` token in exactly one element — it is where the gate's budget goes`);
  }

  for (const [field, token] of [["reportArgs", REPORT_TOKEN], ["filesArgs", FILES_TOKEN]]) {
    const problem = stringArrayProblem(declared[field]);
    if (problem === -1) return fault(field, `must be an array — it is an argv TEMPLATE in which \`${token}\` expands once, not a string`);
    if (problem != null) return fault(field, `holds a non-string at index ${problem} — an argv template is a vector of strings`);
    if (declared[field] !== undefined && declared[field].filter((element) => element.includes(token)).length !== 1) {
      return fault(field, `must carry the \`${token}\` token in exactly one element`);
    }
  }
  const noLanesProblem = stringArrayProblem(declared.noLanesArgs);
  if (noLanesProblem === -1) return fault("noLanesArgs", "must be an array — the arguments that tell the gate program to skip its lanes");
  if (noLanesProblem != null) return fault("noLanesArgs", `holds a non-string at index ${noLanesProblem}`);

  if (declared.budgetMinutes !== undefined
    && (typeof declared.budgetMinutes !== "number" || !Number.isFinite(declared.budgetMinutes) || declared.budgetMinutes <= 0)) {
    return fault("budgetMinutes", "must be a positive number of minutes — the wall time a whole-tree sign-off may take before the gate row calls it over budget");
  }

  return Object.freeze({
    ok: true,
    allowTargeted,
    gate: Object.freeze({
      args: Object.freeze([...declared.args]),
      jobsArgs: declared.jobsArgs === undefined ? null : Object.freeze([...declared.jobsArgs]),
      budgetArgs: declared.budgetArgs === undefined ? null : Object.freeze([...declared.budgetArgs]),
      budgetMinutes: declared.budgetMinutes ?? null,
      reportArgs: declared.reportArgs === undefined ? null : Object.freeze([...declared.reportArgs]),
      filesArgs: declared.filesArgs === undefined ? null : Object.freeze([...declared.filesArgs]),
      noLanesArgs: declared.noLanesArgs === undefined ? null : Object.freeze([...declared.noLanesArgs]),
    }),
  });
}

// The toolchain the gate launches: `work.test` with its `args` replaced by the gate's, and the
// operator's worker count expanded into `jobsArgs`. `serial`, or no gate declaration, is the
// test runner unchanged. Which settings are LEGAL is the gate command's question, asked before it
// gets here; this only composes. A declared budget (160/ADR-006 §1) appends its expanded
// `budgetArgs` after the worker count, and bounds the launch at the budget plus the report's grace —
// with or without `budgetArgs`, so a program that cannot be told is still stopped. A serial launch
// carries neither (160/05 Q2): its deadline stays `work.test.deadlineMs`.
// `report`, `files` and `noLanes` (190/ADR-005) reach the program only through their declared
// templates. Asked for without one, they are dropped here, and the gate refuses a resume first.
function gateToolchain(toolchain, gate, { serial = false, jobs = null, report = null, files = null, noLanes = false } = {}) {
  if (serial || gate == null) return toolchain;
  const jobsVector = jobs == null || gate.jobsArgs == null
    ? []
    : gate.jobsArgs.map((element) => element.split(JOBS_TOKEN).join(String(jobs)));
  const budget = gate.budgetMinutes ?? null;
  const budgetVector = budget == null || gate.budgetArgs == null
    ? []
    : gate.budgetArgs.map((element) => element.split(MINUTES_TOKEN).join(String(budget)));
  // The gate is a whole-tree launch, so the selection's program goes with the args it replaces.
  return Object.freeze({
    ...toolchain,
    args: Object.freeze([
      ...gate.args,
      ...jobsVector,
      ...budgetVector,
      ...expand(gate.reportArgs, REPORT_TOKEN, report),
      ...expand(gate.filesArgs, FILES_TOKEN, files),
      ...(noLanes && gate.noLanesArgs != null ? gate.noLanesArgs : []),
    ]),
    selectProgramArgs: null,
    ...(budget == null ? {} : { deadlineMs: Math.round(budget * 60_000) + BUDGET_GRACE_MS }),
  });
}

// ── THE ONE EXPANSION RULE (ADR-001 §3) ──────────────────────────────────────────────────────

const expand = (template, token, value) => (value == null || template == null ? [] : template.map((element) => element.split(token).join(String(value))));

const FILE_TOKEN = "{file}";

// `selectArgs` is an argv TEMPLATE, and `{file}` expands ONCE PER SELECTED FILE, IN PLACE. A
// positional runner falls out as `["{file}"]` and a flag runner as `["--only", "{file}"]`, from
// the same rule — there is no `style` enum, because a two-member enum invites a third and the
// third is always the one that does not fit.
//
// TWO PROPERTIES THE ROWS PIN, and both are the rule rather than special cases:
//
//   · THE TEMPLATE IS NOT REPEATED. Three files against `["--only", "{file}"]` compose
//     `["--only", "a", "b", "c"]` and never `["--only","a","--only","b","--only","c"]`. Only the
//     in-place reading composes with a single declaration: a repeated template would make the
//     invariant prefix and the selection indistinguishable in the assembled argv.
//   · ZERO FILES SELECTS NOTHING, so the whole template collapses. That is what stops a flag being
//     left standing without the operand it introduces — `["--only"]` alone is a runner reading the
//     next thing on the line as its operand, which is the invariant prefix.
//
// A token that is not `{file}` is not a placeholder: it is neither expanded nor dropped, because
// honouring a second one would be a second rule, and silently dropping it would lose an argument
// the project declared.
function selectionArgs(selectArgs, files) {
  const template = Array.isArray(selectArgs) ? selectArgs : [];
  const selected = Array.isArray(files) ? files.filter((file) => typeof file === "string" && file.length > 0) : [];
  if (selected.length === 0) return Object.freeze([]);
  const vector = [];
  for (const element of template) {
    if (!element.includes(FILE_TOKEN)) {
      vector.push(element);
      continue;
    }
    for (const file of selected) vector.push(element.split(FILE_TOKEN).join(file));
  }
  return Object.freeze(vector);
}

// The full vector handed to the seam: the invariant prefix the project declared, then the
// selection. Two halves, in that order, and nothing between them. A launch that carries a selection
// takes `selectProgramArgs` as its prefix when one is declared (160/ADR-003); a launch that selects
// nothing is the whole-tree run and keeps `args`.
function argumentVector(toolchain, files) {
  const selection = selectionArgs(toolchain.selectArgs, files);
  const prefix = selection.length > 0 && Array.isArray(toolchain.selectProgramArgs) ? toolchain.selectProgramArgs : toolchain.args;
  return Object.freeze([...prefix, ...selection]);
}

// ── THE LAUNCH, AND WHAT AN OUTCOME MEANS (ADR-001 §6) ───────────────────────────────────────

// A DEADLINE EXPIRY IS NEVER GREEN, and neither is a failure to start. A run killed at its
// deadline produced NO verdict, and no verdict is not a green one — a suite that never finished
// tells you nothing about the code, and an agent that reads it as success ships on it. So the
// three seam outcomes map to three reported answers and two of them carry no verdict at all.
//
// PURE over the seam's own frozen envelope, so every row drives against a stub and the mapping is
// testable without starting anything.
function toolchainReport(observed) {
  const base = {
    outcome: observed.outcome,
    command: observed.command,
    args: observed.args,
    attempted: observed.attempted,
    deadlineMs: observed.deadlineMs,
    exitCode: observed.exitCode ?? null,
    signal: observed.signal ?? null,
    stdout: observed.stdout ?? "",
    stderr: observed.stderr ?? "",
  };
  if (observed.outcome === "exited") {
    const passed = observed.exitCode === 0;
    return Object.freeze({
      ...base,
      verdict: passed ? "passed" : "failed",
      status: passed ? 0 : 1,
      message: passed
        ? `${observed.attempted} exited 0`
        : `${observed.attempted} exited ${observed.exitCode ?? "on a signal"} — the run's own verdict is a failure`,
    });
  }
  if (observed.outcome === "deadline-expired") {
    return Object.freeze({
      ...base,
      verdict: null,
      status: 1,
      message: `${observed.attempted} did not finish within its ${observed.deadlineMs}ms deadline and was killed — a run that produced no verdict is a failure, never a pass`,
    });
  }
  return Object.freeze({
    ...base,
    verdict: null,
    status: 1,
    message: `${observed.attempted} could not be started: ${observed.error ?? "the child never ran"} — a run that never began is a failure, never a pass`,
  });
}

// One bounded launch, through the seam that already exists. `launch` is injected — named `launch`
// rather than after any process API on purpose, so the census that refuses a second way to start a
// child has nothing here to catch — and it defaults to `runBounded`. Note what is NOT in the call:
// no shell option, ever, and the deadline is the one the DECLARATION states rather than the seam's
// own default.
async function launchStep(step, options = {}) {
  const { cwd, env, launch = runBounded } = options;
  const observed = await launch({
    command: step.program,
    args: [...step.args],
    cwd,
    env,
    deadlineMs: step.deadlineMs,
  });
  return toolchainReport(observed);
}

// The test runner, launched over a selection.
async function launchRunner(toolchain, files, options = {}) {
  return await launchStep(
    {
      program: toolchain.program,
      args: argumentVector(toolchain, files),
      deadlineMs: toolchain.deadlineMs,
    },
    options,
  );
}

return { DEFAULT_REPORT_FORMAT, FILES_TOKEN, FILE_TOKEN, JOBS_TOKEN, REPORT_TOKEN, REPORT_FORMATS, SHIM_EXTENSIONS, TEST_RUNNER_DECLARATION_INVALID, TEST_RUNNER_UNDECLARED, TEST_RUNNER_UNRESOLVABLE, TOOLCHAIN_CONFIG_KEYS, TOOLCHAIN_REFUSAL_CODES, TOOLCHAIN_VERDICTS, WORKTREE_PREPARE_DECLARATION_INVALID, WORKTREE_PREPARE_UNRESOLVABLE, argumentVector, gateToolchain, launchRunner, launchStep, resolveProgram, resolveTestGate, resolveTestToolchain, resolveWorktreePrepare, selectionArgs, shimProblem, toolchainReport };
}
