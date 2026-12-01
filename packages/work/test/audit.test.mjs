import assert from 'node:assert/strict';
import test from 'node:test';
import { mkdir, mkdtemp, readFile, realpath, rm, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { createAuditCensus } from '../src/audit/census.mjs';
import { createAuditEvidence } from '../src/audit/evidence.mjs';
import { createAuditPromptLayer } from '../src/audit/prompt-layer.mjs';
import { createAuditDeclaredBounds } from '../src/audit/declared-bounds.mjs';
import { createAuditSeamLiveness } from '../src/audit/seam-liveness.mjs';

async function scratch(run) {
  const parent = await realpath(os.tmpdir());
  const root = await mkdtemp(path.join(parent, 'aof-audit-package-'));
  try { await run(root); }
  finally { assert.equal(path.dirname(await realpath(root)), parent); await rm(root, { recursive: true, force: true }); }
}

test('census and evidence use the supplied installed program locator, execution and bounds', async () => {
  const calls = [];
  const programs = { toolkitProgram: rel => { calls.push(['program', rel]); return path.join('installed toolkit', rel); }, isToolkitRoot: () => false };
  const execution = { DEFAULT_DEADLINE_MS: 321, runBounded: async request => {
    calls.push(['spawn', request]);
    return { outcome: 'exited', exitCode: 0, stdout: JSON.stringify({ ok: true, names: ['external suite'] }), stderr: '' };
  }, attemptedCommand: () => 'supplied invocation' };
  const census = createAuditCensus({ ...programs, ...execution });
  const evidence = createAuditEvidence({ ...programs, ...execution });
  assert.deepEqual(calls, [], 'composition does not locate programs or execute children');
  const subject = path.resolve('subject');
  assert.equal((await census.assembledSuite({ repoRoot: subject, execPath: 'test-node' })).ok, true);
  assert.deepEqual(calls[1][1], { command: 'test-node', args: [path.join('installed toolkit', census.PROBE_PROGRAM), path.join(subject, 'scripts', 'test.mjs')], cwd: subject, deadlineMs: 321 });
  const result = await evidence.driveControl({ repoRoot: subject, control: 'test/control.mjs', spawn: async request => {
    assert.equal(request.args[0], path.join('installed toolkit', evidence.DRIVE_PROGRAM));
    assert.equal(request.args[1], path.join(subject, 'test', 'control.mjs'));
    return { outcome: 'not-started', error: 'injected refusal' };
  } });
  assert.equal(result.attempted, 'supplied invocation');
  assert.equal(result.detail, 'injected refusal');
});

test('prompt audit discovers supplied runtime vocabulary and leaves prompt bytes unchanged', () => scratch(async root => {
  const api = createAuditPromptLayer({ RUNTIMES: { custom: { id: 'custom', localRoot: '.custom-runtime' } }, RESOURCE_KINDS: { agent: { id: 'agent', plural: 'personas' } } });
  const directory = path.join(root, '.custom-runtime', 'personas');
  await mkdir(directory, { recursive: true });
  const content = 'A shared instruction describes the expected project behavior in enough detail to exceed the declared sentence floor, and its exact wording is intentionally repeated across both documents.\n';
  for (const file of ['one.md', 'two.md']) await writeFile(path.join(directory, file), content);
  const report = await api.runPromptLayer({ root });
  assert.ok(report.findings.some(finding => finding.code === 'audit-instruction-duplicated'));
  assert.ok(report.reads.every(read => read.count === 2));
  for (const file of ['one.md', 'two.md']) assert.equal(await readFile(path.join(directory, file), 'utf8'), content);
}));

test('declared bounds use the supplied configuration resolver', () => {
  const seen = [];
  const key = 'work.loop.progressMaxResets';
  const api = createAuditDeclaredBounds({ HARNESS_REFERENCE_ROWS: [], parseCheckedDate: () => null, LOOP_BOUND_CONFIG_KEYS: [key], resolvesLoopBoundConfigKey: value => value === key, LOOP_BOUND_CONFIG_RESOLVERS: { [key]: workspace => { seen.push(workspace); return 17; } } });
  assert.deepEqual(seen, []);
  const workspace = { injected: true };
  assert.deepEqual(api.declaredBoundValues(workspace), { 'retry attempt ceiling (attempts)': 17 });
  assert.deepEqual(seen, [workspace]);
});

test('seam audit uses supplied graph reads and reports unavailable evidence without building it', () => scratch(async root => {
  const calls = [];
  // 179/ADR-004: the supplied graph read is the code corpus's `relations`, asked once with every candidate.
  const api = createAuditSeamLiveness({ TEST_ROOTS: ['spec'], relations: async (paths, ctx) => { calls.push([paths, ctx.projectRoot]); return { served: true, available: false, unavailable: 'no-graph', cause: 'ENOENT', artifact: 'supplied.graph', builtAt: null, files: [] }; } });
  assert.deepEqual(calls, []);
  await mkdir(path.join(root, 'src'));
  await writeFile(path.join(root, 'src', 'seam.mjs'), 'export function seam() {}\n');
  const report = await api.runSeamLiveness({ root });
  assert.deepEqual(calls, [[['src/seam.mjs'], root]]);
  assert.ok(report.limits.some(limit => /no code graph was available/.test(limit.consequence)));
}));

test('190/01 the suite walk skips node_modules, a workspace test root counts array suites only, and the export maps place literal and conditional targets', async () => {
  const root = await mkdtemp(path.join(await realpath(os.tmpdir()), 'aof-190-01-census-'));
  try {
    const write = async (rel, text = 'export const tests = [];\n') => { await mkdir(path.dirname(path.join(root, rel)), { recursive: true }); await writeFile(path.join(root, rel), text); };
    await write('package.json', JSON.stringify({ workspaces: ['packages/*'] }));
    await write('packages/work/package.json', JSON.stringify({ name: '@aof/work', exports: { './testing/record': './src/testing/record.mjs', './conditional': { import: './src/c.mjs' } } }));
    await write('packages/work/test/index.mjs');
    await write('packages/work/test/domain.suite.mjs');
    await write('packages/work/test/native.test.mjs');
    await write('test/a.test.mjs');
    await write('test/node_modules/dep/x.test.mjs');
    const census = createAuditCensus({ runBounded: async () => { throw Error('no child'); }, DEFAULT_DEADLINE_MS: 1, isToolkitRoot: () => false, toolkitProgram: () => null, nodeExecutable: () => process.execPath });
    assert.deepEqual(await census.walkSuiteFiles(root, 'test'), ['packages/work/test/domain.suite.mjs', 'test/a.test.mjs'], 'node_modules is skipped, and the workspace root reached through test counts array suites');
    assert.deepEqual(await census.walkSuiteFiles(root, 'packages/work/test'), ['packages/work/test/domain.suite.mjs'], 'declared as a root of its own, a workspace test dir still counts array suites only');
    const exports = await census.workspaceExportMap(root);
    assert.equal(exports.get('@aof/work/testing/record'), 'packages/work/src/testing/record.mjs');
    assert.equal(exports.get('@aof/work/conditional'), 'packages/work/src/c.mjs', 'a conditional export places the file its import condition names (210 F-21)');
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});

test('210 F-19 a subpath pattern export places every file its target matches, as Node resolves it', async () => {
  const root = await mkdtemp(path.join(await realpath(os.tmpdir()), 'aof-210-f19-census-'));
  try {
    const write = async (rel, text = 'export {};\n') => { await mkdir(path.dirname(path.join(root, rel)), { recursive: true }); await writeFile(path.join(root, rel), text); };
    await write('package.json', JSON.stringify({ workspaces: ['packages/*'] }));
    await write('packages/contracts/package.json', JSON.stringify({ name: '@acme/contracts', exports: {
      '.': './src/index.ts', './*': './src/*.ts', './paired/*': './pairs/*/index-*.ts',
    } }));
    await write('packages/contracts/pairs/$&/index-$&.ts');
    await write('packages/contracts/pairs/left/index-right.ts');
    await write('packages/contracts/src/index.ts');
    await write('packages/contracts/src/credential.ts');
    await write('packages/contracts/src/nested/view.ts');
    await write('packages/contracts/src/notes.md');
    await write('packages/contracts/node_modules/dep/src/skip.ts');
    const census = createAuditCensus({ runBounded: async () => { throw Error('no child'); }, DEFAULT_DEADLINE_MS: 1, isToolkitRoot: () => false, toolkitProgram: () => null, nodeExecutable: () => process.execPath });
    const exports = await census.workspaceExportMap(root);
    assert.equal(exports.get('@acme/contracts'), 'packages/contracts/src/index.ts');
    assert.equal(exports.get('@acme/contracts/credential'), 'packages/contracts/src/credential.ts');
    assert.equal(exports.get('@acme/contracts/nested/view'), 'packages/contracts/src/nested/view.ts', '* spans directories');
    assert.deepEqual([...exports].filter(([key]) => key.startsWith('@acme/contracts/paired/')), [
      ['@acme/contracts/paired/$&', 'packages/contracts/pairs/$&/index-$&.ts'],
    ]);
    assert.equal([...exports.keys()].some(key => key.includes('notes') || key.includes('skip')), false, 'only files the target matches, and never node_modules');
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});

test('210 F-21 a conditional export places the file a runtime condition names, types only as the fallback', async () => {
  const root = await mkdtemp(path.join(await realpath(os.tmpdir()), 'aof-210-f21-census-'));
  try {
    const write = async (rel, text = 'export {};\n') => { await mkdir(path.dirname(path.join(root, rel)), { recursive: true }); await writeFile(path.join(root, rel), text); };
    await write('package.json', JSON.stringify({ workspaces: ['packages/*'] }));
    await write('packages/app/package.json', JSON.stringify({ name: '@acme/app', exports: {
      '.': { types: './src/index.ts', default: './src/index.ts' },
      './auth': { types: './dist/auth.d.ts', import: './src/auth.ts', require: './dist/auth.cjs' },
      './nested': { node: { import: './src/nested.ts' }, default: './src/browser.ts' },
      './fallback': [{ worker: './src/worker.ts' }, './src/fallback.ts'],
      './typed': { types: './src/typed.d.ts' },
      './browser-only': { browser: './src/browser.ts' },
      './hidden': null,
    } }));
    const census = createAuditCensus({ runBounded: async () => { throw Error('no child'); }, DEFAULT_DEADLINE_MS: 1, isToolkitRoot: () => false, toolkitProgram: () => null, nodeExecutable: () => process.execPath });
    const exports = await census.workspaceExportMap(root);
    assert.equal(exports.get('@acme/app'), 'packages/app/src/index.ts');
    assert.equal(exports.get('@acme/app/auth'), 'packages/app/src/auth.ts', 'a runtime condition wins over a types entry declared before it');
    assert.equal(exports.get('@acme/app/nested'), 'packages/app/src/nested.ts', 'nested conditions are followed in order');
    assert.equal(exports.get('@acme/app/fallback'), 'packages/app/src/fallback.ts', 'a fallback array takes its first target a runtime condition reaches');
    assert.equal(exports.get('@acme/app/typed'), 'packages/app/src/typed.d.ts', 'types alone is the fallback');
    assert.equal(exports.has('@acme/app/browser-only'), false, 'a condition Node does not set places nothing');
    assert.equal(exports.has('@acme/app/hidden'), false, 'a null export hides the subpath');
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});

test('210 F-20 a pnpm project\'s workspaces are read from pnpm-workspace.yaml', async () => {
  const root = await mkdtemp(path.join(await realpath(os.tmpdir()), 'aof-210-f20-census-'));
  try {
    const write = async (rel, text = 'export {};\n') => { await mkdir(path.dirname(path.join(root, rel)), { recursive: true }); await writeFile(path.join(root, rel), text); };
    await write('package.json', JSON.stringify({ name: 'pnpm-root' }));
    await write('pnpm-workspace.yaml', 'packages:\n  - "packages/services/*"\n  - packages/ui # the design system\n  - "!packages/ignored"\nonlyBuiltDependencies:\n  - esbuild\n');
    await write('packages/services/governance/package.json', JSON.stringify({ name: '@acme/governance', exports: { './catalogue': './src/catalogue.ts' } }));
    await write('packages/ui/package.json', JSON.stringify({ name: '@acme/ui', exports: { '.': './src/index.ts' } }));
    const census = createAuditCensus({ runBounded: async () => { throw Error('no child'); }, DEFAULT_DEADLINE_MS: 1, isToolkitRoot: () => false, toolkitProgram: () => null, nodeExecutable: () => process.execPath });
    const exports = await census.workspaceExportMap(root);
    assert.equal(exports.get('@acme/governance/catalogue'), 'packages/services/governance/src/catalogue.ts');
    assert.equal(exports.get('@acme/ui'), 'packages/ui/src/index.ts', 'a trailing comment is not part of the pattern');
    assert.equal(exports.size, 2, 'a negated pattern and the keys after packages: place nothing');
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});
