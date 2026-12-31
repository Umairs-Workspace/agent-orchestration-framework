import test from 'node:test';
import assert from 'node:assert/strict';
import { createApplication } from '../src/application/assemble.mjs';
import { isRetryable, shouldRetry } from '@aof/execution/runs';
import { mkdtemp, mkdir, readFile, writeFile, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { archiveCandidates, createSessionCleanup } from '../src/application/session-cleanup.mjs';

test('252 cleanup requires completed Codex turns for every owner and protects build and recovery context', () => {
  const item = { ref: '252' };
  const sessionId = '019ca5a1-0089-7340-ade1-7c56b456a7e9';
  const observation = { runtime: 'codex', turns: [{ sessionId, turnId: 'first' }] };
  const run = { sessionId, itemRef: item.ref, state: 'done', outcome: 'done', execution: { runtime: 'codex' },
    brief: { loop: { phase: 'review' }, runtimeObservation: observation } };
  const build = { ...run, brief: { phase: 'build', runtimeObservation: observation } };
  const fix = { ...build, brief: { phase: 'fix', runtimeObservation: { runtime: 'codex', turns: [{ sessionId, turnId: 'second' }] } } };
  assert.deepEqual(archiveCandidates(item, [build, fix], false), []);
  assert.deepEqual(archiveCandidates(item, [build, fix], true), [{ threadId: sessionId, itemRef: '252', turnIds: ['first', 'second'] }]);
  assert.equal(archiveCandidates(item, [run], false).length, 1);
  for (const extra of [{ state: 'running' }, { state: 'failed' }, { outcome: 'cancelled' }, { resumeAfter: 'later' },
    { itemRef: '251' }, { execution: { runtime: 'claude' } }, { asks: [{ answeredAt: null }] },
    { brief: { phase: 'review' } }, { brief: { phase: 'unknown', runtimeObservation: observation } }]) {
    assert.deepEqual(archiveCandidates(item, [run, { ...run, ...extra }], true), [], JSON.stringify(extra));
  }
});

test('252 automatic cleanup warns without failing settlement and CLI previews and retries only project runs', async () => {
  const projectRoot = await mkdtemp(path.join(os.tmpdir(), 'aof-cleanup-'));
  try {
    const workspace = { projectRoot, workDir: path.join(projectRoot, 'work') };
    const item = { ref: '252', type: 'chore', dir: path.join(workspace.workDir, '252_chore_example') };
    await mkdir(item.dir, { recursive: true });
    await writeFile(path.join(item.dir, 'CHORE.md'), '---\ntype: chore\nnumber: 252\nslug: example\nstatus: in-progress\n---\n');
    const sessionId = '019ca5a1-0089-7340-ade1-7c56b456a7e9';
    const record = { sessionId, itemRef: item.ref, state: 'done', outcome: 'done', execution: { runtime: 'codex' },
      brief: { phase: 'refine', runtimeObservation: { runtime: 'codex', turns: [{ sessionId, turnId: 'first' }] } } };
    const calls = [], warnings = [];
    const { command, afterCompletion } = createSessionCleanup({
      readRuns: async row => { assert.equal(row.dir, item.dir); return [record]; },
      reportDegrade: code => warnings.push(code),
      cleanupThreads: async (rows, options) => {
        assert.equal(options.cwd, projectRoot);
        assert.deepEqual(rows, [{ threadId: sessionId, itemRef: '252', turnIds: ['first'] }]);
        calls.push(options.apply);
        if (calls.length === 1) throw new Error('unavailable');
        return [{ status: options.apply ? 'archived' : 'eligible' }];
      },
    });
    await afterCompletion(item, { ...record, state: 'failed' }, workspace);
    await afterCompletion(item, record, workspace);
    assert.deepEqual(warnings, ['codex-thread-archive']);
    assert.equal((await command.run(command.cli.argv([]), { workspace })).results[0].status, 'eligible');
    assert.equal((await command.run(command.cli.argv([], { apply: true }), { workspace })).results[0].status, 'archived');
    assert.deepEqual(calls, [true, false, true]);
  } finally { await rm(projectRoot, { recursive: true, force: true }); }
});

test('core constructs independent applications with the same command catalog', async () => {
  const first = createApplication();
  const second = createApplication();
  try {
    assert.notEqual(first, second);
    // 154/06 adds the native independent review driver to the existing catalog; 163 adds work:questions;
    // 166 adds graph:export and graph:import; diagram:scene (PR #13) adds the Excalidraw draft command;
    // diagram:capability (the diagrams package) adds the opt-out seam's read; 168 adds work:prototype.
    assert.equal(first.listCommands().length, 180); // 255/06 adds cloud:claude-send (179 -> 180). // 257 adds work:rescope (178 -> 179). // 255/05 adds cloud:claude-check, claude-run, vm-check and vm-run, and keeps cloud:check and run to refuse (174 -> 178). // the cloud runs add cloud:check, run, status, logs, stop and collect (168 -> 174). // 252 adds sessions:cleanup. // the agent gateway adds mesh:gateway. // 244 adds work:approve and work:benchmark; 240 adds harness. // 231 adds guardrail. // 230/05 adds decision recovery. // 229/05 adds work:stop and the lifecycle work:resume and folds the old work:resume into work:run-retry (160 -> 161); 229/04 adds work:start and work:drive-assess (158 -> 160); 229/00 adds work:assess (157 -> 158); 228/05 folds work:loops-validate and work:loops-groundedness into work:controls-check (158 -> 157); 228/04 removes work:tune and work:acceptor (160 -> 158); 224/03 adds mesh:rekey; 220 adds work:advise; 219/06 adds work:board-pull and work:board-push; 219/05 adds work:board-init and the two renamed board verbs' aliases; 219/02 adds work:publish-stream (now work:board-publish-stream); 215 adds work:auto-approve; 212/00 adds design-system:mocks-target; 198 F-05 adds design-system:canvas-pages; 198/02 adds design-system:mocks-import|mocks-capture; 198/01 adds design-system:tokens|check|use; 209/04 adds work:board-access; 209/03 adds work:resync-board; 191/03 adds mesh:session-end; 191/02 adds mesh:session-start and mesh:session-list; + the five hyperagent:* verbs (@aof/integration-hyperagent; 169/02 adds package); 174 adds graph:fetch, graph:publish and graph:prune; 178 adds memory (work:memory stays as its alias); work:renumber and issues:log|list|remove add four
    assert.deepEqual(JSON.parse(JSON.stringify(first.listCommands())), JSON.parse(JSON.stringify(second.listCommands())));
    assert.notEqual(first.getCommand('work:list'), second.getCommand('work:list'));
    assert.equal(typeof first.getCommand('work:list').run, 'function');
  } finally { await first.close(); await second.close(); }
});

test('installed framework policy citations follow real public exports and stay closed for projects', async () => {
  const application = createApplication();
  const root = await mkdtemp(path.join(os.tmpdir(), 'aof-framework-policy-'));
  try {
    assert.equal(application.execution.runs.shouldRetry, shouldRetry);
    assert.equal(application.execution.runs.isRetryable, isRetryable);
    const source = await readFile(new URL('../../acd/assets/controls/run-resilience.md', import.meta.url), 'utf8');
    const registry = path.join(root, '.aof');
    await mkdir(path.join(registry, 'controls'), { recursive: true });
    const file = path.join(registry, 'controls/run-resilience.md');
    const problems = async text => {
      await writeFile(file, text);
      const model = await application.graph.work.loops.loadLoops(registry);
      return model.findings.filter(finding => finding.severity === 'error');
    };
    assert.deepEqual(await problems(source), []);
    assert.equal((await problems(source.replace('#shouldRetry', '#unknownPolicy'))).length, 1);
    assert.equal((await problems(source.replace('src/run-store.mjs#shouldRetry', 'src/../run-store.mjs#shouldRetry'))).length, 1);
    assert.equal((await problems(source.replace(/^# aof-generated:.*\r?\n/mu, ''))).length, 1, 'project records cannot borrow framework module authority');
    assert.equal(shouldRetry({ failureReason: 'timeout', attempt: 1 }, 2), true);
    assert.equal(shouldRetry({ failureReason: 'timeout', attempt: 2 }, 2), false);
  } finally { await application.close(); await rm(root, { recursive: true, force: true }); }
});
