import assert from 'node:assert/strict';
import { mkdtemp, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { loadBundle, readDescriptor, renderBundleOutputs, renderBundleOutputsWithConfig } from '../src/work/bundle.mjs';
import { createWorkflowRoleLauncher } from '../src/work/orchestrator.mjs';
import { synthesizeBundleConfig } from '../src/work/bundle-synthesis.mjs';

const runtimes = ['claude', 'codex'];
const portable = value => value.replaceAll('\\', '/');
const output = (outputs, name) => outputs.find(item => portable(item.path) === name);
const procedurePath = (runtime, id) => runtime === 'codex' ? `.agents/skills/aof-${id}/SKILL.md` : `.claude/commands/aof/${id}.md`;
const command = (id, body, extra = {}) => ({ kind: 'command', id, name: id, runtimes: ['claude'], commandNamespace: 'aof', body, ...extra });
const bundle = resources => ({ resources, templates: [], assets: [], hooks: [] });
const catalog = model => ({ models: [{ id: model, model, isDefault: true, supportedReasoningEfforts: ['high', 'xhigh'] }] });
const provider = (runtime, launch) => ({ launch, independentRoles: true, modelSelection: true, effortSelection: true,
  roles: ['aof-qa', 'aof-architect'],
  capabilities: catalog(runtime === 'codex' ? 'native-codex' : 'opus') });
const fixture = async fn => {
  const root = await mkdtemp(path.join(os.tmpdir(), 'aof-variants-'));
  try { return await fn(root); } finally { await rm(root, { recursive: true, force: true }); }
};
const workCli = (root, repo) => {
  const cli = path.resolve('packages/core/bin/aof.mjs');
  return (...args) => JSON.parse(execFileSync(process.execPath, [cli, 'work', ...args, '--json'], {
    cwd: repo, encoding: 'utf8', env: { ...process.env, AOF_GLOBAL_HOME: path.join(root, 'home') },
  }));
};

async function checkInstalledDelivery(repo, runtime, version) {
  const read = file => readFile(path.join(repo, file), 'utf8');
  const label = `${runtime} v${version}`;
  // Choose delivery before the scenario workflow asks for any stories or task files.
  const procedure = async (id, required) => {
    let text = await read(procedurePath(runtime, id));
    if (runtime === 'codex') {
      assert.match(text, /delivery: spec/u, label);
      assert.match(text, /procedure\.md/u, label);
      text = await read(`.agents/skills/aof-${id}/procedure.md`);
    }
    const boundary = text.indexOf('<objective>');
    assert.ok(boundary > 0, `${label} ${id} missing scenario workflow`);
    const route = text.slice(0, boundary).replace(/\s+/gu, ' ');
    for (const rule of ['delivery: spec', 'acceptance-criteria', '## Acceptance', ...required]) {
      assert.ok(route.includes(rule), `${label} ${id} delivery instructions missing ${rule}`);
    }
    return text.slice(boundary);
  };
  const refine = await procedure('refine', ['SPEC.md']);
  const build = await procedure('build', ['Build directly against SPEC.md', 'aof work start <ref>', 'Skip story breakdown', 'STATE.md', 'DECISIONS.md']);
  const verify = await procedure('verify', ['--item', '--observe', 'aof work answer', '--evidence', 'aof work status <ref> done', 'OUTCOME.md', '## Lessons']);
  assert.equal(build.includes('build-milestone.md'), version === '2', label);
  assert.match(refine, /author the task `\.feature` files/u, label);
  assert.match(build, /every `@executable` scenario is green/u, label);
  assert.match(verify, /`@manual`[\s\S]*`@uat`[\s\S]*## User sign-off[\s\S]*VERIFICATION\.md/u, label);
}

const caseOf = (name, run) => ({ name: `154/05 ${name}`, run });
const highRisk = {
  refine: [/decisions/i, /examples/i, /contracts/i, /final review|single review|consolidated review/i],
  build: [/scope/i, /tests|test gate/i, /independent review|independent reviewer|spawned reviewer/i, /bound/i],
  verify: [/evidence/i, /accept/i, /Blocker/i],
  review: [/independent/i, /rereview|re-review/i, /round/i],
  repair: [/hand.?over/i, /diagnos/i, /bound/i],
  retrospective: [/memory recall/i, /memory ingest/i, /near-miss/i, /Owner/i],
  delegate: [/primary/i, /optional|delegation/i, /runtime/i]
};

export const bundleRuntimeVariantTests = [
  ...['1', '2'].map(version => ({
    name: `build-harness/v${version} renders one project procedure with a warning before history and separate approval steps`,
    run() {
      const outputs = renderBundleOutputs(loadBundle({ config: { version } }), { runtimes });
      const claude = output(outputs, procedurePath('claude', 'build-harness')).content;
      const codex = output(outputs, procedurePath('codex', 'build-harness')).content;
      const procedure = output(outputs, '.agents/skills/aof-build-harness/procedure.md').content;
      assert.match(codex, /Read procedure.md/);
      assert.ok(claude.includes(procedure.trim()));
      assert.match(procedure, /--inventory[\s\S]+already has a harness[\s\S]+Extend[\s\S]+Review[\s\S]+Cancel[\s\S]+--sessions[\s\S]+explicit permission[\s\S]+harness evidence/);
      assert.match(procedure, /Review\*\* is strictly read-only/);
      assert.match(procedure, /attention[\s\S]+work update --dry-run[\s\S]+resume[\s\S]+ineffective[\s\S]+--sessions/);
      assert.match(procedure, /attention[\s\S]+diagnose <source> --guidance[\s\S]+assets apply --dry-run[\s\S]+--sessions/);
      for (const verb of ['inspect', 'diagnose', 'evaluate', 'propose', 'approve', 'verify', 'replay', 'compare']) {
        assert.ok(procedure.includes('aof guardrail ' + verb));
      }
      assert.match(procedure, /decision-review .*--challenge /);
      assert.match(procedure, /aof test --suggest --item <milestone> --base <revision>[\s\S]*aof test --suggest --json[\s\S]*aof test --failed --dry-run/);
      assert.match(procedure, /Before any broader run[\s\S]*every feature suite[\s\S]*separate explicit approval[\s\S]*declines/);
      assert.match(procedure, /guardrail verify.*only that file/);
      for (const runtime of ['claude', 'codex']) {
        const retrospective = output(outputs, runtime === 'codex'
          ? '.agents/skills/aof-retrospective/procedure.md'
          : procedurePath(runtime, 'retrospective')).content;
        assert.match(retrospective, /guardrail verify .*approved suite only/);
        assert.doesNotMatch(retrospective, /fresh whole-project checks/);
      }
      assert.doesNotMatch(procedure, /aof (?:harness|work) (?:init|install)|--force/);
    },
  })),
  ...['1', '2'].map(version => ({
    name: `start/v${version} coordinates in session on every runtime: a goal, the phases' own commands, no loop, and nothing signed for the operator`,
    run() {
      const outputs = renderBundleOutputs(loadBundle({ config: { version } }), { runtimes });
      const procedure = output(outputs, '.agents/skills/aof-start/procedure.md').content;
      assert.match(output(outputs, procedurePath('codex', 'start')).content, /Read procedure\.md/);
      const claude = output(outputs, procedurePath('claude', 'start')).content;
      assert.ok(claude.includes(procedure.trim()));
      const said = procedure.replace(/\s+/gu, ' ');
      assert.match(said, /From the terminal, do not run `aof work start`, `loop`, `resume`, `refine`, `build`, `verify` or `drive`/);
      assert.match(said, /Run each phase's own command, in this session/);
      assert.match(said, /through the Skill tool in Claude Code, as a slash command in OpenCode, as `\$aof-verify <ref>` in Codex/);
      assert.doesNotMatch(procedure, /\/aof:/, 'the Codex copy names no Claude command');
      assert.match(said, /`SetGoal` in Claude Code, `create_goal` in Codex/);
      assert.match(said, /Never say a goal is set when it is not/);
      assert.match(said, /has status (?:> )?done/);
      assert.match(said, /no `aof work approve` until they have said yes in this conversation, no skip flag, no `--gate-override`, no sign-off/);
      assert.match(said, /Never push/);
      // Every phase it sends the session to is one the same render installs.
      for (const phase of ['refine', 'build', 'verify', 'assess', 'review']) {
        assert.ok(said.includes('`aof:' + phase), `start runs aof:${phase}`);
        for (const runtime of runtimes) assert.ok(output(outputs, procedurePath(runtime, phase)), `${runtime} installs ${phase}`);
      }
    },
  })),
  ...['1', '2'].map(version => ({
    name: `verify/v${version} records the approval of an operator who asked for the verify, and of nobody else, on every runtime`,
    run() {
      const outputs = renderBundleOutputs(loadBundle({ config: { version } }), { runtimes });
      for (const runtime of runtimes) {
        const entry = output(outputs, procedurePath(runtime, 'verify')).content;
        const said = (runtime === 'codex' ? entry + output(outputs, '.agents/skills/aof-verify/procedure.md').content : entry).replace(/\s+/gu, ' ');
        assert.match(said, /The operator asking you to verify this item is their approval of the step before verify/, runtime);
        assert.match(said, /record it yourself, `aof work approve <ref> --as "operator, asked for verify"`/, runtime);
        assert.match(said, /approves nothing, when `AOF_RUN_ID` is set, when `--autonomous` was passed, or when another command, session or agent asked/, runtime);
        assert.match(said, /Run this command whenever the operator asks for an item to be verified/, runtime);
      }
    },
  })),
  {
    name: 'generate-goal prints one /goal line that runs start and names its end, on every runtime, and starts nothing',
    run() {
      const outputs = renderBundleOutputs(loadBundle({ config: { version: '2' } }), { runtimes });
      const procedure = output(outputs, '.agents/skills/aof-generate-goal/procedure.md').content;
      const claude = output(outputs, procedurePath('claude', 'generate-goal')).content;
      assert.ok(claude.includes(procedure.trim()));
      assert.match(output(outputs, procedurePath('codex', 'generate-goal')).content, /`\$aof-start` in place of `\/aof:start`/);
      const lines = claude.split('\n').filter(line => line.trim().startsWith('/goal '));
      assert.equal(lines.length, 1, 'the whole goal is one line');
      assert.match(lines[0], /Use \/aof:start <ref> .* status done, or .* "Waiting on you:"/);
      assert.match(claude, /set no goal, start no work, write no file/);
    },
  },
  ...['1', '2'].map(version => ({
    name: `236/00 E4–E6 Claude and Codex carry a milestone delivery override through each intake (v${version})`,
    run() {
      const outputs = renderBundleOutputs(loadBundle({ config: { version } }), { runtimes });
      const template = output(outputs, '.aof/templates/work/milestone/SPEC.md').content;
      assert.match(template, /^delivery: <delivery>$/mu);
      assert.match(template, /## Acceptance[\s\S]+## Stories/u);
      for (const runtime of runtimes) {
        const add = output(outputs, procedurePath(runtime, 'add-milestone')).content;
        const insert = output(outputs, procedurePath(runtime, 'insert-milestone')).content;
        assert.match(add, /aof work insert-milestone <slug> --resolve-delivery \[--delivery <value>\] --json/u);
        assert.match(add, /delivery: spec[\s\S]*delivery: acceptance-criteria/u);
        assert.match(add, /aof work promote <slug> --json/u);
        assert.match(insert, /aof work insert-milestone "<slug>" --at <P> \[--delivery <value>\] --json/u);
        for (const body of [add, insert]) {
          assert.match(body, /--delivery spec\|acceptance-criteria\|acd/u);
          assert.match(body, /work\.delivery/u);
          assert.match(body, /## Acceptance/u);
          assert.match(body, /## Stories/u);
        }
      }
    },
  })),
  {
    name: '236/06 updating Claude Code and Codex keeps both milestone contracts at prompt versions 1 and 2',
    run: () => fixture(async root => {
      const repo = path.join(root, 'repo');
      await mkdir(repo);
      const run = workCli(root, repo);
      run('init', '--runtime', runtimes.join(','));
      run('init-config');
      const spec = run('insert-milestone', 'export', '--at', '0').created;
      const acd = run('insert-milestone', 'access-policy', '--at', '1', '--delivery', 'acd').created;
      const configPath = path.join(repo, '.aof/aof.config.json');
      const config = JSON.parse(await readFile(configPath, 'utf8'));
      // Switch in both directions so each check exercises a real rewrite.
      for (const version of ['2', '1']) {
        await writeFile(configPath, JSON.stringify({ ...config, version }));
        run('update');
        for (const runtime of runtimes) await checkInstalledDelivery(repo, runtime, version);
        const record = item => readFile(path.resolve(repo, item.dir, 'SPEC.md'), 'utf8');
        assert.match(await record(spec), /^delivery: spec$/mu);
        assert.match(await record(acd), /^delivery: acceptance-criteria$/mu);
      }
    }),
  },
  caseOf('221 the Claude and Codex refine and build procedures consult once at named points and the parent verifies the answer', () => {
    const outputs = renderBundleOutputs(loadBundle(), { runtimes: ['codex', 'claude', 'opencode'] });
    const hits = outputs.filter(item => item.content?.includes('aof work advise'));
    assert.deepEqual(hits.map(item => portable(item.path)).sort(), [
      '.agents/skills/aof-build/procedure.md', '.agents/skills/aof-refine/procedure.md',
      '.claude/commands/aof/build.md', '.claude/commands/aof/refine.md']);
    const triggers = {
      refine: ['which story owns a requirement', 'an acceptance criterion', 'whether to park a story', 'wording that leaves the acceptance identical'],
      build: ['cannot satisfy the written contract', 'ADRs leave a design choice open', 'same check is still red after one attempted correction', 'first red with an obvious fix is corrected without one'],
    };
    const flat = text => text.replace(/\s+/gu, ' ');
    for (const hit of hits) {
      const phase = portable(hit.path).includes('refine') ? 'refine' : 'build';
      const content = flat(hit.content);
      for (const text of triggers[phase]) assert.ok(content.includes(text), `${portable(hit.path)}: ${text}`);
      for (const rule of ['--autonomous', 'one consultation per material decision', 'check the cited source', 'operator', 'UAT sign-off',
        'record the conflict', 'follow the existing amendment', 'cannot authorise an action that cannot be undone', 'exact open question',
        'reuses it for the same decision unless new evidence appears', 'never launch another advisor', 'DECISIONS.md']) {
        assert.ok(content.toLowerCase().includes(rule.toLowerCase()), `${portable(hit.path)}: ${rule}`);
      }
    }
  }),
  caseOf('221 the Claude procedures prefer the session tool and the Codex procedures never name one', () => {
    const outputs = renderBundleOutputs(loadBundle(), { runtimes: ['codex', 'claude'] });
    for (const id of ['refine', 'build']) {
      const claude = output(outputs, `.claude/commands/aof/${id}.md`).content.replace(/\s+/gu, ' ');
      for (const rule of ['Prefer a native advisor tool when this session shows one', 'attached with `/advisor`', 'never also start `aof work advise`',
        'route: "native"', 'one-shot', 'decide from the record']) assert.ok(claude.includes(rule), `claude ${id}: ${rule}`);
      const codex = output(outputs, `.agents/skills/aof-${id}/procedure.md`).content;
      assert.ok(codex.includes('route: "one-shot"') && !/native advisor tool|\/advisor/u.test(codex), `codex ${id} consults only through the verb`);
    }
  }),
  caseOf('221 OpenCode, verify and repair keep their bodies: no consult directive and no slot marker', () => {
    const outputs = renderBundleOutputs(loadBundle(), { runtimes: ['codex', 'claude', 'opencode'] });
    const bodies = outputs.filter(item => /(?:^|[/-])(?:verify|repair)(?:\.md|\/)|opencode/iu.test(portable(item.path)) || item.runtime === 'opencode');
    assert.ok(bodies.length > 0);
    for (const item of bodies) assert.ok(!/aof work advise|Consulting an advisor|slot:autonomous/u.test(item.content ?? ''), portable(item.path));
  }),
  caseOf('222/01 every installed review procedure carries the loop-owned contract and never starts a fix', () => {
    const outputs = renderBundleOutputs(loadBundle(), { runtimes: ['claude', 'codex', 'opencode'] });
    for (const name of ['.claude/commands/aof/review.md', '.opencode/commands/aof/review.md', '.agents/skills/aof-review/procedure.md']) {
      const body = output(outputs, name)?.content ?? '';
      assert.ok(body.length > 0, `${name} is rendered`);
      for (const obligation of [/<loop_owned>/u, /## REVIEW PASS/u, /\$AOF_REVIEW_RESULT/u, /Move no status/u, /Edit nothing/u,
        /never starts\s+`[$/]?aof[:-]build`/u, /aof[:-]teach/u, /locked-contract-violation/u, /"reviewRunId"/u,
        /refuses a milestone/u, /moves the story to `in-review`/u, /no status is moved/u]) assert.match(body, obligation, `${name}: ${obligation}`);
    }
    assert.match(output(outputs, '.agents/skills/aof-review/SKILL.md')?.content ?? '', /loop-owned review[\s\S]*\$AOF_REVIEW_RESULT/u);
  }),
  ...runtimes.map(runtime => caseOf(`156 advisory graph launch failures remain non-blocking in rendered ${runtime} procedures`, () => {
    const outputs = renderBundleOutputs(loadBundle(), { runtimes: [runtime] });
    const paths = runtime === 'codex'
      ? ['.agents/skills/aof-refine/procedure.md', '.agents/skills/aof-review/procedure.md', '.codex/agents/aof-architect.toml']
      : ['.claude/commands/aof/refine.md', '.claude/commands/aof/review.md', '.claude/agents/aof-architect.md'];
    for (const file of paths) {
      const body = output(outputs, file)?.content;
      assert.ok(body, file);
      assert.match(body, /graphify-spawn-failed.*graphify-timeout/);
      assert.match(body, /sandbox permission failure[^\n]*EPERM/);
      assert.match(body, /Record the unavailable graph and reason/);
      assert.match(body, /Do not request elevated access/);
      assert.match(body, /outside the[\s\S]{0,20}sandbox just to obtain this advisory graph/);
    }
  })),
  caseOf('00 E2 common → bundled variant → project override stays runtime-local', () => {
    const source = command('helper', 'common contract', { runtimeVariants: {
      claude: { body: 'bundled Claude body' }, codex: { body: 'native Codex contract' }
    } });
    const original = structuredClone(source);
    const outputs = renderBundleOutputsWithConfig(bundle([source]), { resources: [
      { id: 'helper', kind: 'command', overrides: { claude: { body: 'project final' } } }
    ] }, { runtimes });
    assert.match(output(outputs, procedurePath('claude', 'helper')).content, /project final/u);
    assert.doesNotMatch(output(outputs, procedurePath('claude', 'helper')).content, /native Codex/u);
    assert.match(output(outputs, procedurePath('codex', 'helper')).content, /native Codex contract/u);
    assert.doesNotMatch(output(outputs, procedurePath('codex', 'helper')).content, /project final|bundled Claude/u);
    assert.deepEqual(source, original, 'resolution must not mutate authored common data');
  }),
  ...[
    ['another procedure', '{{procedures.helper}}', '.claude/commands/aof/helper.md', '.agents/skills/aof-helper/SKILL.md'],
    ['a reviewer role', '{{roles.reviewer}}', '.claude/agents/reviewer.md', '.codex/agents/reviewer.toml'],
    ['a supporting reference', '{{references.contract}}', '.claude/aof/workflows/contract.md', '.codex/aof/workflows/contract.md'],
    ['an attached skill file', '{{files.note.md}}', '.claude/commands/aof/note.md', 'note.md']
  ].map(([target, placeholder, claude, codex]) => caseOf(`00 typed reference row: ${target}`, () => {
    const loaded = bundle([
      command('caller', `Read ${placeholder}`, { runtimeVariants: { claude: {}, codex: {} },
        associatedFiles: [{ path: 'note.md', content: 'attached evidence' }] }),
      command('helper', 'helper'), { kind: 'agent', id: 'reviewer', body: 'review only', runtimes }
    ]);
    loaded.workflows = [{ id: 'contract', body: 'support contract', runtimes }];
    const outputs = renderBundleOutputs(loaded, { runtimes });
    for (const [runtime, expected] of [['claude', claude], ['codex', codex]]) {
      const entry = output(outputs, procedurePath(runtime, 'caller'));
      assert.ok(entry.content.includes(expected), `${runtime} names the actual target ${expected}`);
      const native = target === 'an attached skill file' && runtime === 'codex'
        ? portable(path.join(path.dirname(entry.path), expected)) : expected;
      assert.ok(output(outputs, native), `referenced target is actually in the plan: ${native}`);
      assert.doesNotMatch(entry.content, /\{\{/u);
    }
  })),
  caseOf('00 missing file/section/runtime and conflicting target refuse before installation', async () => {
    const descriptor = readDescriptor();
    for (const variant of [{ file: 'variants/codex/missing.md' }, { file: 'variants/codex/workflow.md', section: 'missing' }]) {
      const bad = structuredClone(descriptor);
      const refine = bad.members.find(item => item.id === 'refine');
      refine.variants.codex = variant;
      assert.throws(() => loadBundle({ descriptor: bad }), /refine \(codex\)/u);
    }
    const absent = command('missing', 'common', { runtimeVariants: { claude: {} } });
    assert.throws(() => renderBundleOutputs(bundle([absent]), { runtimes }), /missing.*codex/u);
    assert.throws(() => renderBundleOutputs(bundle([command('collision', 'one'), command('collision', 'two')]), { runtimes }), /collision.*claude/u);
    await fixture(async root => {
      await assert.rejects(() => synthesizeBundleConfig(bundle([absent]), { runtimes, targetDir: root }), /missing.*codex/u);
      await assert.rejects(() => synthesizeBundleConfig(bundle([command('collision', 'one'), command('collision', 'two')]), { runtimes, targetDir: root }), /claude[\s\S]*collision/u);
      await assert.rejects(() => readFile(path.join(root, '.agents/skills/aof-missing/SKILL.md')), /ENOENT/u);
    });
  }),
  caseOf('01 E1 refine entry and its own declared references give native invocation/question handling', () => {
    const outputs = renderBundleOutputs(loadBundle(), { runtimes: ['codex'] });
    const entry = output(outputs, procedurePath('codex', 'refine'));
    const procedure = output(outputs, '.agents/skills/aof-refine/procedure.md');
    const contract = output(outputs, '.codex/aof/workflows/workflow-contract.md');
    for (const item of [entry, procedure, contract]) {
      assert.ok(item, 'every declared supporting document is rendered');
      assert.doesNotMatch(item.content, /\/aof:|(?<!\w)\/effort|AskUserQuestion|SlashCommand/u);
    }
    assert.match(entry.content, /\$aof-refine/u);
    assert.match(entry.content, /Arguments:.*--solo \| --orchestrated/u);
    assert.match(entry.content, /native question tool/u);
    assert.match(entry.content, /Required answers remain pending/u);
    // 192/ADR-005 — the map is discovery's prose: the canonical render (every practice off) holds none
    // of it, and a render with `work.examples.enabled` on holds it where it stood.
    assert.doesNotMatch(procedure.content, /example map|example-map/u, 'the canonical render holds no example map');
    const discovery = output(renderBundleOutputs(loadBundle({ config: { work: { examples: { enabled: true } } } }), { runtimes: ['codex'] }), '.agents/skills/aof-refine/procedure.md');
    assert.match(discovery.content, /example map|example-map/u, 'a render with discovery on holds the example map');
    assert.match(entry.content + procedure.content + contract.content, /scope[\s\S]*ownership[\s\S]*review/is);
  }),
  caseOf('refinement questions and UAT sign-off retain their owners in installed Codex instructions', () => {
    const rendered = renderBundleOutputs(loadBundle(), { runtimes: ['codex'] });
    const skill = (name, file) => output(rendered, `.agents/skills/aof-${name}/${file}.md`).content;
    assert.match(skill('refine', 'SKILL'), /--all[\s\S]*every unblocked story contract/);
    assert.match(skill('refine', 'procedure'), /Never use `--outcome failed` to park a question/);
    assert.match(skill('add-task', 'SKILL'), /name the judgment and its reviewer/);
    const verify = skill('verify', 'procedure');
    assert.match(verify, /operator\.role[\s\S]*operator\.expertise[\s\S]*aof project show --json/);
    assert.match(skill('verify', 'SKILL'), /domain marked `new`[\s\S]*research[\s\S]*recommend a choice/);
    assert.match(verify, /owns product calls can accept[\s\S]*expertise is `new`/);
    assert.match(verify, /primary source[\s\S]*Cite the source[\s\S]*recommendation[\s\S]*concrete product question/);
    assert.match(verify, /specialist attestation when the acceptance criterion[\s\S]*sign-off pending/);
    assert.doesNotMatch(verify, /prompt the user\*\* to perform each/);
  }),
  // 229/05 task 03: the prompts' re-entry step runs `aof work run-retry` to list, `aof work run-retry <ref>` to re-enter.
  ...[
    ['build phase\'s command', 'build', 'claude'], ['build phase\'s command', 'build', 'codex'],
    ['repair command', 'repair', 'claude'], ['manual command', 'manual', 'claude'], ['teach command', 'teach', 'claude']
  ].map(([label, id, runtime]) => ({
    name: `229/05 task03 outline · the prompts' re-entry step uses run-retry · ${label} for ${runtime}`,
    run: () => {
      const outputs = renderBundleOutputs(loadBundle(), { runtimes: [runtime] });
      const entry = runtime === 'codex' ? output(outputs, `.agents/skills/aof-${id}/procedure.md`) : output(outputs, procedurePath(runtime, id));
      assert.ok(entry, `${runtime}:${id} is rendered`);
      const text = entry.content;
      if (id === 'build') {
        assert.match(text, /before anything else, run `aof work run-retry`/u, 'the re-entry step lists with run-retry');
        assert.match(text, /resume its lineage with `aof work run-retry <ref>`/u, 'the re-entry step re-enters with run-retry <ref>');
      } else if (id === 'repair') {
        assert.match(text, /reclaimed by `aof work run-retry <ref>`/u, 'repair re-enters a stale run with run-retry <ref>');
      } else {
        assert.match(text, /never runs\s+`aof work run-retry`/u, `${id} names run-retry as the re-entry sweep it never walks`);
      }
      assert.doesNotMatch(text, /aof work resume <ref>/u, `${runtime}:${id} never names aof work resume <ref> for a run lineage`);
      assert.doesNotMatch(text, /aof work resume`(?! the moment)/u, `${runtime}:${id} never names bare aof work resume for the run sweep`);
    }
  })),
  ...Object.entries(highRisk).map(([id, obligations]) => caseOf(`01 high-risk row: ${id}`, () => {
    const outputs = renderBundleOutputs(loadBundle(), { runtimes });
    for (const runtime of runtimes) {
      const entry = output(outputs, procedurePath(runtime, id));
      assert.ok(entry);
      const own = runtime === 'codex' ? output(outputs, `.agents/skills/aof-${id}/procedure.md`) : null;
      const contract = runtime === 'codex' ? output(outputs, '.codex/aof/workflows/workflow-contract.md') : null;
      if (runtime === 'codex') assert.ok(own && contract, 'entry has only its own procedure and shared contract');
      // Claude's review explicitly declares build's related ladder as its supporting source.
      const related = runtime === 'claude' && id === 'review' ? output(outputs, procedurePath(runtime, 'build')).content : '';
      const context = [entry.content, own?.content, contract?.content, related].filter(Boolean).join('\n');
      for (const obligation of obligations) assert.match(context, obligation, `${runtime}:${id} obligation ${obligation}`);
      if (runtime === 'codex') {
        assert.ok(entry.content.includes('Read procedure.md'));
        assert.doesNotMatch(own.content, /\.codex\/skills\/|\.claude\/commands\/|\/aof:|(?<!\w)\/effort/u);
      }
    }
  })),
  caseOf('01 full shipped prompt audit covers every descriptor role/procedure/skill honestly', async () => {
    // The LIVING audit (163): sign-off never reads a past item's record, so a member added after 154
    // is audited in wiki/prompt-audit.md by the change that ships it.
    const audit = await readFile('wiki/prompt-audit.md', 'utf8');
    const members = readDescriptor().members.filter(item => ['agent', 'command', 'skill'].includes(item.kind));
    assert.equal(members.length, 53); // command:generate-goal prints the goal line that runs start. command:start coordinates an item in one session. 240 adds command:build-harness. // 229/07 removes command:autonomous; 198/01 adds command:design-system (Claude Code only); PR #13 adds command:diagram-review; 168 adds the prototype command; 169/01 moves aof-prd to the Hyperagent integration's assets; 179/00 adds command:manual; 179/02 adds command:teach (Claude Code only); 190/04 adds command:map-tests
    for (const member of members) {
      const row = audit.split('\n').filter(line => line.startsWith(`| ${member.kind}:${member.id} |`));
      assert.equal(row.length, 1, `exactly one decision for ${member.id}`);
      assert.match(row[0], /\| (keep|adapt|extract) \|/u);
      assert.equal(row[0].split('|').length, 9, 'decision, reason, tools, permissions, context and files are recorded');
    }
    assert.match(audit, /NOT correctness/u);
    assert.match(audit, /later repeated behavioral evaluations/u);
  }),
  ...['claude', 'codex'].flatMap(primary => ['off', 'on'].map(delegation => caseOf(`02 primary ${primary}; delegation ${delegation}`, async () => {
    const calls = [];
    const profiles = Object.fromEntries(runtimes.map(runtime => [runtime, provider(runtime, async request => { calls.push(request); return request.runtime; })]));
    const launch = createWorkflowRoleLauncher({ work: { agents: { delegation } } }, { profiles, bound: 2 });
    assert.equal(await launch({ primary, role: 'aof-qa' }), primary);
    assert.equal(calls.length, 1);
    const other = primary === 'claude' ? 'codex' : 'claude';
    await assert.rejects(() => launch({ primary, role: 'aof-qa', crossRuntime: other }), /separate request/u);
    if (delegation === 'on') assert.equal(await launch({ primary, role: 'aof-qa', crossRuntime: other, delegationRequested: true }), other);
    else await assert.rejects(() => launch({ primary, role: 'aof-qa', crossRuntime: other, delegationRequested: true }), /enabled delegation/u);
    assert.equal(calls[0].runtime, primary, 'toggle never changes a native role target');
  }))),
  caseOf('02 missing independent capability refuses before launch or independent-review claim', async () => {
    let calls = 0;
    const profile = provider('codex', async () => { calls += 1; });
    profile.independentRoles = false;
    const launch = createWorkflowRoleLauncher({}, { profiles: { codex: profile }, bound: 1 });
    await assert.rejects(() => launch({ primary: 'codex', role: 'aof-qa' }), error => error.code === 'native-role-capability-unavailable' && /self-review is not independent/u.test(error.message));
    assert.equal(calls, 0);
    profile.independentRoles = true; profile.roles = ['aof-architect'];
    await assert.rejects(() => launch({ primary: 'codex', role: 'aof-qa' }), error => error.code === 'native-role-capability-unavailable');
    assert.equal(calls, 0, 'a launcher unable to supply this configured role is also refused');
  }),
  caseOf('02 a Claude role retains its bundled default independently of the primary session model', async () => {
    const profile = provider('claude', async request => request);
    profile.roles.push('aof-researcher');
    profile.capabilities.models.push({ id: 'sonnet', model: 'sonnet', supportedReasoningEfforts: ['high', 'xhigh'] });
    const launch = createWorkflowRoleLauncher({}, { profiles: { claude: profile }, bound: 1 });
    const actual = await launch({ primary: 'claude', role: 'aof-researcher' });
    assert.equal(actual.model, 'sonnet'); assert.equal(actual.modelSource, 'bundle-role-default');
  }),
  caseOf('02 selected native model/effort reach the role or refuse explicitly', async () => {
    const config = { work: { agents: { runtimes: { codex: { models: { 'aof-qa': 'native-codex', 'aof-architect': 'native-codex' }, effort: { 'aof-qa': 'xhigh' } } } } } };
    const profile = provider('codex', async request => request);
    const launch = createWorkflowRoleLauncher(config, { profiles: { codex: profile }, bound: 1 });
    const actual = await launch({ primary: 'codex', role: 'aof-qa' });
    assert.equal(actual.model, 'native-codex'); assert.equal(actual.effort, 'xhigh');
    profile.effortSelection = false;
    await assert.rejects(() => launch({ primary: 'codex', role: 'aof-qa' }), error => error.code === 'native-role-setting-unsupported');
    profile.effortSelection = true;
    config.work.agents.runtimes.codex.models['aof-qa'] = 'opus';
    await assert.rejects(() => launch({ primary: 'codex', role: 'aof-qa' }), error => error.code === 'unsupported-model');
  }),
  caseOf('02 dispatch concurrency and configured rereview clamp remain bounded', async () => {
    const releases = [];
    const profile = provider('codex', () => new Promise(resolve => releases.push(resolve)));
    const launch = createWorkflowRoleLauncher({ work: { loop: { reviewRounds: 99 } } }, { profiles: { codex: profile }, bound: 2 });
    const first = launch({ primary: 'codex', role: 'aof-qa', reviewRound: 3 });
    const second = launch({ primary: 'codex', role: 'aof-architect' });
    await assert.rejects(() => launch({ primary: 'codex', role: 'aof-qa' }), error => error.code === 'role-concurrency-bound');
    await assert.rejects(() => launch({ primary: 'codex', role: 'aof-qa', reviewRound: 4 }), error => error.code === 'role-review-bound');
    assert.equal(releases.length, 2); for (const release of releases) release('finished');
    await Promise.all([first, second]);
    profile.launch = async () => 'after release';
    assert.equal(await launch({ primary: 'codex', role: 'aof-qa' }), 'after release');
    assert.throws(() => createWorkflowRoleLauncher({}, { profiles: {}, bound: 0 }), /resolved dispatch bound/u);
  }),
  caseOf('02 runtime-scoped role rendering preserves assistant model/effort isolation', () => {
    const config = { work: { agents: { models: { 'aof-qa': 'sonnet' }, runtimes: { codex: {
      models: { 'aof-qa': 'native-codex' }, effort: { 'aof-qa': 'xhigh' }
    } } } } };
    const outputs = renderBundleOutputsWithConfig(loadBundle(), config, { runtimes: [...runtimes, 'opencode'] });
    assert.match(output(outputs, '.codex/agents/aof-qa.toml').content, /model = "native-codex"[\s\S]*model_reasoning_effort = "xhigh"/u);
    assert.match(output(outputs, '.claude/agents/aof-qa.md').content, /model: sonnet/u);
    assert.doesNotMatch(output(outputs, '.opencode/agents/aof-qa.md').content, /^model:/mu, 'OpenCode retains its established unpinned model projection');
    assert.doesNotMatch(output(outputs, '.claude/agents/aof-qa.md').content, /native-codex/u);
  }),
  caseOf('00 real init/update installs native references and honours the final project override', () => fixture(async root => {
    const repo = path.join(root, 'repo'); await mkdir(path.join(repo, '.aof'), { recursive: true });
    const config = { name: 'variants', resources: [{ id: 'refine', kind: 'command', overrides: { claude: { body: 'operator final refine' } } }] };
    config.resources[0].overrides.claude = 'claude-refine-override.json';
    await writeFile(path.join(repo, '.aof/claude-refine-override.json'), JSON.stringify({ body: 'operator final refine' }));
    await writeFile(path.join(repo, '.aof/aof.config.json'), JSON.stringify(config));
    const run = workCli(root, repo);
    run('init', '--runtime', 'claude,codex');
    assert.match(await readFile(path.join(repo, '.claude/commands/aof/refine.md'), 'utf8'), /operator final refine/u);
    const skill = await readFile(path.join(repo, '.agents/skills/aof-refine/SKILL.md'), 'utf8');
    assert.match(skill, /Read procedure.md/u); assert.doesNotMatch(skill, /operator final refine/u);
    await readFile(path.join(repo, '.agents/skills/aof-refine/procedure.md'));
    await readFile(path.join(repo, '.codex/aof/workflows/workflow-contract.md'));
    const update = run('update', '--dry-run');
    assert.equal(update.actions.filter(item => item.runtime === 'codex').every(item => item.action === 'skip'), true);
  }))
];
