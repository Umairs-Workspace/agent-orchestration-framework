import path from 'node:path';
import { pathToFileURL, fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import os from 'node:os';
import { workspaceTestInventory } from './workspace-tests.mjs';
import { nativeArgs, nativeResult, runCases } from './test-harness.mjs';

const repository = fileURLToPath(new URL('../', import.meta.url));

export function nativeInventory(root = repository, name = null) {
  const owners = workspaceTestInventory(root).filter(owner => name == null || owner.name === name);
  if (name != null && owners.length !== 1) throw Error("Unknown workspace: " + name);
  return owners.flatMap(owner => owner.native.map(file => ({
    owner: owner.name, file, minimum: owner.minimumCases.get(file),
    key: path.relative(root, file).split(path.sep).join('/'),
  })));
}

// Compare against the independently discovered workspace files before any selection,
// packing, sharding or checkpoint reuse. A duplicate cannot make up for an omission.
export function assertNativeUnits(tests, expected = nativeInventory()) {
  const remaining = new Map(expected.map(unit => [unit.file, unit]));
  if (!expected.length || remaining.size !== expected.length) throw Error("Empty or duplicate native inventory");
  for (const { native } of tests) {
    if (!native) continue;
    const unit = remaining.get(native.file);
    if (!unit || unit.minimum !== native.minimum || unit.key !== native.key) {
      throw Error("Unexpected or duplicate native unit: " + native.file);
    }
    remaining.delete(native.file);
  }
  if (remaining.size) throw Error("Missing native unit: " + [...remaining.keys()].join(", "));
}

function runNative(args, key, minimum, root) {
  const home = mkdtempSync(path.join(os.tmpdir(), 'aof-native-test-home-'));
  try {
    const result = spawnSync(process.execPath, args, { cwd: root, encoding: 'utf8', timeout: 90_000,
      windowsHide: true, env: { ...process.env, AOF_GLOBAL_HOME: home, AOF_TEST_CLAUDE_HOME: home } });
    if (result.error) throw result.error;
    const report = nativeResult(key, minimum, result.status, result.stdout);
    if (!report.ok) throw Error(report.failed.join("\n") + "\n" + result.stdout + result.stderr);
    return report.cases;
  } finally { rmSync(home, { recursive: true, force: true }); }
}

export function runNativeFile({ file, key, minimum }, root = repository) {
  return runNative(nativeArgs(file), key, minimum, root);
}

// Preserve the standalone workspace aggregate for comparison. Never call it from
// a sharded worker. A named workspace still runs its registered suites first.
export function runNativeWorkspaceTests(root = repository, name = null) {
  const files = nativeInventory(root, name);
  const args = ['--test', '--test-concurrency=1', '--test-reporter=tap', ...files.map(unit => unit.file)];
  const minimum = files.reduce((n, unit) => n + unit.minimum, 0);
  const cases = files.length ? runNative(args, name ?? "workspace", minimum, root) : 0;
  return { cases, files: files.length, owners: [...new Set(files.map(unit => unit.owner))] };
}

export async function runWorkspaceTests(name, root = repository) {
  const owner = workspaceTestInventory(root).find(entry => entry.name === name);
  if (!owner) throw Error(`Unknown workspace: ${name}`);
  const cases = [];
  const names = new Set();
  for (const file of owner.suites) {
    const module = await import(pathToFileURL(file).href);
    const arrays = [...new Set(Object.values(module).filter(value => Array.isArray(value) && value.length
      && value.every(entry => typeof entry?.name === 'string' && typeof entry.run === 'function')))];
    if (!arrays.length) throw Error(`${file} exports no executable {name, run} suite`);
    for (const entry of arrays.flat()) {
      if (names.has(entry.name)) throw Error(`${name}: duplicate case ${entry.name}`);
      names.add(entry.name); cases.push(entry);
    }
  }
  const failures = await runCases(cases);
  const native = runNativeWorkspaceTests(root, name);
  if (!cases.length && !native.cases) throw Error(`${name}: test script executed nothing`);
  console.log(`# ${name}: ${cases.length} registered cases + ${native.cases} native cases (${native.files} files)`);
  return failures;
}

if (process.argv[1] && pathToFileURL(path.resolve(process.argv[1])).href === import.meta.url) {
  const names = process.argv[2] === '--all' ? workspaceTestInventory(repository)
    .filter(owner => owner.native.length || owner.suites.length).map(owner => owner.name) : [process.argv[2]];
  let failures = 0;
  for (const name of names) failures += await runWorkspaceTests(name);
  if (failures) process.exitCode = 1;
}
