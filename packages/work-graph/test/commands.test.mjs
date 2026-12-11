import assert from 'node:assert/strict';
import test from 'node:test';
import { createWorkGraphContribution } from '@aof/work-graph/commands';
import { createControlsShowCommand } from '@aof/work-graph/commands/controls-show';
import { createControlsMapCommand } from '@aof/work-graph/commands/controls-map';
import { createControlsCheckCommand } from '@aof/work-graph/commands/controls-check';
import { createControlsDocumentCommand } from '@aof/work-graph/commands/controls-document';
import { createControlsRecordCommand } from '@aof/work-graph/commands/controls-record';
import { loopBoundsFromConfig, resolveReviewRounds } from '@aof/contracts/loop-bounds';
import { commandError } from '@aof/contracts/error';

test('registration and CLI metadata are inert and preserve the five command routes', () => {
  const unexpected = () => { throw new Error('registration touched a service'); };
  const commands = {
    show: createControlsShowCommand({ loadLoops: unexpected }),
    map: createControlsMapCommand({ loadLoops: unexpected }),
    check: createControlsCheckCommand({ loadLoops: unexpected, hasCommand: unexpected, getFrameworkRoot: unexpected }),
    document: createControlsDocumentCommand({ invokeRegistered: unexpected }),
    record: createControlsRecordCommand({ loadLoops: unexpected, readRuns: unexpected, requireLocalCheckout: unexpected, resolveItemExact: unexpected }),
  };
  const contribution = createWorkGraphContribution(commands);
  assert.equal(contribution.name, '@aof/work-graph');
  assert.ok(Object.isFrozen(contribution.commands));
  assert.deepEqual(contribution.commands.map(command => command.cli.route), [
    ['work', 'controls', 'show'], ['work', 'controls', 'map'], ['work', 'controls', 'check'],
    ['work', 'controls', 'document'], ['work', 'controls', 'record'],
  ]);
  assert.deepEqual(contribution.commands.map(command => command.id), [
    'work:controls-show', 'work:controls-map', 'work:controls-check', 'work:controls-document', 'work:controls-record',
  ]);
  assert.throws(() => createWorkGraphContribution({ ...commands, record: null }), /all five/);
});

test('graph format refusal happens before loading domain data', async () => {
  const command = createControlsMapCommand({ loadLoops: () => { throw new Error('loaded'); } });
  await assert.rejects(command.run({ format: 'unknown' }, {}), { code: 'unsupported-format', status: 400 });
});

test('graph read commands use the supplied loader and preserve absent-registry results', async () => {
  const workspace = { projectRoot: '/fixture', aofDir: '/fixture/.aof' };
  const model = { source: '/fixture/.aof/controls', present: false, nodes: [], findings: [] };
  let calls = 0;
  const loadLoops = async supplied => { assert.equal(supplied, workspace); calls++; return model; };
  for (const factory of [createControlsShowCommand, createControlsMapCommand]) {
    const result = await factory({ loadLoops }).run({}, { workspace });
    assert.equal(result.source, model.source);
    assert.equal(result.present, false);
  }
  // `check` loads ONCE and answers both halves from that one load.
  const checked = await createControlsCheckCommand({ loadLoops }).run({}, { workspace });
  assert.equal(checked.validation.source, model.source);
  assert.equal(checked.validation.present, false);
  assert.equal(checked.groundedness.state, 'absent');
  assert.equal(calls, 3);
});

test('shared bound and error contracts remain usable without graph or execution services', () => {
  assert.equal(resolveReviewRounds(100), 3);
  assert.ok(loopBoundsFromConfig({ config: {} }).heartbeatMs > 0);
  const error = commandError('fixture', 'fixture-code', 409);
  assert.equal(error.message, 'fixture');
  assert.equal(error.code, 'fixture-code');
  assert.equal(error.status, 409);
});

test('a module pointer resolves for exports and for members of the factory surface a module returns', async () => {
  const { moduleDeclares } = await import('../src/module-declares.mjs');
  const source = [
    'export function topLevel() {}',
    'export { aliased as renamed };',
    'export function createThing() {',
    '  function inner() {}',
    '  return Object.freeze({ inner, other: 1 });',
    '}',
    'function hidden() {}',
  ].join('\n');
  for (const symbol of ['topLevel', 'renamed', 'createThing', 'inner', 'other']) assert.equal(moduleDeclares(source, symbol), true, symbol);
  for (const symbol of ['hidden', 'aliased', 'missing', '', undefined]) assert.equal(moduleDeclares(source, symbol), false, String(symbol));
  assert.equal(moduleDeclares(undefined, 'topLevel'), false);
});
