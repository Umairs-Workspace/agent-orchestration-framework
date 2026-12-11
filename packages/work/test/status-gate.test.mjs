import assert from 'node:assert/strict';
import test from 'node:test';
import { mkdtemp, readFile, writeFile, realpath, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { createItemStatusCommand } from '@aof/work/commands/item-status';
import { createRegressionGateCommand } from '@aof/work/commands/regression-gate';
import { appendRegressionRow, parseRegressionRows, regressionRecordPath } from '@aof/work/regression-record';

async function fixture(run) {
  const parent = await realpath(os.tmpdir()), root = await mkdtemp(path.join(parent, 'aof-status-gate-'));
  try { await run(root); } finally { assert.equal(path.dirname(await realpath(root)), parent); await rm(root, { recursive: true, force: true }); }
}
const commit = '0123456789abcdef0123456789abcdef01234567';
const instant = '2026-09-01T10:00:00Z';

test('regression gate refuses a dirty tree before launching tests or writing evidence', () => fixture(async root => {
  const item = { ref: '01', dir: root };
  const { runRegressionGate } = createRegressionGateCommand({ requireLocalCheckout: () => {}, headCommit: assert.fail, runTest: assert.fail, resolveTestGate: assert.fail });
  await assert.rejects(runRegressionGate({ ref: '01' }, {
    projectRoot: root, resolve: async () => item, git: async () => ({ status: 0, stdout: '?? src/new.mjs\n' }), write: assert.fail,
  }), { code: 'regression-gate-dirty-tree' });
}));

test('regression gate records the configured whole-tree runner result through its own document', () => fixture(async root => {
  const item = { ref: '01', dir: root }, calls = [];
  const { regressionGateCommand } = createRegressionGateCommand({
    resolveItemExact: async () => item, requireLocalCheckout: () => {},
    execFile: (program, args, options, callback) => {
      assert.equal(program, 'git'); assert.deepEqual(args, ['status', '--porcelain']);
      assert.equal(options.cwd, root); assert.equal(options.timeout, 30000); callback(null, '', '');
    },
    headCommit: async () => commit,
    // 144: the gate program is the toolchain module's; none is declared here, so work.test runs unchanged.
    resolveTestGate: () => ({ ok: true, gate: null }), gateToolchain: (toolchain) => toolchain,
    resolveTestToolchain: assert.fail, launchRunner: assert.fail,
    runTest: async (input, options) => { calls.push(input); assert.equal(options.projectRoot, root); return { scope: 'all', widened: [], exit: 0, report: { failures: [] } }; },
  });
  const result = await regressionGateCommand.run({ ref: '01', now: instant }, { workspace: { projectRoot: root, config: {} } });
  assert.deepEqual(calls, [{ all: true }]); assert.equal(result.satisfiesDoor, true);
  const rows = parseRegressionRows(await readFile(regressionRecordPath(root), 'utf8'));
  assert.equal(rows.length, 1); assert.equal(rows[0].commit, commit); assert.equal(rows[0].result, 'green');
}));

test('milestone acceptance requires gate evidence and notifies only after its transition', () => fixture(async root => {
  const item = { ref: '01', dir: root, type: 'milestone', status: 'in-review', title: 'Fixture' }, calls = [];
  const { itemStatusCommand } = createItemStatusCommand({
    resolveItemExact: async () => item, requireLocalCheckout: () => {}, doctorWork: async () => [],
    transitionItemStatus: async (_item, input) => { calls.push('transition'); return { record: { ref: item.ref, status: input.toStatus }, effects: [] }; },
    buildNotifyEnvelope: event => { calls.push(event); return { event }; },
    notify: async () => calls.push('notify'), threadPropagationWarnings: result => result,
  });
  const ctx = { workspace: { workDir: root, projectRoot: root, config: {} } };
  await assert.rejects(itemStatusCommand.run({ ref: '01', status: 'done' }, ctx), { code: 'regression-gate-missing' });
  assert.deepEqual(calls, []);
  await writeFile(regressionRecordPath(root), appendRegressionRow(null, { commit, instant, scope: 'all', result: 'green', detail: null }));
  const result = await itemStatusCommand.run({ ref: '01', status: 'done' }, ctx);
  assert.equal(result.moved, true); assert.equal(result.regressionGate.commit, commit);
  assert.deepEqual(calls, ['transition', 'milestone-accepted', 'notify']);
}));

test('serial gate failures remain unattributed in the test record', () => fixture(async root => {
  const item = { ref: '17', dir: root, type: 'milestone' };
  let recorded;
  const { runRegressionGate } = createRegressionGateCommand({
    requireLocalCheckout: () => {}, headCommit: async () => commit,
    resolveTestGate: () => ({ ok: true, gate: null }),
  });
  await runRegressionGate({ ref: '17', serial: true, now: instant }, {
    projectRoot: root, config: {}, resolve: async () => item,
    git: async () => ({ status: 0, stdout: '' }), keepAlive: () => () => {},
    runSuite: async () => ({ scope: 'all', widened: [], launched: true, exit: 1,
      runner: { outcome: 'exited', exitCode: 1 }, report: { ok: true, failures: [{ case: 'serial red', message: 'boom' }] } }),
    record: { openLedger: async () => ({ ok: true }), writeRecord: async (_ledger, fields) => { recorded = fields; } },
  });
  assert.deepEqual(recorded.failures, [{ case: 'serial red', message: 'boom', file: null }]);
  assert.equal(recorded.mode, 'gate');
}));

// ── 228/ADR-001 §3 — the ratchet is the door of a story's move to in-review ────────────────────────────────
// The verb runs the injected `work:ratchet` before anything is written; a fired leg refuses with its own code, a
// refusal writes nothing, the move to done drops the story's snapshot after the transition, and a verb with no
// ratchet wired refuses rather than admitting a story its contract was never checked for.
const base = { commit: 'b'.repeat(40), source: 'resolved' };
const firedLeg = { id: 'contract', disposition: 'fired', findings: [{ code: 'ratchet-contract-shrank', disposition: 'fired', paths: ['tasks/01_x.feature'] }] };
const cleanLeg = { id: 'contract', disposition: 'clear', findings: [] };

function ratchetVerb(root, { status = 'in-progress', type = 'story', answer, snapshot = {} } = {}) {
  const item = { ref: '09/01', dir: root, type, status }, calls = [], edges = [];
  const { itemStatusCommand } = createItemStatusCommand({
    resolveItemExact: async () => item, requireLocalCheckout: () => {}, doctorWork: async () => [], threadPropagationWarnings: result => result,
    transitionItemStatus: async (_item, input) => { calls.push('transition'); edges.push(input); return { record: { ref: item.ref, status: input.toStatus }, effects: [] }; },
    ratchetCommand: { run: async (input) => { calls.push(['ratchet', input]); return answer; } },
    contractSnapshot: { read: async () => snapshot.pinned ?? null, inCheckout: async () => { if (snapshot.gitFails) throw Object.assign(new Error('git exited 128'), { code: 'ratchet-git-unavailable' }); return snapshot.checkout ?? true; }, drop: async (_root, ref) => { calls.push(['drop', ref]); return { dropped: true, ref: `refs/aof/ratchet/${ref}` }; } },
  });
  return { itemStatusCommand, calls, edges, ctx: { workspace: { workDir: root, projectRoot: root, config: {} } } };
}

test('a fired leg refuses the move to in-review with its own code and writes nothing', () => fixture(async root => {
  const { itemStatusCommand, calls, ctx } = ratchetVerb(root, { answer: { ok: true, base, legs: [firedLeg] } });
  await assert.rejects(itemStatusCommand.run({ ref: '09/01', status: 'in-review' }, ctx), error => error.code === 'ratchet-contract-shrank' && /tasks\/01_x\.feature/u.test(error.message));
  assert.deepEqual(calls.map(call => Array.isArray(call) ? call[0] : call), ['ratchet'], 'the ratchet ran, and no transition followed');
}));

test('a clean ratchet admits the move and the result carries its base', () => fixture(async root => {
  const { itemStatusCommand, calls, ctx } = ratchetVerb(root, { answer: { ok: true, base, legs: [cleanLeg] } });
  const result = await itemStatusCommand.run({ ref: '09/01', status: 'in-review' }, ctx);
  assert.equal(result.moved, true); assert.deepEqual(result.ratchet.base, base);
  assert.equal(calls.at(-1), 'transition');
}));

test('an unresolved base refuses, names --base <commit>, and a milestone is not asked', () => fixture(async root => {
  const story = ratchetVerb(root, { answer: { ok: false, code: 'ratchet-base-unresolved', base: null, legs: [] } });
  await assert.rejects(story.itemStatusCommand.run({ ref: '09/01', status: 'in-review' }, story.ctx), error => error.code === 'ratchet-base-unresolved' && /--base <commit>/u.test(error.message));
  const milestone = ratchetVerb(root, { type: 'milestone', answer: assert.fail });
  assert.equal((await milestone.itemStatusCommand.run({ ref: '09/01', status: 'in-review' }, milestone.ctx)).moved, true);
  assert.deepEqual(milestone.calls, ['transition']);
}));

test('a project with no git repository is admitted and the result says the ratchet did not run', () => fixture(async root => {
  const { itemStatusCommand, ctx } = ratchetVerb(root, { answer: { ok: false, code: 'ratchet-base-unresolved', base: null, legs: [] }, snapshot: { checkout: false } });
  const result = await itemStatusCommand.run({ ref: '09/01', status: 'in-review' }, ctx);
  assert.equal(result.moved, true); assert.equal(result.ratchet.skipped, 'not-a-git-checkout');
  const supplied = ratchetVerb(root, { answer: { ok: false, code: 'ratchet-base-unresolved', base: null, legs: [] }, snapshot: { checkout: false } });
  await assert.rejects(supplied.itemStatusCommand.run({ ref: '09/01', status: 'in-review', base: 'nope' }, supplied.ctx), { code: 'ratchet-base-unresolved' });
}));

test('a story the verb cannot check refuses rather than moving unchecked', () => fixture(async root => {
  const item = { ref: '09/01', dir: root, type: 'story', status: 'in-progress' };
  const { itemStatusCommand } = createItemStatusCommand({ resolveItemExact: async () => item, requireLocalCheckout: () => {}, doctorWork: async () => [], transitionItemStatus: assert.fail, threadPropagationWarnings: result => result });
  await assert.rejects(itemStatusCommand.run({ ref: '09/01', status: 'in-review' }, { workspace: { workDir: root, projectRoot: root, config: {} } }), { code: 'ratchet-unavailable' });
}));

test('accepting a story drops its snapshot only after the move is written', () => fixture(async root => {
  const { itemStatusCommand, calls, ctx } = ratchetVerb(root, { status: 'in-review', answer: assert.fail });
  const result = await itemStatusCommand.run({ ref: '09/01', status: 'done' }, ctx);
  assert.deepEqual(calls, ['transition', ['drop', '09/01']]);
  assert.equal(result.contractSnapshotDropped, 'refs/aof/ratchet/09/01');
}));

test('a git that cannot answer refuses the move with its own code, and writes nothing', () => fixture(async root => {
  const { itemStatusCommand, calls, ctx } = ratchetVerb(root, { answer: { ok: false, code: 'ratchet-base-unresolved', base: null, legs: [] }, snapshot: { gitFails: true } });
  await assert.rejects(itemStatusCommand.run({ ref: '09/01', status: 'in-review' }, ctx), { code: 'ratchet-git-unavailable' });
  assert.deepEqual(calls.map(call => Array.isArray(call) ? call[0] : call), ['ratchet']);
}));

test('the door decides from the selected store\'s record, so a stale resolver row cannot skip the ratchet', () => fixture(async root => {
  await writeFile(path.join(root, 'STORY.md'), '---\ntype: story\nstatus: in-progress\n---\n# s\n');
  const { itemStatusCommand, calls, ctx } = ratchetVerb(root, { status: 'in-review', answer: { ok: true, base, legs: [firedLeg] } });
  // The store the writer moves the status through (FF-20801) answers from the record, which says in-progress.
  const store = { snapshot: async () => ({ items: [], read: async () => ({ metadata: { status: (await readFile(path.join(root, 'STORY.md'), 'utf8')).match(/^status: (.+)$/mu)[1] } }) }) };
  ctx.workspace.workItemStore = store;
  await assert.rejects(itemStatusCommand.run({ ref: '09/01', status: 'in-review' }, ctx), { code: 'ratchet-contract-shrank' });
  assert.deepEqual(calls.map(call => Array.isArray(call) ? call[0] : call), ['ratchet'], 'the row said in-review; the record said in-progress, and the ratchet ran');
}));
