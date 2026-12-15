// FF-12702 — milestone 127 / ADR-002 §2, §4: EVERY `.number` CONSUMER IS NULL-SAFE.
//
// With three roots a row's `number` may be `null` (a backlog row), and `Number.parseInt(null, 10)`
// is `NaN` — which compares false to everything, sorts nowhere and keys a Map at a slot nothing
// reads. An unguarded site over a backlog row is therefore a SILENT mis-answer, never a crash,
// which is exactly why a textual control holds it rather than a behavioural one.
//
// THE RULE, per site. For every `.number` parse in the tracked files, the text of its
// enclosing TOP-LEVEL function — the outermost declaration, so a comparator or an arrow inside
// it is judged by the function that owns it — from that declaration's opening line to the site
// contains one of:
//   · a call to `isLiveStreamRow` (or `.filter(isLiveStreamRow)`) — the scheduling question;
//   · a `.number != null` / `!== null` / `== null` / `=== null` guard — the numbering question;
//   · a narrowing on `type === "story"` / `type !== "story"` — a story row always carries a number.
// A site the rule cannot classify is admitted ONLY by the explicit allow-list below, keyed by
// file + enclosing function + reason (never by line, which moves), so a new one cannot arrive
// silently. An unguarded, un-allow-listed site fails the control with one finding naming
// `file:line`.
//
// A comment-stripped sweep of runtime source checks the exact set. Record any file that adds a
// `.number` parse here and remove any file that loses its last parse.
//
// Non-vacuous: at least ten sites must be CLASSIFIED by the rule (allow-listed sites do not
// count), so the control cannot pass over an empty or fully allow-listed sweep.
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { readRuntimeFiles } from "../../support/read-src-files.mjs";
import { stripComments, classifySites } from "../../support/source-slice.mjs";

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..", "..");

export const NUMBER_CONSUMER_FILES = Object.freeze([
  "packages/work/src/validation.mjs",
  "packages/work/src/discovery.mjs",
  "packages/work/src/dependencies.mjs",
  "packages/work/src/readiness.mjs",
  "packages/work/src/reindex.mjs",
  "packages/work/src/commands/migrate-folder.mjs",
  "packages/work/src/insertion/scaffold.mjs",
  "packages/work/src/doctor/depends.mjs",
  "packages/work/src/doctor/freshness.mjs",
  "packages/work/src/doctor/index.mjs",
  "packages/work/src/doctor/coherence.mjs",
  "packages/knowledge/src/memory/local-indexing.mjs",
  // Decision review compares earlier numbered owners only after checking the row.
  "packages/work-loop/src/decision-review/driver.mjs",
  "packages/work/src/promote/promotion.mjs",
  // 127/02 — the eleventh: the one mint (127/ADR-003) reads the stream's width (`streamWidth`)
  // and the archived-collision set (`archivedCollisions`) over rows, and `numbersWritten`
  // filters through `isLiveStreamRow`. All four sites are guarded; none is allow-listed.
  "packages/work/src/commands/promote.mjs",
  // 127/03 — the twelfth and thirteenth: the archive face (`selectDoneDrivers`) and the archive
  // engine (`liveDrivers`) each order the root's drivers by number for `--done`, and each site sits
  // behind `.filter(isLiveStreamRow)` over the same rows. Guarded; none is allow-listed.
  "packages/work/src/commands/archive.mjs",
  "packages/work/src/archive.mjs",
  // 145 — the loop plan (`planLoopWaves`) finds its driver and orders the driver's stories by
  // number; the driver is found behind `item.number != null` and every story behind the same guard
  // in `isMember`. Guarded; none is allow-listed.
  "packages/work/src/ready-wave.mjs",
  // 182 — `aof work renumber` finds its one item behind `row.number != null`, refuses an occupied
  // target over the same guard, and checks the identity record's own `number` before it moves
  // anything. Guarded; none is allow-listed.
  "packages/work/src/renumber.mjs",
  // 209/02 maps the local number to board rank with an explicit null guard for backlog rows.
  "packages/work/src/store/board-publication.mjs",
  // 219/02 orders the backlog last and maps rank and membership for the whole stream, each behind
  // the same explicit null guard. Guarded; none is allow-listed.
  "packages/work/src/store/board-migration.mjs",
  // 229/00 and 229/04 — the assessment reads a milestone's stories by its number and a range's members by theirs,
  // each over the live stream or a resolved item (229 verify).
  "packages/work/src/commands/assess.mjs",
]);

// The sites the rule cannot classify, each with the reason it is admitted. Keyed by file +
// enclosing top-level function — never by line.
export const ALLOWED_UNCLASSIFIED = Object.freeze([
  { file: "packages/work/src/commands/migrate-folder.mjs", fn: "recoverSourceStories", reason: "source-scan units (a foreign tree's story folders), not enumerator rows" },
  { file: "packages/work/src/commands/migrate-folder.mjs", fn: "recoverSourceTasks", reason: "source-scan units (a foreign tree's task features), not enumerator rows" },
  { file: "packages/work/src/doctor/freshness.mjs", fn: "roadmapFolderMismatch", reason: "a ROADMAP index entry (`entry?.number`, config data), not a row" },
  { file: "packages/work/src/reindex.mjs", fn: "reindexForInsert", reason: "its rows are `selectAffected`'s output, filtered through isLiveStreamRow there" },
]);

// The site shape — the contract's own grep, `parseInt\([^()]*\.number[^()]*\)`, widened at the
// round-one review close (2026-09-11) to the `Number(<x>.number)` coercion: a spelling the
// contract's grep could not see, and one the build had reached for precisely because it could
// not. `Number.parseInt(…)` matches on its `parseInt(`; the lookbehind keeps `sameNumber(…)` and
// every other `…Number(` identifier out. Unary `+x.number` is not admitted here — no src site
// spells it, and a grammar that guessed at operators would name division expressions.
const SITE_RE = /(?:parseInt|(?<![\w$.])Number)\([^()]*\.number[^()]*\)/g;
// The guard forms a parse site may sit behind (a live-row filter, a `.number` null check, a story type check).
const GUARD_RE = /\bisLiveStreamRow\s*\(|\.filter\(isLiveStreamRow\)|\.number\s*(?:!==?|===?)\s*null|\btype\s*(?:===|!==)\s*"story"/;

// Every `.number` parse site in one file, classified — the enclosing-function rule is
// `classifySites` (test/support/source-slice.mjs), the generic 129/05 lifted from this file's
// own copy; the top-level declaration pattern is its default.
export function classifyNumberSites(source) {
  return classifySites(source, { siteRe: SITE_RE, guardRe: GUARD_RE });
}

export async function sweepNumberSites() {
  const perFile = new Map();
  for (const file of await readRuntimeFiles(repoRoot)) {
    const rel = file.rel;
    const source = await readFile(file.path, "utf8");
    // A fresh, non-global test: the sweep regex is `g` for matchAll, and `.test` on a `g` regex
    // carries `lastIndex` across calls, which is how a second sweep would silently see nothing.
    if (!new RegExp(SITE_RE.source).test(stripComments(source))) continue;
    perFile.set(rel, classifyNumberSites(source));
  }
  return perFile;
}

export const archTests = [
  {
    name: "arch/FF-12702 (acd-number-null-safe): the inventory matches the source files that parse `.number`",
    run: async () => {
      const found = [...(await sweepNumberSites()).keys()].sort();
      assert.deepEqual(found, [...NUMBER_CONSUMER_FILES].sort(), "record every file that adds or loses its last `.number` parse");
    },
  },
  {
    name: "arch/FF-12702 (acd-number-null-safe): every site is guarded within its enclosing top-level function, or allow-listed by file + function + reason — one finding per unguarded site, as file:line",
    run: async () => {
      const findings = [];
      let classified = 0;
      let allowListed = 0;
      const usedAllowances = new Set();
      for (const [file, sites] of await sweepNumberSites()) {
        for (const site of sites) {
          if (site.guarded) {
            classified += 1;
            continue;
          }
          const allowance = ALLOWED_UNCLASSIFIED.find((entry) => entry.file === file && entry.fn === site.fn);
          if (allowance) {
            allowListed += 1;
            usedAllowances.add(`${allowance.file}#${allowance.fn}`);
            continue;
          }
          findings.push(`${file}:${site.line} — \`${site.text}\` in ${site.fn} is preceded by no isLiveStreamRow call, no \`.number != null\` guard and no story narrowing`);
        }
      }
      assert.deepEqual(findings, [], `unguarded .number sites:\n${findings.join("\n")}`);
      assert.ok(classified >= 10, `non-vacuous: at least ten sites classified by the rule (got ${classified}, plus ${allowListed} allow-listed)`);
      // A stale allowance — one whose function no longer holds an unclassified site — is itself
      // a failure, so the allow-list cannot outlive the reasons on it.
      for (const entry of ALLOWED_UNCLASSIFIED) {
        assert.ok(usedAllowances.has(`${entry.file}#${entry.fn}`), `allowance for ${entry.file} ${entry.fn} (${entry.reason}) is stale — no unclassified site remains there`);
      }
    },
  },
  {
    name: "arch/FF-12702 (acd-number-null-safe): self-check — the classifier judges a site by its enclosing top-level function and names an unguarded one",
    run: () => {
      const guardedByPredicate = "export async function walk(items) {\n  const drivers = items.filter(isLiveStreamRow);\n  return drivers.sort((a, b) => Number.parseInt(a.number, 10) - Number.parseInt(b.number, 10));\n}\n";
      assert.deepEqual(classifyNumberSites(guardedByPredicate).map((site) => [site.fn, site.guarded]), [["walk", true], ["walk", true]]);
      const guardedByNull = "function index(rows) {\n  for (const row of rows) {\n    if (row.number == null) continue;\n    map.set(Number.parseInt(row.number, 10), row);\n  }\n}\n";
      assert.deepEqual(classifyNumberSites(guardedByNull).map((site) => site.guarded), [true]);
      const narrowedOnStory = "const pick = (items) => items.filter((item) => item.type === \"story\" && Number.parseInt(item.number, 10) >= 1);\n";
      assert.deepEqual(classifyNumberSites(narrowedOnStory).map((site) => [site.fn, site.guarded]), [["pick", true]]);
      const unguarded = "// a comment mentioning Number.parseInt(x.number, 10) does not count\nexport function reduce(rows) {\n  return rows.reduce((max, row) => Math.max(max, Number.parseInt(row.number, 10)), -1);\n}\n";
      const sites = classifyNumberSites(unguarded);
      assert.deepEqual(sites.map((site) => [site.fn, site.guarded, site.line]), [["reduce", false, 3]], "the comment is stripped; the site is named by its original line");
      // The `Number(<x>.number)` coercion is a site too; a `…Number(` identifier is not.
      const coerced = "function id(row) {\n  return String(Number(row.number));\n}\n";
      assert.deepEqual(classifyNumberSites(coerced).map((site) => [site.fn, site.guarded, site.line]), [["id", false, 2]], "Number(row.number) is a coercion the control sees");
      assert.deepEqual(classifyNumberSites("const eq = (item) => sameNumber(item.number, 5);\n"), [], "sameNumber(…) is not a coercion");
      // A guard AFTER the site does not count — the window ends at the site.
      const guardAfter = "function late(rows) {\n  const n = Number.parseInt(rows[0].number, 10);\n  return rows.filter((row) => row.number != null && n);\n}\n";
      assert.deepEqual(classifyNumberSites(guardAfter).map((site) => site.guarded), [false]);
    },
  },
];
