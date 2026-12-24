import test from 'node:test';
import assert from 'node:assert/strict';
import { createApplication } from '../src/application/assemble.mjs';
import { isRetryable, shouldRetry } from '@aof/execution/runs';
import { mkdtemp, mkdir, readFile, writeFile, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';

test('core constructs independent applications with the same command catalog', async () => {
  const first = createApplication();
  const second = createApplication();
  try {
    assert.notEqual(first, second);
    // 154/06 adds the native independent review driver to the existing catalog; 163 adds work:questions;
    // 166 adds graph:export and graph:import; diagram:scene (PR #13) adds the Excalidraw draft command;
    // diagram:capability (the diagrams package) adds the opt-out seam's read; 168 adds work:prototype.
    assert.equal(first.listCommands().length, 167); // the agent gateway adds mesh:gateway. // 244 adds work:approve and work:benchmark; 240 adds harness. // 231 adds guardrail. // 230/05 adds decision recovery. // 229/05 adds work:stop and the lifecycle work:resume and folds the old work:resume into work:run-retry (160 -> 161); 229/04 adds work:start and work:drive-assess (158 -> 160); 229/00 adds work:assess (157 -> 158); 228/05 folds work:loops-validate and work:loops-groundedness into work:controls-check (158 -> 157); 228/04 removes work:tune and work:acceptor (160 -> 158); 224/03 adds mesh:rekey; 220 adds work:advise; 219/06 adds work:board-pull and work:board-push; 219/05 adds work:board-init and the two renamed board verbs' aliases; 219/02 adds work:publish-stream (now work:board-publish-stream); 215 adds work:auto-approve; 212/00 adds design-system:mocks-target; 198 F-05 adds design-system:canvas-pages; 198/02 adds design-system:mocks-import|mocks-capture; 198/01 adds design-system:tokens|check|use; 209/04 adds work:board-access; 209/03 adds work:resync-board; 191/03 adds mesh:session-end; 191/02 adds mesh:session-start and mesh:session-list; + the five hyperagent:* verbs (@aof/integration-hyperagent; 169/02 adds package); 174 adds graph:fetch, graph:publish and graph:prune; 178 adds memory (work:memory stays as its alias); work:renumber and issues:log|list|remove add four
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
