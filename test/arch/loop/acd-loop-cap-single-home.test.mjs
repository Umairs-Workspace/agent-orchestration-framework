import { readRuntimeFiles } from "../../support/read-src-files.mjs";
import assert from "node:assert/strict";
import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { blockOrStatementAfter, matchedBraceBody, matchedParenSpan, stripComments } from "../../support/source-slice.mjs";
import { assertFamilyPurity } from "../../support/module-family.mjs";
// 61/FF-6111 — the leaf whose clamp and whose derived refusal this guard now also keeps.
import * as loopBounds from "@aof/contracts/loop-bounds";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..", "..");
// 229/ADR-007 §2 — the ceiling's key is `work.loop.maxAttempts`, read through the loop-bounds leaf's one accessor
// (`maxAttemptsFromConfig`, FF-6901's home for `work.loop.*`). A READ is a call to that accessor; the four
// resolution sites and the one inspector are unchanged in number and in their `?? 3`. The old namespace,
// `work.autonomous`, is read nowhere: the key is renamed, never aliased (the loop refuses it, `config-key-renamed`).
const CAP_READ = /\bmaxAttemptsFromConfig\([^()]*\)/gu;
const EXPECTED_READERS = Object.freeze([
  "packages/work/src/commands/run-retry.mjs",
  "packages/work/src/commands/resume.mjs",
  "packages/work/src/commands/run-start.mjs",
  "packages/work-loop/src/commands/loop.mjs",
]);
const DECLARATION_INSPECTORS = Object.freeze(["packages/work/src/doctor/loop-ready.mjs"]);
// 229/ADR-007 §2 retired the `autonomous` prompt and, with it, the prompt classifier this guard kept over it (the seven
// shell tokens, the closed one-driver rule, CAP-MUT-10…15): its subject no longer exists. `aof work start` is the one front
// door, and its descriptor is held by the plan and lifecycle controls (FF-22901, FF-22905).

async function modules(dir = path.join(root, "packages", "core", "src")) {
  const out = [];
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const target = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...await modules(target));
    else if (entry.name.endsWith(".mjs")) out.push(target);
  }
  return out;
}

function lineOf(text, at) {
  return text.slice(0, at).split("\n").length;
}

// THE CUT COMES FROM THE ONE HOME — `test/support/source-slice.mjs` (m47 / F-47-04-ARCH-2), and
// this gate is where that ratchet was still owed a payment. The retired form was
// `after.slice(0, after.indexOf(";"))`.
//
// THE TRUE REASON IT HAD TO GO, stated without embroidery. A SENTINEL END is forbidden AS A
// SPECIES: `acd-test-suite-registration`'s `SENTINEL_END` detector fails any `test/arch` gate
// holding one that the `POSITIONAL_SLICE_LEDGER` does not admit, and this gate was that ratchet's
// one outstanding red. The species is banned because the cut it makes is bounded by a token whose
// position nothing pins, so the region asserted over is not the region the rule is about; the one
// home cuts what the LANGUAGE says the read belongs to and returns null when no such region
// exists, which is why NOT FOUND is reported loudly here (naming the module and the line) rather
// than asserted over.
//
// AND THE REACH OF THE CHANGE, MEASURED rather than reasoned — both instruments driven over the
// same planted inputs, 2026-08-20:
//
//   plant                                     OLD sentinel cut      NEW structural cut
//   `maxAttempts`⏎`?? 3;`  (wrap BEFORE `??`)  resolver(3)           resolver(3)     — no delta
//   `maxAttempts ??`⏎`3;`  (wrap AFTER  `??`)  resolver(3)           inspector, body `"??"`
//   `maxAttempts ?? 3;`    (inline)            resolver(3)           resolver(3)     — no delta
//   `maxAttempts;`         (inspector)         inspector             inspector       — no delta
//   `maxAttempts` with NO `;` after it         inspector             NOT FOUND (null)
//
// So: a wrap BEFORE the `??` is SPANNED — `blockOrStatementAfter` skips leading whitespace before
// it computes the line boundary — which is the form the tree actually uses
// (`loop.mjs:136`, `:375` wrap the sibling `heartbeatStaleMs` exactly that way), and `CAP-PC-01`
// drives it. A wrap BETWEEN the `??` and its literal is NOT spanned and reads as an INSPECTOR —
// which fails LOUDLY on both set equalities (an unadmitted second inspector AND a recorded
// resolver gone stale), never silently. That is the honest reach; it is not "nothing changed".
//
// What the retired form did NOT do, also measured, because overclaiming in the other direction is
// the same defect: widening the slice's end could not manufacture a FALSE resolver here. The
// predicate `/^\s*\?\?\s*(\d+)\b/u` is `^`-ANCHORED, so a `?? 3` further downstream never matched;
// with no `;` after the read the "statement" simply became empty or the whole remainder, and the
// site read as an inspector. The defect was the species and the silence, not a measured false pass.
function capSites(code, rel) {
  const sites = [];
  for (const match of code.matchAll(CAP_READ)) {
    const line = lineOf(code, match.index);
    const region = blockOrStatementAfter(code, match.index + match[0].length);
    assert.ok(
      region != null,
      `${rel}:${line}: NOT FOUND — no statement or block follows the \`maxAttemptsFromConfig(…)\` read, so the region this gate classifies cannot be cut. Fix the cut; never widen it back into a positional slice.`,
    );
    const fallback = /^\s*\?\?\s*(\d+)\b/u.exec(region.body);
    sites.push({ kind: fallback == null ? "inspector" : "resolver", fallback: fallback?.[1] ?? null, line });
  }
  return sites;
}

// PURE — a list of `{ rel, code }` source units in, a list of problems out. `[]` is green.
//
// This is the instrument the REAL `packages/core/src/` tree is measured by AND the one every `CAP-MUT-0x` plant
// below is driven through, so what the plants prove is the reading the tree gets rather than a
// second, kinder reading written beside it. Before this existed, `CAP-MUT-01`/`02`/`03` were
// discharged by a real-tree `deepEqual` with no executed mutation at all — which the story's own
// Acceptance clause refuses as "a neighbouring assertion".
function capProblems(units) {
  const problems = [];
  const resolvers = new Set();
  const inspectors = new Set();
  for (const { rel, code } of units) {
    for (const site of capSites(code, rel)) {
      if (site.kind === "resolver") {
        resolvers.add(rel);
        if (site.fallback !== "3") {
          problems.push(`CAP-MUT-06: ${rel}:${site.line} resolves the cap with \`?? ${site.fallback}\` — every resolver falls back to the one existing literal 3; a second literal is a second bound`);
        }
      } else {
        inspectors.add(rel);
      }
    }
  }
  for (const rel of [...resolvers].sort()) {
    if (!EXPECTED_READERS.includes(rel)) {
      problems.push(`CAP-MUT-01/02: ${rel} RESOLVES work.loop.maxAttempts — a new resolution site is a second home for the bound, not a convenience. Supplying a default is what makes a module a resolver, whichever partition it would otherwise fall into.`);
    }
  }
  for (const rel of EXPECTED_READERS) {
    if (!resolvers.has(rel)) {
      problems.push(`CAP-MUT-04: ${rel} is a RECORDED cap resolver that no longer resolves the key — a stale permission. The record may now be REDUCED; a recorded reader with no subject is how a fifth one later slips in unnoticed.`);
    }
  }
  for (const rel of [...inspectors].sort()) {
    if (!DECLARATION_INSPECTORS.includes(rel)) {
      problems.push(`CAP-MUT-03: ${rel} reads work.loop.maxAttempts with NO default and is not the one admitted declaration inspector — declaration inspection is a closed one-module admission (ADR-007 §4, ADR-010 §12), not a fifth reader.`);
    }
  }
  for (const rel of DECLARATION_INSPECTORS) {
    if (!inspectors.has(rel)) {
      problems.push(`CAP-MUT-05: ${rel} is the admitted \`cap-declared\` inspector but no longer reads the declaration — the admission has no subject and must be struck.`);
    }
  }
  return problems;
}

// PURE — the same units, over the RETIRED `work.autonomous.*` namespace (CAP-MUT-07 / CAP-MUT-08).
// 229/ADR-007 §2 moved its only key, `maxAttempts`, to `work.loop.maxAttempts`, so the namespace is closed at ZERO
// keys: no source reads `work.autonomous.<anything>`, and the accessor that replaced it is present in the leaf.
function keyProblems(units) {
  const problems = [];
  const found = new Map();
  for (const { rel, code } of units) {
    for (const match of code.matchAll(/autonomous\?\.([A-Za-z][A-Za-z0-9]*)/gu)) {
      if (!found.has(match[1])) found.set(match[1], new Set());
      found.get(match[1]).add(rel);
    }
  }
  for (const key of [...found.keys()].sort()) {
    problems.push(`CAP-MUT-07: work.autonomous.${key} is read by ${[...found.get(key)].sort().join(", ")} — the namespace was renamed at 229/ADR-007 and is read nowhere; the ceiling is work.loop.maxAttempts`);
  }
  const home = units.find(({ rel }) => rel === LOOP_BOUND_HOME)?.code ?? "";
  if (!/export const maxAttemptsFromConfig\b/u.test(home)) {
    problems.push(`CAP-MUT-08: ${LOOP_BOUND_HOME} no longer exports maxAttemptsFromConfig — the one accessor of work.loop.maxAttempts disappeared`);
  }
  return problems;
}

const LOOP_BOUND_HOME = "packages/contracts/src/loop-bounds.mjs";
const LOOP_BOUND_DEFAULTS = Object.freeze([
  "DEFAULT_START_TO_CLOSE_MS",
  "DEFAULT_HEARTBEAT_MS",
  "DEFAULT_SCHEDULE_TO_START_MS",
  "DEFAULT_SCHEDULE_TO_CLOSE_MS",
  "DEFAULT_STARTUP_GRACE_MS",
  "DEFAULT_REVIEW_ROUNDS",
  "MAX_REVIEW_ROUNDS",
  "DEFAULT_BUILD_NO_PROGRESS_ROUNDS",
  "MAX_BUILD_NO_PROGRESS_ROUNDS",
  "DEFAULT_PROGRESS_MAX_RESETS",
]);

function loopBoundHomeProblems(units) {
  const problems = [];
  const readers = units
    .filter(({ code }) => /(?:\.config|\bconfig)\?*\.work\?*\.loop\b/u.test(code))
    .map(({ rel }) => rel)
    .sort();
  if (readers.length !== 1 || readers[0] !== LOOP_BOUND_HOME) {
    problems.push(`FF-6901: work.loop.* resolves only in ${LOOP_BOUND_HOME}; found ${readers.join(", ") || "none"}`);
  }
  const home = units.find(({ rel }) => rel === LOOP_BOUND_HOME)?.code ?? "";
  for (const name of LOOP_BOUND_DEFAULTS) {
    if (!new RegExp(`\\b${name}\\b`, "u").test(home)) problems.push(`FF-6901: ${LOOP_BOUND_HOME} is missing ${name}`);
    for (const unit of units.filter(({ rel }) => rel !== LOOP_BOUND_HOME)) {
      if (new RegExp(`\\b(?:const|let|var)\\s+${name}\\b`, "u").test(unit.code)) {
        problems.push(`FF-6901: ${unit.rel} declares standalone loop-bound authority ${name}`);
      }
    }
  }
  for (const unit of units.filter(({ rel }) => rel !== LOOP_BOUND_HOME)) {
    if (/\b15\s*\*\s*60\s*\*\s*1000\b|\b900_?000\b/u.test(unit.code)) {
      problems.push(`FF-6901: ${unit.rel} declares a standalone 15-minute heartbeat default`);
    }
    if (/\bheartbeatStaleMs\b/u.test(unit.code)) {
      problems.push(`FF-6901: ${unit.rel} reads the retired work.autonomous.heartbeatStaleMs bypass`);
    }
  }
  // ANNEXATION — the home answers `work.loop.maxAttempts` RAW (229/ADR-007: no default, so it resolves nothing) and reads no POOL bound
  // (`work?.dispatch?.concurrency`, `packages/core/src/work/dispatch.mjs`'s key). Its OWN
  // `work.loop.dispatch.concurrency` (129/07) is read as `loopConfig(workspace)?.dispatch?.concurrency`
  // and is a `work.loop.*` key this home exists to hold, so the pool read is told apart by the
  // object it hangs off (`work?.`), never by the key's last two segments.
  if (/maxAttempts\s*\?\?|autonomous\?\.maxAttempts|work\??\.dispatch\??\.concurrency/u.test(home)) {
    problems.push("FF-6901: loop-bounds annexes maxAttempts or dispatch concurrency");
  }
  return problems;
}

// PURE — CAP-MUT-09, over the loop command's own text.
function privateDefaultProblems(rel, code) {
  const match = /\bconst\s+(DEFAULT_?CAP|CAP_DEFAULT)\b/u.exec(code);
  return match == null ? [] : [`CAP-MUT-09: ${rel}:${lineOf(code, match.index)} declares \`${match[1]}\` — the loop reads the existing fallback literal; it never chooses a private default`];
}

// PURE — CAP-MUT-18…20, over the bundle manifest's command ids.
function manifestProblems(commandIds) {
  const problems = [];
  if (commandIds.includes("autonomous")) problems.push("an `autonomous` member returned to the bundle manifest — the command was deleted at 229/ADR-007; `aof work start` is the one front door");
  if (commandIds.includes("loop")) problems.push("a `loop` member was added to the bundle manifest — the loop is a CLI verb, never a second prompt door");
  for (const id of commandIds.filter((candidate) => /^drive-/u.test(candidate))) {
    problems.push(`a \`${id}\` member was added to the bundle manifest — a \`drive-*\` door is a second range driver`);
  }
  return problems;
}

async function sourceUnits() {
  const files = (await readRuntimeFiles(root)).map(file => file.path);
  const units = [];
  for (const file of files) {
    units.push({ rel: path.relative(root, file).replaceAll("\\", "/"), code: stripComments(await readFile(file, "utf8")) });
  }
  return units;
}

const without = (units, rel) => units.filter((unit) => unit.rel !== rel);
const replacing = (units, rel, code) => [...without(units, rel), { rel, code }];

// ── 61/FF-6111 — THE CLAMP, AND THE KEY THAT IS TWO BOUNDS ───────────────────
//
// 61/ADR-009 adds one clamp and refuses one key. Both legs are measured HERE, in
// the guard 53 and 69 already keep over this key, because the question "how many
// bounds does this key resolve to?" is answered by its call sites and nowhere else
// — a note recording "two" would go stale the day one of them changed, which is
// exactly the failure mode ADR-009 §4's refusal is designed to outlive.
//
// THE TUNABLE SET IS THE REGISTRY'S, never restated here: the keys are read from
// the arbiter record's `parameter-tuning:` edge (ADR-008 §4), so a key added to or
// removed from that record moves this census with it.
const ARBITER = "packages/acd/assets/controls/speed-thoroughness-autonomy.md";
const CAP_KEY = "work.loop.maxAttempts";

// The BOUND each cap resolution site actually resolves, keyed by the identifier the
// language binds the read to. CLOSED in both directions: a binder this table does
// not name is reported (never silently counted as a new bound, and never silently
// dropped), so the day a fifth spelling appears the census says so instead of
// quietly changing the count that drives the refusal.
const BOUND_BY_BINDER = Object.freeze({
  resolveAttemptCeiling: Object.freeze({ bound: "the attempt ceiling", exhaustedBy: "a run being retried" }),
  maxAttempts: Object.freeze({ bound: "the attempt ceiling", exhaustedBy: "a run being retried" }),
  cap: Object.freeze({ bound: "the per-(ref, phase) drive-cycle ceiling", exhaustedBy: "a phase being driven again" }),
});

// THE BINDER A READ BELONGS TO — the outward cut, and the counterpart to
// `blockOrStatementAfter`'s inward one. It walks back to the nearest statement
// DELIMITER (`;` `{` `}` `,`), which is a boundary the language draws, never a
// fixed window and never an `indexOf` sentinel whose position nothing pins; and it
// returns null when the head holds no binding at all, so the caller reports NOT
// FOUND rather than classifying a region it could not cut. A `return` is bound to
// the function it returns from, which is how `resolveAttemptCeiling` — a resolver
// with no assignment target — is classified at all.
const STATEMENT_DELIMITERS = ";{},";
function binderOf(code, at) {
  let start = at;
  while (start > 0 && !STATEMENT_DELIMITERS.includes(code[start - 1])) start -= 1;
  const head = code.slice(start, at);
  const declared = /(?:const|let|var)\s+([A-Za-z_$][\w$]*)\s*=/u.exec(head);
  if (declared != null) return declared[1];
  const property = /^\s*([A-Za-z_$][\w$]*)\s*:/u.exec(head);
  if (property != null) return property[1];
  if (/^\s*return\b/u.test(head)) {
    const enclosing = [...code.slice(0, at).matchAll(/function\s+([A-Za-z_$][\w$]*)\s*\(/gu)];
    if (enclosing.length > 0) return enclosing.at(-1)[1];
  }
  return null;
}

// PURE — the same `{ rel, code }` units, and out comes the set of DISTINCT bounds
// the attempt key resolves to, with the sites that resolve each. Declaration
// INSPECTION resolves no bound (it supplies no default), so it is not counted: the
// question is how many bounds a single write to this key would move.
function resolvedAttemptBounds(units) {
  const problems = [];
  const bounds = new Map();
  for (const { rel, code } of units) {
    for (const match of code.matchAll(CAP_READ)) {
      const line = lineOf(code, match.index);
      const region = blockOrStatementAfter(code, match.index + match[0].length);
      if (region == null || !/^\s*\?\?\s*\d+\b/u.test(region.body)) continue;
      const binder = binderOf(code, match.index);
      if (binder == null) {
        problems.push(`FF-6111: ${rel}:${line}: NOT FOUND — the resolved cap is bound to nothing this cut can name, so the BOUND it resolves cannot be classified. Fix the cut; never guess the bound.`);
        continue;
      }
      if (!Object.prototype.hasOwnProperty.call(BOUND_BY_BINDER, binder)) {
        problems.push(`FF-6111: ${rel}:${line} binds the resolved cap to \`${binder}\`, which BOUND_BY_BINDER does not name — a resolution site whose bound is unclassified would silently move the count that drives \`step-would-be-compound\`. Name the bound it resolves, or stop resolving the key here.`);
        continue;
      }
      const declared = BOUND_BY_BINDER[binder];
      if (!bounds.has(declared.bound)) bounds.set(declared.bound, { ...declared, sites: [] });
      bounds.get(declared.bound).sites.push(`${rel}:${line}`);
    }
  }
  return { bounds: [...bounds.values()], problems };
}

// PURE — 61/ADR-009 §2's "no floors/ceilings table anywhere". A second home for a
// bound that already exists where the knob is resolved is the species F-6900 /
// F-69-V7 / F-69-V8 indict; two homes for one number become two different numbers
// the first time either is edited. A module that spells a tunable key AND declares
// a `floor:`/`ceiling:` beside it is that second home.
function rangeTableProblems(units, tunableKeys) {
  const problems = [];
  for (const { rel, code } of units) {
    const named = tunableKeys.filter((key) => code.includes(key));
    if (named.length === 0) continue;
    const declaration = /\b(floor|ceiling)\s*:/u.exec(code);
    if (declaration != null) {
      problems.push(`FF-6111: ${rel}:${lineOf(code, declaration.index)} declares \`${declaration[1]}:\` beside the tunable key(s) ${named.join(", ")} — the range lives in each bound's own resolver and is ASKED, never looked up. A table here is a second home for a number that already exists.`);
    }
  }
  return problems;
}

function tunableKeysFrom(record) {
  const declared = /^parameter-tuning:\s*\[([^\]]*)\]/mu.exec(record);
  if (declared == null) return null;
  return declared[1].split(",").map((entry) => entry.trim().replace(/^config:/u, "")).filter(Boolean);
}

export const archTests = [
  {
    name: "arch/69 FF-6901 extension (acd-loop-cap-single-home): work.loop deadlines and caps have one leaf while maxAttempts and dispatch concurrency stay put",
    run: async () => {
      const units = await sourceUnits();
      assert.deepEqual(loopBoundHomeProblems(units), []);
      assert.deepEqual(capProblems(units), [], "the pre-existing maxAttempts reader set is byte-for-byte intact");

      const secondHome = [...units, {
        rel: "packages/core/src/second-loop-bound-home.mjs",
        code: "const grace = workspace?.config?.work?.loop?.startupGraceMs ?? 99;\n",
      }];
      assert.match(loopBoundHomeProblems(secondHome).join("\n"), /second-loop-bound-home/u);
      const annexed = replacing(units, LOOP_BOUND_HOME, `${units.find((unit) => unit.rel === LOOP_BOUND_HOME).code}\nconst cap = config?.work?.loop?.maxAttempts ?? 3;\n`);
      assert.match(loopBoundHomeProblems(annexed).join("\n"), /annexes maxAttempts/u);
      // 129/07 — the POOL bound annexed into the home is named; the home's own
      // `loopConfig(workspace)?.dispatch?.concurrency` (the real tree) is not an annexation.
      const annexedPool = replacing(units, LOOP_BOUND_HOME, `${units.find((unit) => unit.rel === LOOP_BOUND_HOME).code}\nconst lanes = workspace?.config?.work?.dispatch?.concurrency;\n`);
      assert.match(loopBoundHomeProblems(annexedPool).join("\n"), /annexes maxAttempts or dispatch concurrency/u);
      assert.match(units.find((unit) => unit.rel === LOOP_BOUND_HOME).code, /loopConfig\(workspace\)\?\.dispatch\?\.concurrency/u, `${LOOP_BOUND_HOME}: NOT FOUND — the home's own lane-bound read is absent (129/07)`);
      assert.doesNotMatch(loopBoundHomeProblems(units).join("\n"), /annexes/u, "the home's own work.loop.dispatch.concurrency read is not an annexation");
      const duplicate = [...units, { rel: "packages/core/src/commands/private-loop-bound.mjs", code: "const DEFAULT_HEARTBEAT_MS = 15 * 60 * 1000;\n" }];
      const duplicateProblems = loopBoundHomeProblems(duplicate).join("\n");
      assert.match(duplicateProblems, /private-loop-bound.*standalone loop-bound authority DEFAULT_HEARTBEAT_MS/u);
      assert.match(duplicateProblems, /private-loop-bound.*standalone 15-minute heartbeat default/u);
      const retired = [...units, { rel: "packages/core/src/commands/legacy-heartbeat.mjs", code: "const stale = config?.work?.autonomous?.heartbeatStaleMs;\n" }];
      assert.match(loopBoundHomeProblems(retired).join("\n"), /retired work\.autonomous\.heartbeatStaleMs/u);
    },
  },
  {
    name: "arch/53 FF-5310 (acd-loop-cap-single-home): four cap resolvers use literal three and one named declaration inspector supplies no default",
    run: async () => {
      const units = await sourceUnits();
      assert.ok(units.length > 150, `packages/core/src/**/*.mjs was actually walked: ${units.length} modules`);
      assert.deepEqual(capProblems(units), [], "the measured RESOLUTION and DECLARATION-INSPECTION sets are each closed by exact equality, in both directions");
      for (const rel of EXPECTED_READERS) {
        const code = stripComments(await readFile(path.join(root, rel), "utf8"));
        assert.ok(capSites(code, rel).some((site) => site.kind === "resolver" && site.fallback === "3"), `${rel}: the cap access itself is followed by ?? 3, in the statement the language says the read belongs to`);
      }
      const inspectorRel = DECLARATION_INSPECTORS[0];
      const inspector = stripComments(await readFile(path.join(root, inspectorRel), "utf8"));
      assert.deepEqual(capSites(inspector, inspectorRel).map((site) => site.kind), ["inspector"], "the cap-declared scorer yields a boolean/evidence and never resolves a value");
    },
  },
  {
    name: "arch/53 FF-5310 (acd-loop-cap-single-home): CAP-MUT-01…06 and CAP-PC-01…03 — each planted cap-classification defect is caught by the same classifier the real tree is measured by",
    run: async () => {
      const units = await sourceUnits();
      // THE CONTROL FIRST: the unmutated tree is clean, so a classifier that simply always
      // complains cannot be mistaken for one that detects the plants.
      assert.deepEqual(capProblems(units), [], "control: the unmutated src tree is clean");

      const inspectorRel = DECLARATION_INSPECTORS[0];
      const plants = [
        {
          id: "CAP-MUT-01",
          units: [...units, { rel: "packages/core/src/commands/fifth-home.mjs", code: "const cap = maxAttemptsFromConfig(ctx.workspace.config) ?? 3;\n" }],
          reports: ["CAP-MUT-01/02", "packages/core/src/commands/fifth-home.mjs"],
        },
        {
          id: "CAP-MUT-02",
          units: replacing(units, inspectorRel, "  const declaredCap = maxAttemptsFromConfig(config) ?? 3;\n"),
          reports: ["CAP-MUT-01/02", inspectorRel, "CAP-MUT-05"],
        },
        {
          id: "CAP-MUT-03",
          units: [...units, { rel: "packages/core/src/second-inspector.mjs", code: "const declared = maxAttemptsFromConfig(config);\n" }],
          reports: ["CAP-MUT-03", "packages/core/src/second-inspector.mjs"],
        },
        {
          id: "CAP-MUT-04",
          units: without(units, "packages/work/src/commands/run-start.mjs"),
          reports: ["CAP-MUT-04", "packages/work/src/commands/run-start.mjs", "may now be REDUCED"],
        },
        {
          id: "CAP-MUT-05",
          units: replacing(units, inspectorRel, "const nothing = 1;\n"),
          reports: ["CAP-MUT-05", inspectorRel],
        },
        {
          id: "CAP-MUT-06",
          units: replacing(units, "packages/work/src/commands/run-retry.mjs", "const maxAttempts = input.maxAttempts ?? maxAttemptsFromConfig(ctx.workspace.config) ?? 5;\n"),
          reports: ["CAP-MUT-06", "packages/work/src/commands/run-retry.mjs", "?? 5"],
        },
      ];
      for (const plant of plants) {
        const problems = capProblems(plant.units);
        assert.ok(problems.length > 0, `${plant.id}: the plant was NOT caught — this classifier is what the real tree is measured by`);
        const report = problems.join("\n");
        for (const needle of plant.reports) assert.ok(report.includes(needle), `${plant.id}: the report must name ${needle}\n${report}`);
      }

      // CAP-PC-01 — a resolver whose `?? 3` WRAPS onto the next line is still a resolver. No
      // resolver in the tree wraps today, so this control has to be SYNTHETIC or it is vacuous;
      // the shape planted is the one the tree really uses for the sibling key
      // (`packages/core/src/commands/loop.mjs:136`, `:375` wrap `heartbeatStaleMs` exactly this way).
      const wrapped = "    const cap = maxAttemptsFromConfig(ctx.workspace.config)\n      ?? 3;\n";
      assert.deepEqual(capSites(wrapped, "synthetic/wrapped.mjs"), [{ kind: "resolver", fallback: "3", line: 1 }], "CAP-PC-01: adjacency spans a wrap placed BEFORE the `??` — it is still a resolver");
      assert.deepEqual(capProblems(replacing(units, "packages/work-loop/src/commands/loop.mjs", wrapped)), [], "CAP-PC-01: a wrapped resolver raises no problem at all");

      // …and the reach recorded honestly: a wrap placed BETWEEN the `??` and its literal is NOT
      // spanned. It reads as an inspector, which is LOUD on both closed sets rather than silent.
      const wrappedAfter = "    const cap = maxAttemptsFromConfig(ctx.workspace.config) ??\n      3;\n";
      assert.deepEqual(capSites(wrappedAfter, "synthetic/wrapped-after.mjs").map((site) => site.kind), ["inspector"], "measured: a wrap between `??` and its literal is not spanned");
      const loud = capProblems(replacing(units, "packages/work-loop/src/commands/loop.mjs", wrappedAfter));
      assert.ok(loud.some((problem) => problem.includes("CAP-MUT-03")) && loud.some((problem) => problem.includes("CAP-MUT-04")), `a wrap after the \`??\` fails loudly on BOTH closed sets, never silently:\n${loud.join("\n")}`);

      // CAP-PC-02 — an unrelated `??` PRECEDING the cap access is ignored; classification follows
      // the cap access itself. This is `run-retry.mjs:62` and `loop.mjs:155`'s real shape.
      assert.deepEqual(
        capSites("const cap = input.maxAttempts ?? maxAttemptsFromConfig(config) ?? 3;\n", "synthetic/preceding.mjs"),
        [{ kind: "resolver", fallback: "3", line: 1 }],
        "CAP-PC-02: the preceding operator is not the cap's default",
      );

      // CAP-PC-03 — the sole admitted inspector reading the declaration with no `??` is no
      // violation, and its `FALLBACK_MAX_ATTEMPTS` living only in the evidence text is admitted.
      assert.deepEqual(capProblems(replacing(units, inspectorRel, "const declaredCap = maxAttemptsFromConfig(config);\nconst why = `retry fallback: ${FALLBACK_MAX_ATTEMPTS}`;\n")), [], "CAP-PC-03: declaration inspection is an admitted act");

      // …and the one-home cut reports NOT FOUND, naming the MODULE and the line, rather than
      // asserting over a region it could not cut.
      assert.throws(
        () => capSites("export const cap = maxAttemptsFromConfig(config)", "packages/core/src/synthetic/no-statement.mjs"),
        /src\/synthetic\/no-statement\.mjs:1: NOT FOUND/u,
        "an uncuttable region fails loudly and names the module, not just a bare line number",
      );
    },
  },
  {
    name: "arch/53 FF-5310 (acd-loop-cap-single-home): work.autonomous is read nowhere, work.loop.maxAttempts has one accessor, and loop declares no private cap default",
    run: async () => {
      const units = await sourceUnits();
      assert.ok(units.length > 150, `packages/core/src/**/*.mjs was actually walked: ${units.length} modules`);
      assert.deepEqual(keyProblems(units), [], "control: the renamed namespace is read nowhere, and the leaf exports the one accessor");
      const loopRel = "packages/work-loop/src/commands/loop.mjs";
      const loop = units.find((unit) => unit.rel === loopRel);
      assert.ok(loop != null, `${loopRel}: was read`);
      assert.deepEqual(privateDefaultProblems(loopRel, loop.code), [], "control: the loop reads the existing fallback literal");

      // CAP-MUT-07 — the old namespace read again, under any key.
      const back = keyProblems([...units, { rel: "packages/core/src/commands/greedy.mjs", code: "const n = config?.work?.autonomous?.maxAttempts ?? 3;\n" }]);
      assert.equal(back.length, 1, `CAP-MUT-07: exactly the revived read is reported\n${back.join("\n")}`);
      assert.ok(back[0].includes("CAP-MUT-07") && back[0].includes("maxAttempts") && back[0].includes("packages/core/src/commands/greedy.mjs"), back[0]);

      // CAP-MUT-08 — the accessor disappearing from the leaf is equally a failure.
      const gone = keyProblems(units.map((unit) => ({ rel: unit.rel, code: unit.code.replaceAll("export const maxAttemptsFromConfig", "export const somethingElse") })));
      assert.ok(gone.some((problem) => problem.includes("CAP-MUT-08") && problem.includes("maxAttemptsFromConfig")), `CAP-MUT-08: a lost accessor is caught\n${gone.join("\n")}`);

      // CAP-MUT-09 — a private cap default declared in the loop command.
      const priv = privateDefaultProblems(loopRel, "const DEFAULT_CAP = 5;\nexport const loopCommand = {};\n");
      assert.equal(priv.length, 1, "CAP-MUT-09: a private default is caught");
      assert.ok(priv[0].includes("CAP-MUT-09") && priv[0].includes("DEFAULT_CAP") && priv[0].includes(`${loopRel}:1`), priv[0]);
    },
  },
  {
    name: "arch/53 FF-5310 (acd-loop-cap-single-home): bundle gains no loop/drive wrapper and ships no autonomous door",
    run: async () => {
      const manifest = JSON.parse(await readFile(path.join(root, "packages", "acd", "assets", "bundle.json"), "utf8"));
      const members = manifest.members ?? manifest;
      assert.ok(Array.isArray(members) && members.length > 20, `bundle manifest was actually read: ${members.length} members`);
      const commandIds = members.filter((member) => member.kind === "command").map((member) => member.id);
      assert.deepEqual(manifestProblems(commandIds), [], "no second range driver was added, and the deleted autonomous door stayed deleted");
      // The plants, through the same pure checker.
      assert.ok(manifestProblems([...commandIds, "loop"]).some((problem) => problem.includes("`loop` member")), "a /aof:loop member is named");
      assert.ok(manifestProblems([...commandIds, "drive-continue"]).some((problem) => problem.includes("drive-continue")), "a /aof:drive-continue member is named");
      assert.ok(manifestProblems([...commandIds, "autonomous"]).some((problem) => problem.includes("`autonomous` member returned")), "a revived autonomous door is named");
      for (const name of ["refine.md", "build.md", "verify.md"]) {
        const text = await readFile(path.join(root, "packages", "acd", "assets", "commands", name), "utf8");
        assert.ok(text.length > 500, `${name} was actually read`);
      }
    },
  },
  {
    name: "arch/61 FF-6111 (acd-loop-cap-single-home): the one missing clamp lands at its own funnel, and the value-shaped resolvers are DERIVED from the callables rather than a parallel allow-list",
    run: async () => {
      const units = await sourceUnits();
      // THE PRE-EXISTING RECORDS FIRST — this extension is additive, and both
      // standing rules are re-asserted from 61's side before anything new is.
      assert.deepEqual(loopBoundHomeProblems(units), [], "69/FF-6901: the new ceiling constant lives in the leaf and in no other module, and the leaf still annexes neither the cap nor dispatch concurrency");
      assert.deepEqual(capProblems(units), [], "53/FF-5310: the four-site reader set and each site's `?? 3` fallback are byte-intact");

      // ADR-009 §2's probe bounds something only where a clamp exists, so this is
      // the leg that makes the probe more than a bound-shaped nothing.
      const ranges = [
        ["work.loop.reviewRounds", loopBounds.MAX_REVIEW_ROUNDS],
        ["work.loop.buildNoProgressRounds", loopBounds.MAX_BUILD_NO_PROGRESS_ROUNDS],
      ];
      for (const [key, ceiling] of ranges) {
        const resolve = loopBounds.LOOP_BOUND_VALUE_RESOLVERS[key];
        assert.notEqual(resolve(ceiling + 1), ceiling + 1, `${key}: resolve(ceiling + 1) !== ceiling + 1`);
        assert.notEqual(resolve(0), 0, `${key}: resolve(floor - 1) !== floor - 1`);
        assert.equal(resolve(ceiling), ceiling, `${key}: and the ceiling resolves to itself, so the clamp bounds rather than refuses`);
        assert.equal(loopBounds.rangeProbe(key, ceiling + 1).admissible, false, `${key}: one past the ceiling is not admissible`);
        assert.equal(loopBounds.rangeProbe(key, ceiling).admissible, true, `${key}: the ceiling itself is`);
      }

      // DERIVED FROM THE CALLABLES, and the key sets are equal in both directions.
      assert.deepEqual(
        Object.keys(loopBounds.LOOP_BOUND_VALUE_RESOLVERS).sort(),
        Object.keys(loopBounds.LOOP_BOUND_CONFIG_RESOLVERS).sort(),
        "a value-shaped resolver cannot name a key its config-shaped sibling does not",
      );
      const callables = new Set(Object.values(loopBounds).filter((value) => typeof value === "function"));
      for (const [key, resolver] of Object.entries(loopBounds.LOOP_BOUND_VALUE_RESOLVERS)) {
        assert.equal(typeof resolver, "function", `${key} maps to a callable`);
        assert.ok(callables.has(resolver), `${key} maps to one of the leaf's OWN resolvers, not to a copy of one`);
      }

      // …and in the source the map's values are bare identifiers. A quoted name
      // there would be a parallel allow-list wearing a resolver's shape — able to
      // claim a key nothing actually resolves.
      const home = units.find((unit) => unit.rel === LOOP_BOUND_HOME)?.code ?? "";
      const declaredAt = home.indexOf("LOOP_BOUND_VALUE_RESOLVERS");
      assert.ok(declaredAt >= 0, `${LOOP_BOUND_HOME}: NOT FOUND — LOOP_BOUND_VALUE_RESOLVERS is not declared`);
      const literal = matchedBraceBody(home, declaredAt);
      assert.ok(literal != null, `${LOOP_BOUND_HOME}: NOT FOUND — the value-resolver map's object literal could not be cut`);
      const entries = [...literal.matchAll(/"([^"]+)"\s*:\s*([^,\n]+)/gu)];
      assert.equal(entries.length, Object.keys(loopBounds.LOOP_BOUND_VALUE_RESOLVERS).length, "every declared entry was read from the literal");
      for (const [, key, value] of entries) {
        assert.match(value.trim(), /^[A-Za-z_$][\w$]*$/u, `${key} maps to a bare identifier, never a quoted resolver name`);
      }

      // THE CLAMP IS AT THE ONE FUNNEL both stall paths and the config path arrive
      // through — cut structurally, so a moved declaration reports NOT FOUND.
      const funnelAt = home.indexOf("resolveBuildNoProgressRounds =");
      assert.ok(funnelAt >= 0, `${LOOP_BOUND_HOME}: NOT FOUND — the no-progress resolver is not declared`);
      const params = matchedParenSpan(home, funnelAt);
      const clamp = params == null ? null : matchedParenSpan(home, params.close);
      assert.ok(clamp != null, `${LOOP_BOUND_HOME}: NOT FOUND — the no-progress resolver's clamping call could not be cut`);
      assert.match(clamp.body, /MAX_BUILD_NO_PROGRESS_ROUNDS/u, "the ceiling is applied inside the resolver every door funnels through");
      assert.match(clamp.body, /positiveInteger/u, "and the floor is still enforced by the same funnel");

      // The leaf is still a leaf: it depends on nothing outside itself, so asking it whether a value
      // is in range cannot read a file, and cannot write one. The unit is the FAMILY (119/ADR-002) —
      // if the bounds home is ever decomposed into `packages/core/src/loop-bounds/`, the edges inside it are the
      // module's own wiring rather than dependencies out of it, while a bare specifier or a node
      // builtin is still a violation.
      await assertFamilyPurity(assert, root, LOOP_BOUND_HOME);
    },
  },
  {
    name: "arch/61 FF-6111 (acd-loop-cap-single-home): the attempt key resolves to MORE THAN ONE bound — counted from its own call sites — so every step on it is refused step-would-be-compound, and no range is declared for it anywhere",
    run: async () => {
      const units = await sourceUnits();
      const record = await readFile(path.join(root, ARBITER), "utf8");
      const tunable = tunableKeysFrom(record);
      assert.ok(tunable != null, `${ARBITER}: NOT FOUND — the \`parameter-tuning:\` edge could not be read, so the tunable set cannot be resolved from the registry`);
      assert.ok(tunable.includes(CAP_KEY), "the key stays in the declared tunable set — what 61 refuses is COMMITTING a step on it, never proposing one");

      const measured = resolvedAttemptBounds(units);
      assert.deepEqual(measured.problems, [], "control: every resolution site in the real tree binds a bound this census can name");
      assert.ok(measured.bounds.length > 1, `the key resolves to MORE THAN ONE bound: ${measured.bounds.map((entry) => entry.bound).join(" + ")}`);
      assert.equal(measured.bounds.length, 2, "two of them, at HEAD");
      assert.deepEqual(
        measured.bounds.map((entry) => entry.exhaustedBy).sort(),
        ["a phase being driven again", "a run being retried"],
        "and they are exhausted by different events",
      );
      const sites = [...new Set(measured.bounds.flatMap((entry) => entry.sites).map((site) => site.slice(0, site.lastIndexOf(":"))))].sort();
      assert.deepEqual(sites, [...EXPECTED_READERS].sort(), "the sites counted are exactly 53/FF-5310's recorded resolver set");

      // …THEREFORE the refusal — computed from that count and from nothing else.
      const bounds = measured.bounds.map((entry) => entry.bound);
      const refusal = loopBounds.compoundStepRefusal({ key: CAP_KEY, bounds });
      assert.equal(refusal?.code, loopBounds.STEP_WOULD_BE_COMPOUND);
      assert.equal(refusal.code, "step-would-be-compound", "reported by its own name");
      assert.deepEqual([...refusal.bounds].sort(), [...bounds].sort(), "and it names the bounds the one write would have moved");
      assert.notEqual(refusal.code, loopBounds.OUTSIDE_DECLARED_RANGE, "never reported as a value that fell outside a range");

      // NO FLOOR AND NO CEILING ARE DECLARED FOR IT ANYWHERE, and none is invented
      // so that it has one.
      assert.ok(!Object.keys(loopBounds.LOOP_BOUND_VALUE_RESOLVERS).includes(CAP_KEY), "no value-shaped resolver declares a range for it");
      assert.ok(!Object.keys(loopBounds.LOOP_BOUND_CONFIG_RESOLVERS).includes(CAP_KEY), "and no config-shaped one does either");
      assert.equal(loopBounds.rangeProbe(CAP_KEY, 4).code, loopBounds.NO_DECLARED_RANGE, "asked for a range, the machinery answers silence rather than admitting the value");
      assert.deepEqual(rangeTableProblems(units, tunable), [], "and no module in src/ declares a floor or a ceiling beside a tunable key");
    },
  },
  {
    name: "arch/61 FF-6111 (acd-loop-cap-single-home): CLAMP-MUT-01…04 — the bound census, the derived refusal and the second-range-home sweep are each driven by a plant through the instrument the real tree is measured by",
    run: async () => {
      const units = await sourceUnits();
      const record = await readFile(path.join(root, ARBITER), "utf8");
      const tunable = tunableKeysFrom(record);
      // THE CONTROL FIRST, so an instrument that always complains cannot be
      // mistaken for one that detects the plants.
      assert.deepEqual(resolvedAttemptBounds(units).problems, [], "control: the unmutated tree classifies cleanly");
      assert.deepEqual(rangeTableProblems(units, tunable), [], "control: the unmutated tree declares no second range home");

      // CLAMP-MUT-01 — THE DAY THE KEY STOPS MEANING TWO THINGS. The drive-cycle
      // site comes to resolve the attempt ceiling like its three siblings, the
      // count falls to one, and the refusal lifts on its own with nothing edited
      // anywhere and no fact about the key's name to remember to delete.
      const single = resolvedAttemptBounds(replacing(units, "packages/work-loop/src/commands/loop.mjs", "  const maxAttempts = maxAttemptsFromConfig(ctx.workspace.config) ?? 3;\n"));
      assert.deepEqual(single.problems, []);
      assert.equal(single.bounds.length, 1, `CLAMP-MUT-01: one bound remains — ${single.bounds.map((entry) => entry.bound).join(", ")}`);
      assert.equal(loopBounds.compoundStepRefusal({ key: CAP_KEY, bounds: single.bounds.map((entry) => entry.bound) }), null, "CLAMP-MUT-01: and the refusal stops applying, computed from the count rather than recorded against the name");

      // CLAMP-MUT-02 — a resolution site whose binder this census cannot classify
      // is reported, never silently counted as a third bound nor silently dropped.
      const unmapped = resolvedAttemptBounds([...units, { rel: "packages/core/src/commands/budgeted.mjs", code: "const attemptBudget = maxAttemptsFromConfig(config) ?? 3;\n" }]);
      assert.ok(unmapped.problems.some((problem) => problem.includes("attemptBudget") && problem.includes("packages/core/src/commands/budgeted.mjs")), `CLAMP-MUT-02: an unclassifiable binder is reported\n${unmapped.problems.join("\n")}`);

      // CLAMP-MUT-03 — a site bound to nothing at all fails as NOT FOUND, naming
      // the module and the line, rather than being classified by a guess.
      const uncuttable = resolvedAttemptBounds([...units, { rel: "packages/core/src/commands/bare.mjs", code: "maxAttemptsFromConfig(config) ?? 3;\n" }]);
      assert.ok(uncuttable.problems.some((problem) => problem.includes("NOT FOUND") && problem.includes("packages/core/src/commands/bare.mjs:1")), `CLAMP-MUT-03: an uncuttable binder fails loudly and names the module\n${uncuttable.problems.join("\n")}`);

      // CLAMP-MUT-04 — a second home for a range that already exists where the
      // knob is resolved. Two homes for one number become two different numbers.
      const secondHome = rangeTableProblems([...units, {
        rel: "packages/core/src/work-acceptor/ranges.mjs",
        code: 'export const RANGES = { "work.loop.reviewRounds": { floor: 1, ceiling: 5 } };\n',
      }], tunable);
      assert.ok(secondHome.some((problem) => problem.includes("packages/core/src/work-acceptor/ranges.mjs") && problem.includes("work.loop.reviewRounds")), `CLAMP-MUT-04: a declared range table is reported\n${secondHome.join("\n")}`);

      // …and the census's own cut, driven directly: the four shapes the tree
      // actually uses each resolve to the binder the language binds them to.
      const binderIn = (code) => binderOf(code, code.indexOf("maxAttemptsFromConfig("));
      assert.equal(binderIn("  const maxAttempts = input.maxAttempts ?? maxAttemptsFromConfig(ctx.workspace.config) ?? 3;\n"), "maxAttempts", "an assignment binds the read to its declared name");
      assert.equal(binderIn("function resolveAttemptCeiling(config) {\n  return maxAttemptsFromConfig(config) ?? 3;\n}\n"), "resolveAttemptCeiling", "a return binds it to the function it returns from");
      assert.equal(binderIn("const settings = {\n  level: DEFAULT_LEVEL,\n  cap: input?.cap ?? maxAttemptsFromConfig(ctx.workspace.config) ?? 3,\n};\n"), "cap", "a property binds it to the property name");
      assert.equal(binderIn("maxAttemptsFromConfig(config) ?? 3;\n"), null, "and a read bound to nothing is NOT FOUND, never guessed");
    },
  },
];

// ── FF-22202 (222/02, ADR-003) — the independent review's fix admission spends the SHARED bound ──
//
// The loop's code review decides through the engine's `decideReviewGate`, handed the configured cap
// (`bounds.reviewCap`) and the one hard cap (`MAX_REVIEW_ROUNDS`). A literal ceiling anywhere on the
// review path, or a decision that skips the gate, is a private second home for the cap.
const REVIEW_PATH = Object.freeze([
  { rel: "packages/work-loop/src/engine.mjs", headers: ["export function decideCodeReviewVerdict(", "export function decideCodeReviewOwed("] },
  { rel: "packages/work-loop/src/cycle.mjs", headers: ["async function settleCodeReview(", "async function driveCodeReview(", "async function actOnCodeReview("] },
]);
const PRIVATE_CAP = Object.freeze([
  { label: "a round or count compared with a literal", pattern: /\b(?:round|rounds|completedRounds|blockerCount|pass)\s*(?:[<>]=?|===?)\s*\d/u },
  { label: "a cap property given a literal", pattern: /\b(?:cap|hardCap|reviewCap|maxRounds)\s*:\s*\d/u },
  { label: "a private cap constant", pattern: /\bconst\s+\w*(?:CAP|ROUNDS|Cap|Rounds)\w*\s*=\s*\d/u },
]);
function reviewCapViolations(sources) {
  const found = [];
  for (const { rel, headers } of REVIEW_PATH) {
    const code = stripComments(sources[rel]);
    for (const header of headers) {
      const start = code.indexOf(header);
      const params = start < 0 ? null : matchedParenSpan(code, start);
      const body = params == null ? null : matchedBraceBody(code, params.close);
      if (body == null) { found.push(`${rel}: ${header} is missing`); continue; }
      for (const { label, pattern } of PRIVATE_CAP) if (pattern.test(body)) found.push(`${rel}: ${header} holds ${label}`);
    }
  }
  const engine = stripComments(sources["packages/work-loop/src/engine.mjs"]);
  const verdict = matchedBraceBody(engine, matchedParenSpan(engine, engine.indexOf("export function decideCodeReviewVerdict(")).close);
  if (!/\bdecideReviewGate\(/u.test(verdict)) found.push("packages/work-loop/src/engine.mjs: decideCodeReviewVerdict does not decide through decideReviewGate");
  const cycle = stripComments(sources["packages/work-loop/src/cycle.mjs"]);
  const at = cycle.indexOf("const codeReviewDecision = ");
  const decisionCall = at < 0 ? -1 : cycle.indexOf("decideCodeReviewVerdict(", at);
  const decision = decisionCall < 0 ? null : matchedBraceBody(cycle, decisionCall);
  if (decision == null) { found.push("packages/work-loop/src/cycle.mjs: the review decision (codeReviewDecision → decideCodeReviewVerdict({…})) is NOT FOUND"); return found; }
  if (!/\bcap:\s*bounds\.reviewCap\b/u.test(decision)) found.push("packages/work-loop/src/cycle.mjs: the review decision is not handed the configured cap (bounds.reviewCap)");
  if (!/\bhardCap:\s*MAX_REVIEW_ROUNDS\b/u.test(decision)) found.push("packages/work-loop/src/cycle.mjs: the review decision is not handed the shared hard cap (MAX_REVIEW_ROUNDS)");
  return found;
}
// Read LF-normalised: the plants anchor across a line break, and a Windows checkout
// (core.autocrlf) holds these files with CRLF.
async function reviewPathSources() {
  return Object.fromEntries(await Promise.all(REVIEW_PATH.map(async ({ rel }) => [rel, (await readFile(path.join(root, rel), "utf8")).replace(/\r\n/gu, "\n")])));
}

archTests.push(
  {
    name: "arch/222 FF-22202 (acd-loop-cap-single-home): the independent review's fix admission uses the shared review bound and holds no private cap",
    run: async () => {
      assert.deepEqual(reviewCapViolations(await reviewPathSources()), []);
    },
  },
  {
    name: "arch/222 FF-22202 (acd-loop-cap-single-home): each planted private hard cap on the review path is detected by the detector the real tree is measured by",
    run: async () => {
      const sources = await reviewPathSources();
      const ENGINE = "packages/work-loop/src/engine.mjs";
      const CYCLE = "packages/work-loop/src/cycle.mjs";
      const plants = [
        [ENGINE, "export function decideCodeReviewVerdict(input = {}) {", "export function decideCodeReviewVerdict(input = {}) {\n  if (input.completedRounds >= 3) return { act: \"halt\" };", /compared with a literal/u],
        [ENGINE, "export function decideCodeReviewVerdict(input = {}) {", "export function decideCodeReviewVerdict(input = {}) {\n  const REVIEW_HARD_CAP = 3;", /private cap constant/u],
        [CYCLE, "cap: bounds.reviewCap,\n    hardCap: MAX_REVIEW_ROUNDS,", "cap: bounds.reviewCap,\n    hardCap: 3,", /shared hard cap/u],
        [CYCLE, "cap: bounds.reviewCap,", "cap: 2,", /configured cap/u],
        [ENGINE, "const gate = decideReviewGate(", "const gate = ({ act: \"fix\" }) || (", /does not decide through decideReviewGate/u],
      ];
      for (const [rel, from, to, expected] of plants) {
        assert.ok(sources[rel].includes(from), `the plant's anchor is present in ${rel}: ${from.split("\n")[0]}`);
        const planted = reviewCapViolations({ ...sources, [rel]: sources[rel].replace(from, to) });
        assert.ok(planted.some((line) => expected.test(line)), `the planted ${expected} is caught: ${JSON.stringify(planted)}`);
      }
    },
  },
);
