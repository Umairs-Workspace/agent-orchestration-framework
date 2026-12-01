import assert from 'node:assert/strict';
import test from 'node:test';
import { createWorktreeOperations, parsePorcelainStatus, defaultGitExec, resolveExec, memoGitReads, gitTimeoutMs } from '../src/worktrees.mjs';

// 2026-11-29 — a large repo's lane checkout (~75 s, Windows) outlasted the 30 s default and the lane was
// read half-written. `worktree add` carries the commit verb's bound; every other verb keeps the default.
test('worktree add and commit carry the five-minute git bound, every other verb thirty seconds', () => {
  const long = 5 * 60 * 1000;
  assert.equal(gitTimeoutMs(['worktree', 'add', '-b', 'aof/mesh/38-01', 'lane', 'HEAD']), long);
  assert.equal(gitTimeoutMs(['-C', 'repo', 'worktree', 'add', 'lane', 'existing']), long, 'a leading option is not the verb');
  assert.equal(gitTimeoutMs(['-c', 'core.abbrev=40', 'commit', '-m', 'x']), long);
  assert.equal(gitTimeoutMs(['worktree', 'list', '--porcelain']), 30000);
  assert.equal(gitTimeoutMs(['worktree', 'remove', 'lane']), 30000);
  assert.equal(gitTimeoutMs(['add', '--', 'file']), 30000, 'git add is not worktree add');
  assert.equal(gitTimeoutMs(['status', '--porcelain']), 30000);
});

// 2026-11-29 — a killed add made the directory and was read as the losing side of a race. It is its own
// coded throw, the prepare step never runs on it, and git's own refusal keeps `worktree-add-failed`.
test('a killed worktree add throws worktree-add-interrupted and never prepares the tree', async () => {
  const prepared = [];
  const api = createWorktreeOperations({ reportDegrade: assert.fail, prepareWorktree: (...args) => prepared.push(args), identityArgs: assert.fail, mergeMessage: assert.fail });
  const fault = { subject: 'dispatch item "38/01"', fields: { itemRef: '38/01' } };
  for (const killed of [Object.assign(new Error('timed out'), { killed: true, signal: 'SIGTERM' }), Object.assign(new Error('signalled'), { killed: false, signal: 'SIGKILL' })]) {
    const exec = async () => { throw killed; };
    await assert.rejects(api.runWorktreeAdd('repo', 'lane', 'HEAD', { exec, branch: 'aof/mesh/38-01' }, fault), (error) => {
      assert.equal(error.code, 'worktree-add-interrupted');
      assert.equal(error.itemRef, '38/01');
      assert.equal(error.worktreePath, 'lane');
      assert.match(error.message, /git worktree remove --force "lane"/u);
      return true;
    });
  }
  const missing = Object.assign(new Error('spawn git ENOENT'), { code: 'ENOENT' });
  await assert.rejects(api.runWorktreeAdd('repo', 'lane', 'HEAD', { exec: async () => { throw missing; } }, fault), (error) => error === missing, 'a git that cannot start is rethrown as it is');
  await assert.rejects(api.runWorktreeAdd('repo', 'lane', 'HEAD', { exec: async () => ({ status: 128, stdout: '', stderr: "fatal: 'lane' already exists" }) }, fault), { code: 'worktree-add-failed' });
  assert.deepEqual(prepared, []);
});

test('worktree operations are inert and use caller paths, preparation and runner identity', async () => {
  const calls = [];
  const prepared = [];
  const api = createWorktreeOperations({
    reportDegrade: assert.fail,
    prepareWorktree: (...args) => prepared.push(args),
    identityArgs: assert.fail,
    mergeMessage: assert.fail,
  });
  assert.deepEqual(calls, []);
  const exec = async (...args) => { calls.push(args); return { status: 0, stdout: '', stderr: '' }; };
  const fault = { subject: 'caller-owned tree', fields: { key: 'fixture' } };
  const options = { exec, checkout: 'existing' };
  assert.equal(await api.runWorktreeAdd('repo', 'caller/tree', 'base', options, fault), 'caller/tree');
  assert.deepEqual(calls, [[['worktree', 'add', 'caller/tree', 'existing'], { cwd: 'repo' }]]);
  assert.deepEqual(prepared, [['repo', 'caller/tree', options, fault]]);
  const error = new Error('prepare refused');
  const failing = createWorktreeOperations({ reportDegrade: assert.fail, prepareWorktree: () => { throw error; }, identityArgs: assert.fail, mergeMessage: assert.fail });
  await assert.rejects(failing.runWorktreeAdd('repo', 'caller/tree', 'base', { exec }), candidate => candidate === error);
  assert.equal(resolveExec({ exec }), exec);
  assert.equal(resolveExec({}), defaultGitExec);
});

test('merge mechanics use supplied identity/message and abort conflicts without discarding history', async () => {
  const calls = [];
  const api = createWorktreeOperations({
    reportDegrade: assert.fail, prepareWorktree: assert.fail,
    identityArgs: node => ['-c', `user.name=${node}`],
    mergeMessage: ({ branch, base }) => `merge ${base} into ${branch}`,
  });
  const exec = async args => {
    calls.push(args);
    if (args[0] === 'symbolic-ref') return { status: 0, stdout: 'branch\n' };
    if (args[0] === 'merge-base') return { status: 1, stdout: '' };
    if (args[0] === 'status') return { status: 0, stdout: '' };
    if (args.includes('--no-ff')) return { status: 1, stdout: '', stderr: 'conflict' };
    if (args.includes('MERGE_HEAD')) return { status: 0, stdout: 'merge-head' };
    return { status: 0, stdout: args.includes('base^{commit}') ? 'resolved-base' : 'tip' };
  };
  const result = await api.advanceBranchToBase('tree', 'base', { exec, node: 'fixture' });
  assert.deepEqual(result, { outcome: 'refused', code: 'assignment-gate-propagation-conflict', branch: 'branch', base: 'resolved-base', tip: 'tip' });
  assert.ok(calls.some(args => JSON.stringify(args) === JSON.stringify(['-c', 'user.name=fixture', 'merge', '--no-ff', '--no-edit', '-m', 'merge resolved-base into branch', 'resolved-base'])));
  assert.ok(calls.some(args => args[0] === 'merge' && args[1] === '--abort'));
  assert.ok(calls.every(args => !args.includes('reset') && !args.includes('rebase')));
  assert.deepEqual(parsePorcelainStatus('R  old -> new\n?? extra\n'), [
    { index: 'R', worktree: ' ', paths: ['old', 'new'] },
    { index: '?', worktree: '?', paths: ['extra'] },
  ]);
});

test('memoGitReads keeps a ref read per tree until any other verb runs, and never keeps a failure', async () => {
  const calls = [];
  const exec = memoGitReads(async (args, { cwd }) => { calls.push(`${cwd}:${args.join(' ')}`); return { status: args[0] === 'show-ref' ? 1 : 0, stdout: cwd, stderr: '' }; });
  const first = await exec(['rev-parse', 'HEAD'], { cwd: 'a' });
  assert.equal(await exec(['rev-parse', 'HEAD'], { cwd: 'a' }), first);
  await exec(['rev-parse', 'HEAD'], { cwd: 'b' });
  await exec(['status', '--porcelain'], { cwd: 'a' });
  await exec(['rev-parse', 'HEAD'], { cwd: 'a' });
  await exec(['show-ref', '--verify', 'refs/heads/x'], { cwd: 'a' });
  await exec(['show-ref', '--verify', 'refs/heads/x'], { cwd: 'a' });
  await exec(['-c', 'user.name=n', 'commit', '-m', 'x'], { cwd: 'b' });
  await exec(['rev-parse', 'HEAD'], { cwd: 'a' });
  assert.deepEqual(calls, ['a:rev-parse HEAD', 'b:rev-parse HEAD', 'a:status --porcelain', 'a:show-ref --verify refs/heads/x', 'a:show-ref --verify refs/heads/x', 'b:-c user.name=n commit -m x', 'a:rev-parse HEAD']);
});
