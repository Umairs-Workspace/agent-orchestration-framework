import path from "node:path";
import { readdir, readFile, stat } from "node:fs/promises";
import { isBuiltin } from "node:module";
import { DEFAULT_SUITE_SUFFIXES, isSuiteFile } from "./suites.mjs";

// 210/ADR-003: fresh text reads, never evaluation or a graph. The caller supplies the
// census's workspaceExportMap; config compilation and command policy stay outside this leaf.
const MODULE = /\.[cm]?[jt]sx?$/u;
const EXTENSIONS = ["", ".mjs", ".js", ".cjs", ".ts", ".tsx", ".jsx", ".json", "/index.mjs", "/index.js", "/index.ts", "/index.tsx"];
const slash = file => file.replaceAll("\\", "/");
const relative = file => path.posix.normalize(slash(file)).replace(/^\.\//u, "");
const inside = file => file !== ".." && !file.startsWith("../") && !path.posix.isAbsolute(file) && !path.win32.isAbsolute(file);
const escape = text => text.replace(/[.*+?^${}()|[\]\\]/gu, "\\$&");

// Skip comments and standalone strings before looking for import declarations. This
// deliberately remains a regex scan: computed specifiers and generated paths are not inferred.
const TOKENS = /\/\/[^\n]*|\/\*[\s\S]*?\*\/|\b(?:import\s*(?:[\w$*{}\s,]+?\s*from\s*)?|export\s*[\w$*{}\s,]*?\s*from\s*|import\s*\(\s*|require\s*\(\s*)(["'])([^"'\n]+)\1|"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|`(?:\\.|[^`\\])*`/gu;

// tsconfig is JSON with comments and trailing commas. Strings are kept whole, so a path alias such
// as "@/*" is never read as the start of a comment.
const JSONC = /"(?:\\.|[^"\\])*"|\/\/[^\n]*|\/\*[\s\S]*?\*\/|,(?=\s*[}\]])/gu;
const parseJsonc = text => JSON.parse(text.replace(JSONC, token => token.startsWith("\"") ? token : ""));

// A TypeScript path alias (`"@/*": ["./src/*"]` under compilerOptions.paths) is read from the
// nearest tsconfig.json at or above the importing file's folder, following a relative `extends` as
// tsc does: targets resolve from `baseUrl`, or else from the folder of the config declaring `paths`.
async function readAliases(projectRoot, config, depth = 0) {
  const text = await readFile(path.resolve(projectRoot, config), "utf8").catch(error => { if (error.code === "ENOENT") return null; throw error; });
  if (text == null || depth > 8) return null;
  let json;
  try { json = parseJsonc(text); } catch { return null; }
  const dir = path.posix.dirname(config);
  const extended = typeof json.extends === "string" && json.extends.startsWith(".")
    ? await readAliases(projectRoot, relative(path.posix.join(dir, json.extends.endsWith(".json") ? json.extends : `${json.extends}.json`)), depth + 1)
    : null;
  const options = json.compilerOptions ?? {};
  const baseUrl = typeof options.baseUrl === "string" ? relative(path.posix.join(dir, options.baseUrl)) : extended?.baseUrl ?? null;
  const paths = options.paths && typeof options.paths === "object" ? { entries: options.paths, from: dir } : extended?.paths ?? null;
  return { baseUrl, paths };
}

function aliasCandidates(aliases, specifier) {
  if (aliases?.paths == null) return [];
  let best = null;
  for (const [pattern, targets] of Object.entries(aliases.paths.entries)) {
    const star = pattern.indexOf("*");
    const prefix = star < 0 ? pattern : pattern.slice(0, star);
    const suffix = star < 0 ? "" : pattern.slice(star + 1);
    const matches = star < 0 ? specifier === pattern : specifier.startsWith(prefix) && specifier.endsWith(suffix) && specifier.length >= prefix.length + suffix.length;
    if (matches && Array.isArray(targets) && (best == null || prefix.length > best.prefix.length)) best = { prefix, suffix, star, targets };
  }
  if (best == null) return [];
  const match = best.star < 0 ? "" : specifier.slice(best.prefix.length, specifier.length - best.suffix.length);
  const from = aliases.baseUrl ?? aliases.paths.from;
  const candidates = [];
  for (const target of best.targets) {
    if (typeof target !== "string") continue;
    const [prefix, suffix, extra] = target.split("*");
    if (extra !== undefined) continue; // TypeScript permits at most one wildcard per substitution.
    const resolved = suffix === undefined ? target : prefix + match + suffix;
    const base = relative(path.posix.join(from, resolved));
    candidates.push(...EXTENSIONS.map(ext => base + ext));
  }
  return candidates;
}

async function modulesUnder(projectRoot, roots, suffixes, exclude) {
  const files = new Set();
  const visited = new Set();
  async function walk(dir) {
    if (visited.has(dir) || !inside(dir) || dir.split("/").some(part => ["node_modules", ".git", "graphify-out"].includes(part))) return;
    visited.add(dir);
    let entries;
    try { entries = await readdir(path.resolve(projectRoot, dir), { withFileTypes: true }); }
    catch (error) { if (error.code === "ENOENT") return; throw error; }
    for (const entry of entries) {
      const file = relative(path.posix.join(dir, entry.name));
      if (entry.isDirectory()) await walk(file);
      else if (entry.isFile() && (MODULE.test(file) || isSuiteFile(file, roots, suffixes, exclude))) files.add(file);
    }
  }
  for (const root of roots) await walk(root);
  return [...files].sort();
}

export async function scanImporters({ projectRoot, changed = [], roots = [], suffixes = DEFAULT_SUITE_SUFFIXES, exclude = [], exportMap = new Map() } = {}) {
  const testRoots = [...new Set(roots.map(relative))];
  const changes = [...new Set(changed.map(relative))].sort();
  const files = await modulesUnder(projectRoot, testRoots, suffixes, exclude);
  const suites = new Set(files.filter(file => isSuiteFile(file, testRoots, suffixes, exclude)));
  const helpers = new Set(files.filter(file => !suites.has(file) && MODULE.test(file)));
  const texts = new Map();
  const importedBy = new Map();
  const unresolved = [];
  // All memoization is local to this call. Added/edited/deleted files are seen next time.
  const present = new Map();
  async function exists(file) {
    if (!inside(file)) return false;
    if (!present.has(file)) present.set(file, stat(path.resolve(projectRoot, file)).then(info => info.isFile(), error => {
      if (error.code === "ENOENT" || error.code === "ENOTDIR") return false;
      throw error;
    }));
    return present.get(file);
  }
  const aliasesAt = new Map();
  function aliasesFor(dir) {
    if (!aliasesAt.has(dir)) aliasesAt.set(dir, readAliases(projectRoot, relative(path.posix.join(dir, "tsconfig.json"))).then(found =>
      found ?? (dir === "." || dir === "" ? null : aliasesFor(path.posix.dirname(dir)))));
    return aliasesAt.get(dir);
  }
  for (const file of files) {
    const text = await readFile(path.resolve(projectRoot, file), "utf8");
    texts.set(file, text);
    const specifiers = new Set([...text.matchAll(TOKENS)].map(match => match[2]).filter(Boolean));
    for (const specifier of specifiers) {
      if (isBuiltin(specifier)) continue;
      const mapped = exportMap.get(specifier);
      const base = specifier.startsWith(".") ? relative(path.posix.join(path.posix.dirname(file), specifier)) : null;
      const candidates = base != null ? EXTENSIONS.map(ext => base + ext)
        : mapped != null ? [relative(mapped)]
        : aliasCandidates(await aliasesFor(path.posix.dirname(file)), specifier);
      let target = null;
      for (const candidate of candidates) {
        if (inside(candidate) && (changes.includes(candidate) || await exists(candidate))) { target = candidate; break; }
      }
      if (target == null) { unresolved.push(Object.freeze({ file, specifier })); continue; }
      if (!importedBy.has(target)) importedBy.set(target, new Set());
      importedBy.get(target).add(file);
    }
  }

  const reached = new Map();
  const unreached = [];
  for (const changedFile of changes) {
    const reasons = new Map();
    const queue = [];
    const visited = new Set();
    for (const importer of importedBy.get(changedFile) ?? []) {
      if (suites.has(importer)) reasons.set(importer, "imports");
      else if (helpers.has(importer)) queue.push(importer);
    }
    for (let at = 0; at < queue.length; at += 1) {
      const helper = queue[at];
      if (visited.has(helper)) continue;
      visited.add(helper);
      for (const importer of importedBy.get(helper) ?? []) {
        if (suites.has(importer) && !reasons.has(importer)) reasons.set(importer, `via ${helper}`);
        else if (helpers.has(importer) && !visited.has(importer)) queue.push(importer);
      }
    }
    const names = new RegExp(`(?<![\\p{L}\\p{N}_$./\\\\-])${escape(changedFile)}(?![\\p{L}\\p{N}_$./\\\\-])`, "u");
    for (const suite of suites) if (!reasons.has(suite) && names.test(texts.get(suite))) reasons.set(suite, "names");
    if (reasons.size === 0) unreached.push(changedFile);
    for (const [suite, how] of reasons) {
      if (!reached.has(suite)) reached.set(suite, []);
      reached.get(suite).push(Object.freeze({ file: changedFile, how }));
    }
  }
  const selected = [...reached.keys()].sort();
  return Object.freeze({
    selected: Object.freeze(selected),
    suites: Object.freeze(selected.map(file => Object.freeze({ file, reachedBy: Object.freeze(reached.get(file)) }))),
    unreached: Object.freeze(unreached),
    unresolved: Object.freeze(unresolved),
    unresolvedCount: unresolved.length,
  });
}
