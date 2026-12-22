import { createHash } from "node:crypto";
import { trustedCI } from "./trusted-ci.mjs";

// Hash relevant values together. Receipts carry no raw environment or runner arguments.
export function evidenceBinding(config, env = process.env) {
  const test = config?.work?.test ?? {};
  const extra = test.evidence?.environment ?? [];
  const names = ["LANG", "TZ", "NODE_OPTIONS", "NODE_ENV", "CI", ...(Array.isArray(extra) ? extra : [])];
  return createHash("sha256").update(JSON.stringify([process.version, test,
    names.map(name => [name, env[name] ?? null])])).digest("hex");
}

// Each entry is an explicit declaration of the complete set of private source
// inputs for one suite. Everything outside these lists stays shared, including
// the actual suites. Overlap, globs and incomplete declarations cannot narrow.
function ownership(config, suites) {
  const policy = config?.work?.test?.evidence;
  const inputs = policy?.inputs;
  if (!inputs || typeof inputs !== "object" || Array.isArray(inputs) ||
      !Array.isArray(policy.environment) || policy.environment.some(name => !/^[A-Za-z_][A-Za-z0-9_]*$/u.test(name))) return null;
  const owners = new Map();
  for (const suite of suites) {
    const files = inputs[suite];
    if (!Array.isArray(files) || !files.length) return null;
    for (const file of files) {
      if (typeof file !== "string" || !/^(?:[\w-]+\/)*src\/(?:[\w-]+\/)*[\w-]+\.\w+$/u.test(file) ||
          /(?:^|\/)(?:shared|fixtures?|test|scripts|runner|index|config|toolchain)(?:[./]|$)/iu.test(file) ||
          suites.includes(file) || owners.has(file)) return null;
      owners.set(file, suite);
    }
  }
  return owners;
}

function clean(row) {
  return row.result === "green" && row.exit === 0 && row.runner?.outcome === "exited" &&
    row.runner.exitCode === 0 && row.report?.ok === true && !row.report.contradiction &&
    row.failures?.length === 0 && Number.isSafeInteger(row.verifiedCount) && row.verifiedCount > 0;
}

export async function reconcile({ item, projectRoot, plan, record, config, ledger }) {
  const { content, environment } = ledger;
  const binding = evidenceBinding(config);
  const suites = plan.suites;
  const owners = ownership(config, suites);
  const changes = new Map();
  const history = record.itemHistory
    ? await record.itemHistory(ledger, item.ref)
    : await record.itemTests(ledger, item.ref);
  const ci = await trustedCI({ ledger, ref: item.ref, suites, binding });
  const retained = [], invalid = [];
  for (const suite of suites) {
    // Never search past the most recent observation for a more convenient pass. A gate record that
    // names no failing case (a run that stopped or answered nothing) observed no suite, so it never
    // supersedes a named run; the content and environment checks below still judge that run.
    const row = history.find(r => r.source === "gate" ? r.result !== "green" && r.failures?.length > 0 :
      r.selected === "all" || (Array.isArray(r.selected) && r.selected.includes(suite)));
    const imported = ci.find(r => r.selected.includes(suite));
    if (imported && (!row || imported.instant > row.instant)) {
      retained.push({ suite, source: "ci", id: imported.id, base: content, count: imported.verifiedCount,
        skipped: imported.skippedCount });
      continue;
    }
    let reason;
    if (!row) reason = "no result";
    else if (!clean(row) || row.source === "gate") reason = "latest run failed or incomplete";
    // An exact-only adapter has already checked the content and environment.
    else if (record.itemHistory) {
      if (row.binding !== binding || row.environment?.platform !== environment.platform ||
          row.environment?.arch !== environment.arch || row.environment?.node !== environment.node) {
        reason = "runner, policy or environment changed";
      } else if (row.testedContent !== content) {
        const base = row.testedContent;
        if (!owners || !record.changedInputs) reason = "content changed without complete input declarations";
        else {
          if (!changes.has(base)) changes.set(base, await record.changedInputs(projectRoot, base, content));
          const files = changes.get(base);
          if (!files?.length) reason = "cannot compare snapshots";
          else if (files.some(file => !owners.has(file))) reason = "shared or unknown input changed";
          else if (files.some(file => owners.get(file) === suite)) reason = "suite input changed";
        }
      }
    }
    if (reason) invalid.push({ suite, reason });
    // A record written before skips were counted carries none.
    else retained.push({ suite, source: "local", id: row.id, base: row.testedContent ?? content, count: row.verifiedCount,
      skipped: row.skippedCount ?? 0 });
  }
  return { content, binding, retained, invalid, due: invalid.map(row => row.suite) };
}
