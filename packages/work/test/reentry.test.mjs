import assert from 'node:assert/strict';
import test from 'node:test';
import { createPhaseDoorCommands } from '@aof/work/commands/continue';
import { createReentryCommands } from '@aof/work/commands/resume';

test('phase doors type /aof:build for a local milestone build (229/07: the cascade command is gone) and leave verify status alone', async () => {
  const item = { ref: '01', dir: '/fixture', type: 'milestone' }, moved = [];
  const { buildDoorCommand, refineDoorCommand, verifyDoorCommand } = createPhaseDoorCommands({
    resolveItemExact: async () => item, resolveItem: async () => item,
    readExecutionOverlay: async () => ({}), executionScopeRef: ref => ref, resolveScopedExecution: () => null,
    assignWork: assert.fail,
    transitionItemStatus: async (_item, input) => { moved.push(input); return { record: { status: 'in-progress', from: 'not-started' } }; },
  });
  const ctx = { workspace: { config: {} } };
  assert.equal((await buildDoorCommand.run({ ref: '01' }, ctx)).command, '/aof:build 01');
  assert.equal((await refineDoorCommand.run({ ref: '01' }, ctx)).command, '/aof:refine 01');
  assert.equal((await verifyDoorCommand.run({ ref: '01' }, ctx)).command, '/aof:verify 01');
  assert.equal(moved.length, 2);
  assert.ok(moved.every(input => input.toStatus === 'in-progress'));
});

test('run-retry with a ref reclaims a stranded run before delegating the retry with the configured bound', async () => {
  const item = { ref: '01', dir: '/fixture' }, calls = [], lock = {};
  const { runRetryCommand } = createReentryCommands({
    resolveItemExact: async () => item, requireLocalCheckout: () => {}, lockContextFor: () => lock, meshNodeIdOf: () => null,
    transitionStaleRunsReclaimed: async (items, _input, options) => { assert.deepEqual(items, [item]); assert.equal(options.lock, lock); calls.push('reclaim'); return [{ record: { runId: 'prior' } }]; },
    transitionRunStart: async (_item, input, options) => { calls.push('retry'); assert.equal(input.mode, 'retry'); assert.equal(input.maxAttempts, 5); assert.equal(input.force, true); assert.equal(options.lock, lock); return { record: { runId: 'retry', state: 'running' } }; },
  });
  const result = await runRetryCommand.run({ ref: '01', force: true, now: '2026-09-01T10:00:00Z' }, { workspace: { config: { work: { loop: { maxAttempts: 5 } } } } });
  assert.deepEqual(calls, ['reclaim', 'retry']); assert.deepEqual(result.reclaimed, ['prior']); assert.equal(result.resumed, true);
});

test('the run-retry sweep reads "waiting on a human" through the injected standingAsk, never a copy of its own (163)', async () => {
  const run = { runId: 'r1', state: 'running', attempt: 1, heartbeatAt: '2026-09-01T09:59:00Z', updatedAt: '2026-09-01T09:59:00Z', asks: [{ askedAt: '2026-09-01T09:00:00Z', answeredAt: null }] };
  const asked = [];
  const { runRetryCommand } = createReentryCommands({
    listStreamCacheFirst: async () => [{ ref: '01', dir: '/fixture', status: 'in-progress', title: 'One' }],
    resolveItem: async () => ({ ref: '01', dir: '/fixture' }), readRuns: async () => [run], isStale: () => false,
    standingAsk: (record) => { asked.push(record.runId); return null; },
    lockContextFor: () => ({}),
  });
  const result = await runRetryCommand.run({ now: '2026-09-01T10:00:00Z' }, { workspace: { config: {} } });
  assert.ok(asked.includes('r1'), 'the injected rule was asked');
  assert.equal(result.pending[0].state, 'in-flight', 'its answer decides the row, even over an open-looking entry');
});

test('worker answers load the command registry lazily and do not notify on refused delivery', async () => {
  const calls = [], execution = { sessionId: 'worker-session', runId: 'worker-run', updatedAt: '2026-09-01T09:00:00Z', ask: { phase: 'build', askedAt: '2026-09-01T09:00:00Z' } };
  const { answerCommand } = createReentryCommands({
    resolveItemExact: async () => ({ ref: '01' }), meshNodeIdOf: () => 'control', askEnvFor: () => ({}), loopAsksDir: () => '/fixture', resolveWorkspaceId: () => 'workspace',
    answerAsk: async () => null, readExecutionOverlay: async () => ({}), resolveScopedExecution: () => ({ execution }), awaitsAnswer: () => true,
    loadCommandCore: async () => { calls.push('load'); return { invoke: async (id, input) => { assert.equal(id, 'mesh:terminal-resume'); assert.equal(input.session, 'worker-session'); assert.equal(input.answer.text, 'answer'); calls.push('invoke'); return { confirmed: true, confirmedRunId: 'worker-run' }; } }; },
    buildNotifyEnvelope: () => ({}), notify: async () => calls.push('notify'),
  });
  assert.deepEqual(calls, []);
  const result = await answerCommand.run({ ref: '01', text: 'answer', now: '2026-09-01T10:00:00Z' }, { workspace: { config: {} } });
  assert.equal(result.delivery, 'mesh'); assert.equal(result.state, 'resumed');
  assert.deepEqual(calls, ['load', 'invoke', 'notify']);
  await assert.rejects(answerCommand.run({ ref: '01', text: 'answer' }, {
    workspace: { config: {} }, invokeRegistered: async () => ({ refused: true }),
  }), { code: 'terminal-resume-not-started' });
  assert.deepEqual(calls, ['load', 'invoke', 'notify']);
});
