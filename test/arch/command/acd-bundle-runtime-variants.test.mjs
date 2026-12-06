import assert from 'node:assert/strict';
import path from 'node:path';
import { loadBundle, renderBundleOutputs } from '../../../packages/core/src/work/bundle.mjs';

const portable = value => value.replaceAll('\\', '/');
// FF-15405 examines the actual native render plan, not descriptor id matching:
// command identity changes to skill identity across the adapter (71/R4).
export function variantPlanFindings(outputs) {
  const paths = new Set(outputs.map(output => portable(output.path)));
  const findings = [];
  for (const output of outputs.filter(output => output.runtime === 'codex')) {
    const content = output.content;
    const location = portable(output.path);
    const who = `${output.resource.kind}:${output.resource.id} (codex) at ${location}`;
    if (/\{\{\s*(procedures|roles|references|files)\./u.test(content)) findings.push(`${who}: unresolved typed reference`);
    // A quoted slash command passed as the interactive Claude child's sole argument is
    // addressed to that child. All surrounding prose still targets the Codex operator.
    const nativeText = location === '.agents/skills/aof-design-system/SKILL.md'
      ? content.replace(/^ *claude (["'])\/aof:design-system (?:mocks \d+|extract(?: "[^"\n]+"| [\w.-]+)*)\1 *$/gmu, '')
      : content;
    if (/\/aof:|(?<!\w)\/effort|\.codex\/skills\//u.test(nativeText)) findings.push(`${who}: non-native instruction target`);
    if (content.includes('Read procedure.md')) {
      const target = portable(path.join(path.dirname(location), 'procedure.md'));
      if (!paths.has(target)) findings.push(`${who}: missing declared procedure ${target}`);
    }
    for (const match of content.matchAll(/\.codex\/aof\/workflows\/[a-z-]+\.md/gu)) {
      if (!paths.has(match[0])) findings.push(`${who}: missing declared reference ${match[0]}`);
    }
  }
  return findings;
}

// FF-22102 · 221/ADR-003. The consult procedure is installed in the Claude and Codex refine and continue
// procedures and in no other rendered output; AOF never renders a native advisor into a Claude settings file.
const CONSULT_HOMES = ['.claude/commands/aof/refine.md', '.claude/commands/aof/continue.md', '.agents/skills/aof-refine/procedure.md', '.agents/skills/aof-continue/procedure.md'];
export function consultFindings(outputs) {
  const findings = [];
  for (const output of outputs) {
    const location = portable(output.path);
    const content = output.content ?? '';
    const carries = /aof work advise|Consulting an advisor/u.test(content);
    if (carries && !CONSULT_HOMES.includes(location)) findings.push(`${location}: carries a consult directive`);
    if (/(?:^|\/)settings(?:\.local)?\.json$/u.test(location) && /advisorModel/u.test(content)) findings.push(`${location}: attaches a native advisor`);
  }
  for (const home of CONSULT_HOMES) {
    const output = outputs.find(item => portable(item.path) === home);
    if (!output) findings.push(`${home}: is not rendered`);
    else if (!/aof work advise/u.test(output.content) || !/Consulting an advisor/u.test(output.content)) findings.push(`${home}: lacks the consult directive`);
  }
  return findings;
}

export const archTests = [
  { name: 'FF-15405 native bundle references resolve after adapter mapping and exist in its real plan', run() {
    const outputs = renderBundleOutputs(loadBundle(), { runtimes: ['claude', 'codex'] });
    assert.deepEqual(variantPlanFindings(outputs), []);
    const enabled = loadBundle({ config: { work: { ui: { designSystem: { enabled: true, name: 'Inventory', mode: 'reference' } } } } });
    assert.deepEqual(variantPlanFindings(renderBundleOutputs(enabled, { runtimes: ['codex'] })), []);
    assert.ok(outputs.some(output => output.path.replaceAll('\\', '/') === '.agents/skills/aof-refine/procedure.md'), 'non-empty native procedure witness');
  } },
  { name: 'FF-15405 negative control: missing mapped attachment, unresolved role and Claude invocation are detected', run() {
    const outputs = renderBundleOutputs(loadBundle(), { runtimes: ['claude', 'codex'] });
    const removed = outputs.filter(output => portable(output.path) !== '.agents/skills/aof-refine/procedure.md');
    assert.ok(variantPlanFindings(removed).some(finding => /aof-refine.*missing declared procedure/u.test(finding)));
    const planted = outputs.map(output => portable(output.path) === '.agents/skills/aof-refine/SKILL.md'
      ? { ...output, content: output.content + '\n{{roles.missing}} /aof:refine /effort high\n' } : output);
    const skill = outputs.find(output => portable(output.path) === '.agents/skills/aof-design-system/SKILL.md');
    for (const instruction of ['/aof:design-system mocks 12', 'claude -p "/aof:design-system mocks 12"', 'claude "/aof:design-system mocks 12" && /aof:refine']) {
      assert.ok(variantPlanFindings([{ ...skill, content: instruction }]).some(finding => finding.endsWith('non-native instruction target')));
    }
    const findings = variantPlanFindings(planted);
    assert.ok(findings.some(finding => /unresolved typed reference/u.test(finding)));
    assert.ok(findings.some(finding => /non-native instruction target/u.test(finding)));
  } },
  { name: 'FF-22102 only the Claude and Codex refine and continue procedures carry the consult directive; OpenCode, verify, repair and the Claude settings carry none', run() {
    const outputs = renderBundleOutputs(loadBundle(), { runtimes: ['claude', 'codex', 'opencode'] });
    assert.deepEqual(consultFindings(outputs), []);
    for (const id of ['refine', 'continue']) {
      const opencode = outputs.find(output => output.runtime === 'opencode' && portable(output.path).endsWith(`/${id}.md`));
      assert.ok(opencode, `OpenCode renders ${id} (non-vacuity)`);
      assert.ok(!/aof work advise|Consulting an advisor|\/advisor|slot:/u.test(opencode.content), `OpenCode ${id} keeps its existing body`);
    }
    for (const id of ['verify', 'repair']) {
      for (const home of [`.claude/commands/aof/${id}.md`, `.agents/skills/aof-${id}/procedure.md`, `.agents/skills/aof-${id}/SKILL.md`]) {
        const output = outputs.find(item => portable(item.path) === home);
        if (output) assert.ok(!/aof work advise/u.test(output.content), `${home} carries no consult directive`);
      }
    }
  } },
  { name: 'FF-22102 negative control: a consult directive in OpenCode or verify, a missing home and a rendered advisorModel are each detected, and the clean render restores', run() {
    const outputs = renderBundleOutputs(loadBundle(), { runtimes: ['claude', 'codex', 'opencode'] });
    const opencode = outputs.find(output => output.runtime === 'opencode' && portable(output.path).endsWith('/refine.md'));
    const planted = outputs.map(output => output === opencode ? { ...output, content: output.content + '\nRun aof work advise --show --json.\n' } : output);
    assert.ok(consultFindings(planted).some(finding => /carries a consult directive/u.test(finding)));
    const withoutHome = outputs.filter(output => portable(output.path) !== '.claude/commands/aof/continue.md');
    assert.ok(consultFindings(withoutHome).some(finding => /continue\.md: is not rendered/u.test(finding)));
    const stripped = outputs.map(output => portable(output.path) === '.agents/skills/aof-continue/procedure.md' ? { ...output, content: output.content.replaceAll('aof work advise', 'aof work x') } : output);
    assert.ok(consultFindings(stripped).some(finding => /lacks the consult directive/u.test(finding)));
    const settings = [...outputs, { path: '.claude/settings.json', content: '{"advisorModel":"opus"}' }];
    assert.ok(consultFindings(settings).some(finding => /attaches a native advisor/u.test(finding)));
    assert.deepEqual(consultFindings(outputs), [], 'restored');
  } }
];
