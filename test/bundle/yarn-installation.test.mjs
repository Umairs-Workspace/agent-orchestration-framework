import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync, rmSync, readFileSync, symlinkSync, realpathSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { auditSupplyChain } from '../../scripts/supply-chain-audit.mjs';
import { readYarnPackages, productionDependencyDirs } from '../../scripts/dependency-inventory.mjs';
import { familyPurity, importSpecifiers, classifySpecifier, computedDynamicImports } from '../support/module-family.mjs';

const root = fileURLToPath(new URL('../../', import.meta.url));
function write(dir, file, body) {
  mkdirSync(path.dirname(path.join(dir, file)), { recursive: true });
  writeFileSync(path.join(dir, file), typeof body === 'string' ? body : JSON.stringify(body));
}
async function fixture(run) {
  // realpath: macOS's tmpdir is a symlink, and the inventory reports canonical paths.
  const dir = realpathSync(mkdtempSync(path.join(os.tmpdir(), 'aof-yarn-')));
  try {
    write(dir, '.yarnrc.yml', 'enableScripts: false\nnpmRegistryServer: "https://registry.npmjs.org"\n');
    write(dir, 'package.json', { name: 'fixture', version: '1.0.0' });
    write(dir, 'yarn.lock', '__metadata:\n  version: 8\n"fixture@workspace:.":\n  version: 1.0.0\n  resolution: "fixture@workspace:."\n');
    return await run(dir);
  } finally { rmSync(dir, { recursive: true, force: true }); }
}
function locked(dir, name, version) {
  write(dir, 'yarn.lock', readFileSync(path.join(dir, 'yarn.lock'), 'utf8') +
    `"${name}@npm:${version}":\n  version: ${version}\n  resolution: "${name}@npm:${version}"\n`);
}

export const yarnInstallationTests = [
  { name: 'yarn-installation/extracted kernels cannot import core, legacy source, providers or sibling internals', run: async () => {
    for (const leaf of ['identity', 'lifecycle', 'feature-parse', 'digest']) {
      const pure = await familyPurity(root, 'packages/work/src/' + leaf + '.mjs');
      assert.equal(pure.scanned, 1, leaf + ': the pure source is present');
      assert.deepEqual(pure.violations, [], leaf + ': cannot acquire an impure dependency');
      assert.deepEqual(pure.computed, [], leaf + ': cannot hide a computed dependency');
    }
    const dependencyRules = readFileSync(path.join(root, 'packages/work/src/dependencies.mjs'), 'utf8');
    assert.deepEqual(importSpecifiers(dependencyRules).map(entry => entry.specifier), ['./identity.mjs'],
      'dependency rules use only the zero-import identity grammar');
    assert.deepEqual(computedDynamicImports(dependencyRules), [], 'dependency rules cannot hide an impure import');
    for (const name of ['contracts', 'effects', 'foundation', 'work', 'work-graph', 'work-loop', 'agent-gateway', 'agent-gateway-client', 'execution', 'mesh', 'integration-notion', 'messaging', 'cloud', 'knowledge', 'server', 'specification-by-example', 'learning', 'diagrams']) {
      const report = await familyPurity(root, `packages/${name}/src`);
      assert.ok(report.scanned > 0 && report.bytesRead > 0, `${name}: runtime source was scanned`);
      // Plan 01 keeps domain I/O in its owner; these are exact file-level ports, never package-wide permissions.
      const nativePorts = name === 'effects' ? {
        'journal-open.mjs': ['node:path', 'node:fs/promises', 'node:crypto'],
      } : name === 'diagrams' ? {
        // @aof/diagrams: the diagram verbs, layout, generator adapter and doctor lane, moved out of @aof/work and
        // core as one package. The lane's directory reader is injected by core; the commands keep the exact
        // file-level ports they carried in @aof/work.
        // The layout reads an ADR's brief through foundation's one HTML-comment stripper (main's markdown leaf,
        // reached at the merge of main into PR #13; FF-17001's expectation lists the same dependency).
        // 229/01: the plan subject's folder and file names come from the plan's one home.
        'layout.mjs': ['@aof/contracts/error', '@aof/work/declared-id', '@aof/foundation/markdown', '@aof/contracts/work-plan'],
        // 170/ADR-010: the aof Mermaid profile and the scene's projection into it are import-free (the
        // projection imports only the profile), so the server and the browser editor run the same rules.
        'mermaid-profile.mjs': [],
        'scene-view.mjs': [],
        'generator-diagram-design.mjs': ['node:fs', 'node:path', '@aof/contracts/error'],
        'doctor-lane.mjs': ['node:path', '@aof/work/lifecycle'],
        // 229/01: the plan subject writes nothing and reads the plan through the store core injects.
        'commands/plan.mjs': ['node:fs', 'node:fs/promises', 'node:os', 'node:path', '@aof/contracts/error', '@aof/contracts/work-plan'],
        'commands/export.mjs': ['node:fs/promises', 'node:path', '@aof/contracts/error'],
        'commands/file.mjs': ['node:fs/promises', 'node:path', '@aof/contracts/error'],
        'commands/scene.mjs': ['node:fs/promises', 'node:fs', 'node:crypto', 'node:path', '@aof/contracts/error'],
        // the opt-out seam's read: pure over the injected one reader of work.diagrams.
        'commands/capability.mjs': [],
      } : name === 'learning' ? {
        // 179/ADR-004: the practice's mode descriptor is import-free; @aof/work imports nothing back (FF-17902).
        'mode.mjs': [],
      } : name === 'specification-by-example' ? {
        // 135/ADR-001: the practice imports @aof/work's lifecycle and @aof/contracts' error, and reads only the story's own map;
        // 135/04 (ADR-004): the lane parses task features through @aof/work's one feature parser, and the door reads the story's own tasks/.
        'map.mjs': [],
        'answers.mjs': ['node:path'],
        'doctor-lane.mjs': ['node:path', '@aof/work/lifecycle', '@aof/work/feature-parse', '@aof/contracts/decision-record'],
        'story-probe.mjs': ['node:path', '@aof/contracts/decision-record'],
        'build-door.mjs': ['node:path', 'node:fs/promises', '@aof/contracts/error'],
      } : name === 'server' ? {
        'commands/work-ui.mjs': ['node:path'],
        'static-serve.mjs': ['node:path'],
        'board-ui.mjs': ['node:path'],
        'board-serve.mjs': ['node:fs', 'node:path'],
        'setup-ui.mjs': ['node:http', 'node:fs/promises', 'node:path'],
        'terminal-ws.mjs': ['@aof/agent-gateway/pty', 'ws'],
      } : name === 'knowledge' ? {
        'import/source.mjs': ['node:fs', 'node:child_process', '@aof/foundation/git-args'],
        'import/store.mjs': ['node:path', 'node:fs', 'node:fs/promises'],
        'import/recovery.mjs': ['node:path', 'node:fs', 'node:fs/promises', 'node:child_process', '@aof/work/lifecycle', '@aof/work/declared-id', '@aof/foundation/markdown'],
        'import/materialize.mjs': ['node:path', 'node:fs', 'node:fs/promises'],
        'commands/import-milestone.mjs': ['node:path', '@aof/contracts/error'],
        'graph-normalize.mjs': ['node:path', 'node:fs'],
        'graphify.mjs': ['node:child_process', 'node:fs', 'node:path'],
        // 153/02-03: recurrence reads the canonical Recurs form and status reads the shared accounting.
        'memory.mjs': ['@aof/contracts/error', '@aof/work/memory-vocabulary', '@aof/work/memory-accounting'],
        // 154/09: the pure extractor catalog; 180/ADR-004: its setting is read, and refused, by the memory node.
        'graphify-backends.mjs': [],
        // 180/ADR-001: the memory node's one reader is pure configuration — the coded error and the
        // port's corpus vocabulary (relative), and no index, backend or transport (FF-18001).
        'memory-config.mjs': ['@aof/contracts/error'],
        // 179/ADR-001: the knowledge-engine port is a pure router; it imports no backend, config or fs.
        'engine.mjs': [],
        // 179/ADR-002: the graphify code backend checks the artifact and raises the build's coded errors.
        'graphify-code-backend.mjs': ['node:path', '@aof/contracts/error'],
        'graphify-code-relations.mjs': ['node:fs'],
        'memory/local-retrieval.mjs': ['@aof/work/ref-scope', '@aof/work/memory-vocabulary'],
        // 201/ADR-005 §1: the recall pick's promoted-lesson filter reads a lesson's promotion pointers
        // from the vocabulary's one home; the leaf imports nothing else.
        'memory/recall-pick.mjs': ['@aof/work/memory-vocabulary'],
        // 148/ADR-001: the lesson grammar and its vocabulary have one home, in @aof/work.
        // 178/ADR-002 (178/F-01): `origin:` is read from the item's record doc through work's one frontmatter
        // parser, and the record doc and the archive root are named by work's identity home.
        'memory/local-indexing.mjs': ['node:path', 'node:fs', 'node:fs/promises', '@aof/work/declared-id', '@aof/work/memory-vocabulary', '@aof/work/ref-scope', '@aof/work/records', '@aof/work/memory-accounting', '@aof/work/identity', '@aof/foundation/fs', '@aof/foundation/markdown', '@aof/foundation/text'],
        // 157/ADR-001: the episodic leaf reads its register through the declared-id home; its
        // run, snapshot and feedback readers are injected, never imported.
        'memory/episodic-indexing.mjs': ['node:path', 'node:fs/promises', '@aof/work/declared-id', '@aof/contracts/legacy-run-values'],
        // 159/ADR-001: the auto-memory leaf reads the selected project's memory folder; its resolver and reporter are injected.
        // 180/ADR-002: its source list is the `operator` corpus, read and refused by the memory node.
        'memory/claude-auto-memory.mjs': ['node:path', 'node:fs/promises'],
        'memory/local-backend.mjs': ['node:fs/promises', 'node:fs'],
        'memory/graphify-backend.mjs': ['node:path', 'node:fs', 'node:fs/promises', '@aof/foundation/fs'],
        'commands/shared.mjs': ['node:path'],
        // 179/ADR-002: graph:impact asks the port's `relations`; it reads no artifact.
        'commands/graph-impact.mjs': ['@aof/contracts/error'],
        // 179/ADR-002: graph:build is a face over the port's `ingest("code")`; the build body moved out.
        'commands/graph-build.mjs': ['node:path'],
        'commands/graph-query.mjs': ['node:fs', '@aof/contracts/error'],
        'commands/graph-triage.mjs': ['node:fs', '@aof/contracts/error'],
        'commands/graph-serve.mjs': ['@aof/contracts/error'],
        // 166: the graph carry — one bundle module (gzip + sha256, no archive dependency) and its
        // two verbs; git and the graphify probe arrive injected.
        // 174: the bundle leaf also owns the staged swap fetch and import share, so it raises their
        // coded refusals.
        'graph-bundle.mjs': ['node:crypto', 'node:zlib', 'node:fs', 'node:path', '@aof/contracts/error'],
        'commands/graph-export.mjs': ['node:fs', 'node:path', '@aof/contracts/error'],
        'commands/graph-import.mjs': ['node:fs', 'node:path', '@aof/contracts/error'],
        // 174: the ref transport and its three verbs — git arrives injected, and no memory or mesh module.
        'graph-share.mjs': ['node:fs', 'node:path', '@aof/contracts/error'],
        'commands/graph-fetch.mjs': ['node:fs', 'node:path', '@aof/contracts/error'],
        'commands/graph-publish.mjs': ['node:fs', 'node:path', '@aof/contracts/error'],
        'commands/graph-prune.mjs': ['@aof/contracts/error'],
      } : name === 'cloud' ? {
        // aof cloud: every process start is in exec.mjs, or on the VM in the launcher, the supervisor and the hand-over.
        'bring-home.mjs': ['@aof/contracts/error'],
        'check.mjs': ['@aof/contracts/error', 'node:fs/promises', 'node:path'],
        'claude/check.mjs': ['node:fs/promises', 'node:os', 'node:path'],
        'claude/collect.mjs': ['@aof/contracts/error'],
        'claude/message.mjs': [],
        'claude/send.mjs': ['@aof/contracts/error'],
        'claude/start.mjs': ['@aof/contracts/error', 'node:path'],
        // The item's folder and its status, read from the run's branch by the work package's own rules.
        'claude/status.mjs': ['@aof/contracts/error', '@aof/work/identity', '@aof/work/lifecycle', '@aof/work/records', 'node:fs/promises'],
        'collect.mjs': ['@aof/contracts/error'],
        'commands.mjs': ['@aof/contracts/error', 'node:util'],
        'exec.mjs': ['node:child_process'],
        'find-token.mjs': [],
        'github.mjs': [],
        'observe.mjs': ['@aof/contracts/error', 'node:fs/promises', 'node:path'],
        'pool.mjs': ['@aof/contracts/error'],
        // The two builtins are in the scripts it sends for the VM's own Node to run.
        'prepare.mjs': ['@aof/contracts/error', 'node:fs', 'node:sqlite'],
        'project.mjs': ['@aof/contracts/error', '@aof/work/store/work-item-store', 'node:path'],
        'push-key.mjs': ['node:crypto'],
        'records.mjs': ['@aof/contracts/error', 'node:crypto', 'node:fs/promises', 'node:path'],
        'run.mjs': ['@aof/contracts/error', '@aof/work/testing/toolchain', 'node:timers/promises'],
        'settings.mjs': ['@aof/contracts/error', 'node:fs/promises'],
        'ssh.mjs': ['@aof/contracts/error'],
        'vm/hand-over.mjs': ['node:child_process', 'node:fs/promises', 'node:path', 'node:url'],
        'vm/launch.mjs': ['node:child_process', 'node:fs', 'node:path', 'node:url'],
        'vm/save.mjs': ['@aof/work/testing/record', 'node:crypto', 'node:fs/promises', 'node:os', 'node:path'],
        'vm/supervisor.mjs': ['node:child_process', 'node:fs', 'node:fs/promises', 'node:os', 'node:path', 'node:timers/promises'],
        'work-repository.mjs': ['@aof/contracts/error'],
      } : name === 'messaging' ? {
        'secret.mjs': ['node:crypto', 'node:fs/promises', 'node:path'],
        'ask-messages.mjs': ['node:fs/promises', 'node:path', '@aof/foundation/fs'],
        'gateway.mjs': ['ws'],
        'discord-commands.mjs': ['node:path'],
        'commands.mjs': ['node:fs', 'node:path', '@aof/contracts/error', '@inquirer/prompts'],
        'notify.mjs': ['@aof/foundation/text'],
      } : name === 'integration-notion' ? {
        'mapping.mjs': ['node:path', 'node:crypto', 'node:fs/promises'],
        'cli.mjs': ['node:child_process', 'node:path', 'node:os', 'node:fs'],
        'sync-work.mjs': ['node:path', 'node:fs/promises'],
        'notion-sync-work.mjs': ['node:fs'],
        } : name === 'agent-gateway' ? {
        // @aof/agent-gateway: the modules that start and drive claude and codex, split out of @aof/execution.
        // This list is its whole reach outside itself: three @aof leaves (loop bounds, the TUI ready gate and the
        // awake clock) and no execution, work, mesh, server or core import. It may shrink; a new @aof entry is a decision.
        'providers.mjs': ['node:path', 'node:fs'],
        // node:fs + node:path restore spawn-helper's execute bit, which Yarn's cache strips (2026-11-10).
        'pty.mjs': ['node:fs', 'node:module', 'node:path', 'node-pty'],
        'session-driver.mjs': ['node:path', 'node:child_process', 'node:fs/promises', 'node:crypto', '@aof/contracts/loop-bounds', '@aof/contracts/tui-ready', '@aof/foundation/awake-clock'],
        'codex-app-server.mjs': ['node:child_process', 'node:path', '@aof/foundation/awake-clock'],
        // 172/ADR-001: the architect's headless conversation spawns one stream-json claude per diagram and ends its tree.
        'conversation-session.mjs': ['node:child_process'],
        // 201/ADR-004 §4: the one-shot model ask starts its one child in a temp directory of its own.
        'model-ask.mjs': ['node:child_process', 'node:fs/promises', 'node:os', 'node:path'],
        // 156: Windows Codex discovery (package bin, Store install) and the sandboxed child's PATH.
        'codex-executable.mjs': ['node:fs', 'node:fs/promises', 'node:child_process', 'node:module', 'node:path'],
        'codex-process-environment.mjs': ['node:fs', 'node:path'],
        // 154/ADR-001: the session adapter owns native availability and bounded ANSI decoding.
        'runtime-session.mjs': ['node:fs/promises', 'node:path', 'node:util', '@aof/contracts/loop-bounds'],
        'screen.mjs': ['@xterm/headless'],
        'session-screen.mjs': ['@aof/contracts/loop-bounds', '@aof/contracts/tui-ready'],
        'claude-screens.mjs': ['@aof/contracts/loop-bounds'],
        // Read by the service and, unchanged, by @aof/work's observer: the gateway loads no work module for it.
        'claude-transcripts.mjs': ['node:fs/promises', 'node:os', 'node:path'],
        'claude-trust.mjs': ['node:os', 'node:path', 'node:fs/promises', 'node:crypto'],
        } : name === 'agent-gateway-client' ? {
        // @aof/agent-gateway-client: how a program reaches the gateway. No @aof import at all, so another
        // repository can take it as it is; it opens a connection and never starts a process.
        'client.mjs': ['node:fs/promises'],
        'connection.mjs': ['node:os', 'node:path'],
        'contract.mjs': ['@grpc/grpc-js', '@grpc/proto-loader'],
        'runtime-adapter.mjs': ['node:events'],
        } : name === 'execution' ? {
        // 198 F-07: a page is served from its own folder on a loopback port for its render (`serveFolder`).
        "svg-rasterizer.mjs": ["node:child_process","node:fs","node:fs/promises","node:http","node:os","node:path","node:url","@aof/contracts/error"],
        'run-transitions.mjs': ['@aof/contracts/legacy-run-values'],
        'reconcile.mjs': ["node:fs/promises"],
        'rubric-process.mjs': ['node:child_process'],
        'runs.mjs': ['node:path', 'node:fs/promises', 'node:fs', '@aof/foundation/fs', '@aof/contracts/claim-provenance', '@aof/contracts/freshness'],
        'spend.mjs': ['node:fs/promises', 'node:path'],
        'heartbeats.mjs': ['node:fs/promises', 'node:path'],
        'terminal-sessions.mjs': ['node:fs/promises', 'node:path'],
        // 229/02: a plan step's session reads the step -> phase map from the plan vocabulary's one home.
        'runtime-selection.mjs': ['@aof/contracts/loop-bounds', '@aof/contracts/work-plan', '@aof/contracts/agent-mode', '@aof/contracts/legacy-run-values'],
        'worktrees.mjs': ['node:child_process', '@aof/foundation/git-args'],
        'bounded-process.mjs': ['node:child_process', 'node:fs', 'node:path', '@aof/foundation/awake-clock'],
        // The review reducer is a Codex wire fact; the run-record reducers borrow it from the adapter's package.
        'runtime-events.mjs': ['@aof/agent-gateway/codex-events'],
      } : name === 'mesh' ? {
        // 208: these tracking consumers receive the selected workspace view.
        'effects.mjs': ['@aof/work/store/work-item-store'],
        'park-resume.mjs': ['@aof/work/store/work-item-store'],
        "artifact-sync.mjs": ["node:fs/promises","node:path","@aof/work/artifacts"],
        "node-identity.mjs": ["node:path","node:crypto","@aof/foundation/fs","@aof/foundation/text","node:fs/promises"],
        "workspace-identity.mjs": ["node:crypto","node:fs","node:path"],
        // 224/02: the file rekey reads, renames and rewrites the descriptors and checkouts it moves.
        'rekey-file-participants.mjs': ['node:fs/promises', 'node:path', '@aof/foundation/fs'],
        // 224/03: the rekey engine records the move and asks whether the canonical id is known here.
        'workspace-rekey.mjs': ['node:fs/promises', 'node:path', '@aof/foundation/fs'],
        "commands/rekey.mjs": ["@aof/contracts/error"],
        // 224 verify (F-01): the SQLite participants ask whether a store exists before opening it.
        'rekey-sqlite-participants.mjs': ['node:fs/promises'],
        "cache-read.mjs": ["@aof/contracts/cache-provenance","@aof/work/artifacts"],
        "commands/resync.mjs": ["@aof/contracts/error"],
        'assignment-transitions.mjs': [],
        // 219/04: the control-only gate names the workspace, falling back to its folder's name.
        'assignment.mjs': ["node:path"],
        'worker-launch.mjs': [],
        'worker-repo-admission.mjs': ["node:path","node:child_process","node:fs/promises","node:crypto","@aof/foundation/fs"],
        'clone-credential-provider.mjs': ["node:crypto","@aof/foundation/text"],
        'session-spawn-handler.mjs': ["node:path","node:fs"],
        // 191/02 (ADR-003 §1): the one start core mints the session id and probes locality.
        'session-start.mjs': ["node:crypto","node:fs"],
        'worker-execution.mjs': ["@aof/work/store/work-item-store","node:path","node:child_process","node:fs/promises","node:os","@aof/contracts/loop-bounds","@aof/contracts/legacy-run-values"],
        // 167/03: a backed-off workspace whose files changed is tried at once — the one stat digest.
        'launcher.mjs': ["node:os","node:path","node:fs","node:fs/promises","@aof/foundation/cost-meter","@aof/work/store/work-item-store"],
        'control-stream-server.mjs': ["ws","node:http"],
        'worker-stream-client.mjs': ["ws"],
        'ui-serve.mjs': ["node:http","node:fs","node:fs/promises","node:path","@aof/server/static-serve","ws","node:crypto","@aof/foundation/cost-meter"],
        'commands/assign.mjs': ["@aof/contracts/error"],
        'commands/contribution.mjs': [],
        'commands/desktop-preflight.mjs': ["node:fs/promises","node:child_process","node:os","node:path"],
        'commands/desktop.mjs': ["node:fs/promises","node:child_process","node:os","node:path"],
        'commands/desktop-launch-agent.mjs': [],
        'commands/desktop-layout.mjs': ["node:os","node:path"],
        'commands/face-shared.mjs': ["@aof/contracts/error"],
        'commands/gate.mjs': [],
        'commands/gateway.mjs': [],
        'commands/heartbeat.mjs': ["node:os"],
        'commands/identity.mjs': ["node:os","node:crypto","@aof/foundation/cost-meter"],
        'commands/invite.mjs': ["node:crypto"],
        'commands/join.mjs': ["node:os","@aof/foundation/fs"],
        'commands/logs.mjs': ["@aof/contracts/error"],
        'commands/recover-push.mjs': ["@aof/contracts/error"],
        'commands/relay.mjs': [],
        'commands/repo.mjs': [],
        'commands/revoke.mjs': [],
        'commands/serve.mjs': ["node:path"],
        // 191/02 (ADR-003): the registered session verbs share the hook seam's module — the project
        // folder name (node:path), the locality probe (node:fs) and the coded refusals.
        'commands/session.mjs': ["node:os","node:path","node:fs","node:fs/promises","@aof/contracts/error"],
        'commands/terminal-resume.mjs': ["@aof/contracts/error"],
        'commands/ui.mjs': ["node:path","@aof/foundation/cost-meter"],
        'assignment-reclaim.mjs': ['node:fs', '@aof/contracts/loop-bounds'],
        'declarations.mjs': ['@aof/work/store/work-item-store','@aof/contracts/loop-bounds', '@aof/work-loop/engine', '@aof/work-loop/argv'],
        'presence.mjs': ['node:path', 'node:fs/promises', '@aof/foundation/fs', '@aof/work-loop/engine', '@aof/contracts/legacy-run-values'],
        'global-node-registry.mjs': ['node:path', 'node:fs/promises', '@aof/foundation/fs'],
        'global-query.mjs': [],
        // 164/00: the sync pass stat-walks the record files and digests what it saw.
        'publisher.mjs': ['node:path', 'node:fs', '@aof/work/store/work-item-store'],
        // 164/00: the store asks the one "changed since observed" predicate (FF-16401).
        'projection-store.mjs': ['node:path', 'node:fs/promises', 'node:os', '@aof/work/item-row', '@aof/work/artifacts', '@aof/work/local-change', '@aof/work/discovery', '@aof/work/store/work-item-store', '@aof/foundation/cost-meter'],
        // 167/06: the store's board-face content reads, moved out under its line ratchet, key artifact docs as the store does.
        'content-reads.mjs': ['@aof/work/artifacts'],
        'assignment-record.mjs': ['node:crypto'],
        'store.mjs': ['node:path', 'node:fs/promises', '@aof/foundation/fs'],
        'registry.mjs': ['node:path', 'node:fs/promises', 'node:crypto', '@aof/foundation/fs'],
        'session.mjs': ['node:path', 'node:fs/promises', '@aof/foundation/fs'],
        'launcher-lock.mjs': ['node:path', 'node:fs/promises', 'node:crypto'],
        'fabric.mjs': ['node:child_process', 'node:dns', 'node:os'],
        'repo-marker.mjs': ['node:child_process', '@aof/foundation/fs'],
        'assignment-directive.mjs': ['@aof/work-loop/engine', '@aof/contracts/legacy-run-values'],
        'relay.mjs': ['node:http', 'node:crypto', 'ws'],
        'relay-client.mjs': ['ws'],
        // 162/ADR-001: the loopback terminal ingress — its server and its constant-time token check. No fs: its address is the mesh store's.
        'terminal-relay-bridge.mjs': ['node:http', 'node:crypto', 'ws'],
        'terminal-mirror.mjs': ['ws'],
        'worktrees.mjs': ['node:path', '@aof/execution/worktrees', '@aof/foundation/git-args', '@aof/foundation/text'],
      } : name === 'work-loop' ? {
        // 154/06: the extracted invocation helper reuses the shell's contract leaves;
        // this exact file gains no platform, provider or assembled-core permission.
        'commands/runtime-invocation.mjs': ['@aof/contracts/error', '@aof/contracts/loop-bounds'],
        // 229/02: the loop's step resolver takes an item's default plan from the vocabulary's one home.
        'plan-steps.mjs': ['node:path', '@aof/contracts/error', '@aof/contracts/legacy-run-values', '@aof/contracts/work-plan'],
        // 229/04: the range runner keeps the range's record beside its plan; the start verb checks a plan is held.
        'range-plan.mjs': ['node:fs/promises', 'node:path', '@aof/contracts/work-plan'],
        // 229 verify (F-01): a range member's fuse reads the loop's bounds and its plan's steps, and its result file lives in the OS temp folder.
        'commands/start.mjs': ['node:fs/promises', 'node:os', 'node:path', '@aof/contracts/error', '@aof/contracts/legacy-run-values', '@aof/contracts/loop-bounds', '@aof/contracts/work-plan'],
        // 229/05: the lifecycle verbs refuse through the one error shape.
        'commands/lifecycle.mjs': ['@aof/contracts/error'],
        // 156: a lane names the runtimes whose assets it carries, read from the contract leaf.
        'dispatch.mjs': ['node:path', 'node:fs', 'node:fs/promises', '@aof/contracts/loop-bounds'],
        'commands/dispatch.mjs': ['node:path', 'node:fs', '@aof/contracts/error'],
        // 156: the native-asset preflight reads the installed runtime assets before an attempt exists.
        'commands/runtime-assets.mjs': ['node:fs/promises', 'node:path', '@aof/contracts/agent-mode', '@aof/contracts/error'],
        'trigger/declaration.mjs': ['node:path', 'node:fs/promises'],
        'commands/trigger.mjs': ['@aof/contracts/error'],
        'progress.mjs': ['node:child_process', 'node:fs/promises', 'node:path', 'node:util', '@aof/contracts/loop-bounds'],
        'diagnostics.mjs': ['node:fs', 'node:fs/promises', 'node:os', 'node:path'],
        // 163: the lane-tree existence check moved with `runsBehindAsk` from cycle.mjs into ask.mjs.
        // loop-reclaim (4cac6cd8, 2026-11-18): a resume reclaims a run whose owner is KNOWN gone. ask.mjs and
        // wave.mjs read the one pure predicate, `ownerGone`, from the contract leaf beside `isStale`; stop.mjs
        // reads this machine's boot instant (`os.uptime()`) for the horizon. One port per file, no more.
        'ask.mjs': ['node:fs', '@aof/contracts/loop-bounds', '@aof/contracts/freshness', '@aof/contracts/legacy-run-values'],
        'stop.mjs': ['node:os', '@aof/contracts/loop-bounds'],
        'cycle.mjs': ['node:fs/promises', 'node:path', '@aof/contracts/loop-bounds', '@aof/foundation/awake-clock'],
        // 222/01: the review's change and result leaf diffs snapshot trees with git and reads, then removes,
        // its run-scoped report file; the snapshot itself is composed in (FF-19004), never spawned here.
        'review-result.mjs': ['node:child_process', 'node:fs/promises', 'node:path', 'node:util'],
        'decision-review/coordinator.mjs': ['node:crypto', '@aof/contracts/error', '@aof/contracts/loop-bounds', '@aof/contracts/work-plan'],
        'decision-review/driver.mjs': ['node:fs/promises', 'node:path', 'node:crypto', '@aof/contracts/error'],
        'decision-review/report.mjs': ['node:fs/promises'],
        'wave.mjs': ['node:fs/promises', 'node:fs', 'node:path', '@aof/contracts/freshness'],
        // 155/00: the drive composes its mode flag from the session chain's contract leaf.
        'drive.mjs': ['node:fs/promises', 'node:os', 'node:path', '@aof/contracts/error', '@aof/contracts/loop-bounds', '@aof/contracts/agent-mode', '@aof/contracts/legacy-run-values'],
        'loop.mjs': ['node:crypto', 'node:child_process', 'node:fs/promises', 'node:os', 'node:path', 'node:util', '@aof/contracts/loop-bounds', '@aof/contracts/error', '@aof/contracts/legacy-run-values'],
        'ask-request.mjs': ['node:fs/promises', 'node:path', '@aof/foundation/fs'],
        'stop-request.mjs': ['node:fs/promises', 'node:path', '@aof/foundation/fs'],
        // 229 verify (F-02): a start child's own account is written to and read from the file its runner names.
        'child-drive.mjs': ['node:fs/promises', 'node:path'],
        // 162/ADR-004: the drive status ticker reads the lane's subagent transcripts (names and mtimes only).
        'drive-status.mjs': ['node:path', 'node:fs/promises'],
        // 162 verify (F-02): the loop drive's terminal producer, extracted from commands/drive.mjs (the session record's repo basename).
        'loop-session-stream.mjs': ['node:path'],
      } : name === 'work-graph' ? {
        'registry.mjs': ['node:fs/promises', 'node:path', '@aof/work/records', '@aof/contracts/loop-bounds'],
        'record.mjs': ['@aof/contracts/legacy-run-values', '@aof/contracts/loop-bounds'],
        'document.mjs': ['node:path'],
        'controls-show.mjs': ['node:path'],
        'controls-map.mjs': ['node:path', '@aof/contracts/error'],
        // 229/ADR-008: the check judges every execution/plan.json with validatePlan from its one home.
        'controls-check.mjs': ['node:fs/promises', 'node:path', '@aof/contracts/work-plan'],
        'controls-document.mjs': ['node:fs/promises', 'node:path', '@aof/foundation/fs'],
        'controls-record.mjs': ['node:fs/promises', 'node:path', '@aof/contracts/error', '@aof/foundation/fs'],
      } : name === 'foundation' ? {
        "sqlite-runtime.mjs": ["node:sqlite"],
        'fs.mjs': ['node:crypto', 'node:fs/promises', 'node:path'],
        'log.mjs': ['node:fs', 'node:path'],
      } : name === 'work' ? {
        // 208/00: provider selection uses the shared coded error; the file adapter
        // translates document homes with path operations and reuses local storage readers.
        'store/work-item-store.mjs': ['node:path', '@aof/contracts/error'],
        'store/board-definition.mjs': ['node:path', 'node:fs/promises', 'node:url', 'ajv', 'js-yaml', '@aof/contracts/error'],
        'store/board-store.mjs': ['@aof/contracts/error'],
        'store/board-links.mjs': ['node:crypto', 'node:fs/promises', 'node:path', '@aof/contracts/error', '@aof/foundation/fs', '@aof/foundation/sqlite-runtime'],
        'store/board-publication.mjs': ['node:path', 'node:crypto', 'node:fs/promises', 'picomatch', '@aof/contracts/error'],
        'store/board-placement.mjs': ['node:path', '@aof/contracts/error'],
        'store/board-conflicts.mjs': ['node:crypto', '@aof/contracts/error'],
        'store/board-migration.mjs': ['@aof/contracts/error'],
        // 219/06: the documents of a board that holds them, read from and written to wiki/work.
        'store/board-documents.mjs': ['node:path', 'node:crypto', 'node:fs/promises', '@aof/contracts/error'],
        // 219/05: board init copies a shipped template into the project and asks at the terminal.
        'store/board-templates.mjs': ['node:path', 'node:fs/promises', 'js-yaml', '@aof/contracts/error'],
        'commands/board-init.mjs': ['node:os', 'node:path', 'node:fs/promises', 'node:readline/promises', '@aof/foundation/fs', '@aof/contracts/error'],
        'commands/board-publish.mjs': ['@aof/contracts/error'],
        'store/file-store.mjs': ['node:fs/promises', 'node:path'],
        // 208: replay checks which workspace owns the item before selecting its store.
        // 229/08: the plan-step runs it skips are named from the plan's vocabulary home.
        'effects.mjs': ['node:path', '@aof/contracts/work-plan'],
        'store/file-lifecycle.mjs': ['node:path', '@aof/contracts/error'],
        'store/file-placement.mjs': ['@aof/contracts/error'],
        'citation-history.mjs': ['node:path', 'node:fs/promises'],
        "phase-brief-read.mjs": ["node:fs/promises","node:path"],
        "ready-wave.mjs": ["node:path","node:fs/promises"],
        "story-contract-derive.mjs": ["node:path","node:fs"],
        "commands/migrate-folder.mjs": ["node:path","node:fs/promises","@aof/contracts/error"],
        // 163: work:questions reads the node's workspace descriptors and checks another checkout exists.
        "commands/questions.mjs": ["node:fs/promises","node:fs","node:path"],
        "integration-routing.mjs": ["node:path","node:fs"],
        "legacy-milestone-discovery.mjs": ["node:path","node:fs"],
        'doc-transitions.mjs': ["node:path","node:fs/promises"],
        'harness-transitions.mjs': ["node:crypto"],
        'item-transitions.mjs': [],
        'stream-transitions.mjs': [],
        'toolchain.mjs': ['node:path', 'node:fs'],
        // 153/01: the ledger lock backs off between attempts; record-recall reads its observation file.
        'feedback-records.mjs': ['node:path', 'node:fs/promises', 'node:timers/promises'],
        'commands/feedback.mjs': ['node:crypto', 'node:fs/promises', 'node:path', '@aof/contracts/error'],
        // 153/03: accounting reads each item's ledger and retrospective; the doctor lane names their paths.
        // 235: Each trial makes and removes its own temporary project. The existing
        // test command still owns the runner. Replay imports no process launcher.
        'guardrails/effectiveness/checks.mjs': ['node:fs/promises', 'node:os', 'node:path'],
        'guardrails/index.mjs': ['node:path'],
        'guardrails/project.mjs': ['node:fs/promises', 'node:path', '@aof/contracts/error'],
        'guardrails/proposal.mjs': ['node:crypto', '@aof/contracts/error'],
        'memory-accounting.mjs': ['node:fs/promises', 'node:path'],
        'doctor/memory-effectiveness.mjs': ['node:path'],
        // 161/01: the doctor command edge's wiki probe lists the direct wiki pages and stats each cited source file.
        'wiki-citations.mjs': ['node:path', 'node:fs', 'node:fs/promises'],
        // 164/00: the local-change leaf hashes a row's fields and normalises its location keys; it does no I/O.
        'local-change.mjs': ['node:crypto', 'node:path'],
        'commands/counters.mjs': ['node:path', 'node:fs/promises', '@aof/contracts/error'],
        'commands/ratchet.mjs': ['node:path', 'node:fs/promises', '@aof/contracts/error'],
        // 257: the owner's re-scope asks at a terminal and starts no process; the snapshot service moves the ref.
        'commands/rescope.mjs': ['node:fs', 'node:path', '@aof/contracts/error'],
        'owner-approval.mjs': ['@aof/contracts/error'],
        // 228/ADR-001: the contract snapshot builds its commit in a throwaway index kept in a temp directory.
        'decision-challenges.mjs': ['@aof/contracts/error'],
        'decision-review.mjs': ['node:crypto', 'node:fs/promises', 'node:path', '@aof/contracts/decision-record', '@aof/contracts/legacy-run-values'],
        'review-capture.mjs': ['node:path', 'node:fs/promises', '@aof/contracts/error', '@aof/contracts/legacy-run-values'],
        'contract-snapshot.mjs': ['node:fs/promises', 'node:path', '@aof/contracts/error'],
        // 168: the prototype verb reads and writes its own folder's PROTOTYPE.md and log.
        'commands/prototype.mjs': ['node:path', 'node:fs/promises', '@aof/contracts/error', '@aof/foundation/fs', '@aof/foundation/markdown'],
        // 225/04: the role routing resolves the prompt version and the agent mode through the one resolver.
        'commands/audit.mjs': ['node:path', 'node:fs/promises', '@aof/contracts/agent-mode'],
        // 230/00: run-start reads the legacy phase spelling before the decision check.
        'commands/run-start.mjs': ['node:fs/promises', '@aof/contracts/error', '@aof/contracts/loop-bounds', '@aof/contracts/legacy-run-values'],
        'commands/run-complete.mjs': ['@aof/contracts/error'],
        // 229/07: the attempt ceiling's raw accessor lives in the loop-bounds leaf (FF-6901), so the retry verb reads it from there.
        'commands/run-retry.mjs': ['@aof/contracts/loop-bounds'],
        // 229/00: the assessment reads the item's documents and task features and writes its plan through the
        // plan store, the plan's one writer; the vocabulary and validatePlan come from their one home.
        'commands/assess.mjs': ['node:fs/promises', 'node:path', '@aof/contracts/error', '@aof/contracts/work-plan'],
        'acceptor/spec-tests.mjs': ['node:fs/promises', 'node:path', '@aof/foundation/fs'],
        'acceptor/spec-evidence.mjs': [],
        'acceptor/spec-close.mjs': ['node:crypto', 'node:fs/promises', 'node:os', 'node:path', 'node:timers/promises', '@aof/contracts/error', '@aof/foundation/fs'],
        'acceptor/spec-status.mjs': ['node:fs/promises', 'node:path', '@aof/contracts/error', '@aof/foundation/fs'],
        'readiness.mjs': ['@aof/contracts/delivery'],
        'delivery-transition.mjs': ['node:crypto', 'node:fs/promises', 'node:path', '@aof/contracts/decision-record', '@aof/contracts/delivery', '@aof/contracts/error', '@aof/foundation/fs'],
        'commands/insert-milestone.mjs': ['@aof/contracts/error'],
        'plan-store.mjs': ['node:fs/promises', 'node:path', '@aof/foundation/fs', '@aof/contracts/error', '@aof/contracts/work-plan'],
        // 229/04: the range plan's nodes are built by value from the members, their depends and a graph answer; it imports nothing.
        'range-assess.mjs': [],
        // 229/03: the plan gate reads the item's plan through the plan store and records a skip through records.mjs.
        // 229/06: a recorded run phase is read through the translation table, the import-free leaf @aof/contracts/legacy-run-values (229/ADR-007 §3).
        'plan-gate.mjs': ['node:path', '@aof/contracts/error', '@aof/contracts/legacy-run-values', '@aof/contracts/work-plan'],
        'commands/run-status.mjs': ['@aof/contracts/error', '@aof/contracts/legacy-run-values'],
        // 222/03: the code-review door writes a skip's reason into the story's record doc beside it.
        'commands/item-status.mjs': ['node:fs/promises', 'node:path', '@aof/contracts/error', '@aof/foundation/fs'],
        'commands/continue.mjs': ['@aof/contracts/error'],
        'commands/resume.mjs': ['@aof/contracts/error', '@aof/contracts/loop-bounds'],
        'commands/plan-steps.mjs': ['@aof/contracts/error', '@aof/contracts/loop-bounds', '@aof/contracts/work-plan'],
        'commands/questions.mjs': ['node:fs/promises', 'node:fs', 'node:path', '@aof/contracts/loop-bounds'],
        // 152: the promote candidate list reads the backlog record docs it ranks.
        'promote/candidates.mjs': ['node:path', 'node:fs/promises'],
        'commands/regression-gate.mjs': ['node:fs/promises', 'node:path', '@aof/contracts/error', '@aof/foundation/fs'],
        'regression-record.mjs': ['node:path'],
        'programs/audit-drive.mjs': ['node:os', 'node:path', 'node:fs', 'node:url'],
        'programs/audit-probe.mjs': ['node:path', 'node:url'],
        'commands/grade.mjs': ['node:fs', 'node:os', 'node:path', '@aof/contracts/error', '@aof/contracts/loop-bounds', '@aof/contracts/claim-provenance'],
        'commands/archive.mjs': ['node:path', 'node:fs', '@aof/contracts/error'],
        // 215: the auto-approve opt-in's one writer edits the per-person local file through the key's home.
        'commands/auto-approve.mjs': ['node:fs/promises', 'node:path', '@aof/contracts/error', '@aof/contracts/loop-bounds'],
        'commands/doctor.mjs': ['node:path', 'node:fs', 'node:fs/promises', '@aof/foundation/fs', '@aof/contracts/error'],
        'commands/validate.mjs': ['node:path', 'node:fs/promises'],
        // 210/05: the work's base keeps its prepared trees under the clone's git dir, touched when used and pruned to two.
        'baseline.mjs': ['node:path', 'node:fs/promises'],
        // 210/04: the suite predicate matches declared exclusions; it reads no file itself.
        'suites.mjs': ['picomatch'],
        // 210/01: the importer scan reads suite and helper text under the test roots, fresh on every call, and skips builtin specifiers.
        // 239 ADRs 001-003. Match project patterns, identify evidence and check the checkpoint digest.
        'testing/planner.mjs': ['picomatch'],
        'testing/targeted.mjs': ['node:path', '@aof/contracts/error'],
        'testing/evidence.mjs': ['node:crypto'],
        'testing/trusted-ci.mjs': ['node:crypto', 'node:fs/promises', 'node:path', 'node:util'],
        'testing/launch-decision.mjs': ['node:fs/promises', 'node:path', '@aof/contracts/error', '@aof/foundation/fs'],
        'testing/verification-time.mjs': ['node:crypto', 'node:fs/promises', 'node:path', '@aof/contracts/error', '@aof/foundation/fs'],
        'testing/checkpoint.mjs': ['node:crypto'],
        'testing/diagnostics.mjs': ['node:path', 'node:fs/promises'],
        'importers.mjs': ['node:path', 'node:fs/promises', 'node:module'],
        // 190/00: the test record keys the working tree in a throwaway index under the temp dir, names its lock by a digest, and writes its store.
        'record.mjs': ['node:crypto', 'node:fs/promises', 'node:os', 'node:path'],
        'observe.mjs': ['node:fs', 'node:fs/promises', 'node:os', 'node:path', '@aof/agent-gateway/claude-transcripts', '@aof/contracts/error', '@aof/contracts/legacy-run-values'],
        'debt.mjs': ['node:fs/promises', 'node:path', '@aof/foundation/fs'],
        'artifacts.mjs': ['node:crypto', '@aof/contracts/decision-record'],
        'doctor/index.mjs': ['node:path', 'node:fs/promises', '@aof/contracts/decision-record', '@aof/contracts/legacy-run-values', '@aof/contracts/work-plan'],
        'doctor/decisions.mjs': ['node:path', '@aof/contracts/decision-record'],
        // 229/07: the `cap-declared` inspector reads the declaration through the loop-bounds leaf's raw accessor (FF-6901).
        'doctor/loop-ready.mjs': ['@aof/contracts/loop-bounds'],
        // 228/02: the run-open lane joins a finding's path from the item's folder; it reads no disk.
        'doctor/run-open.mjs': ['node:path'],
        // 167/00: the cache-first read and the daemon-cost lane count and judge through the cost meter leaf.
        'read.mjs': ['node:path', 'node:fs/promises', '@aof/foundation/cost-meter', '@aof/contracts/delivery', '@aof/contracts/decision-record'],
        'doctor/daemon-cost.mjs': ['@aof/foundation/cost-meter'],
        'content-read.mjs': ['node:fs/promises', 'node:path'],
        'resolve.mjs': ['@aof/contracts/error'],
        'find.mjs': ['node:path', '@aof/contracts/error'],
        'next.mjs': ['node:path'],
        'doc.mjs': ['node:path', 'node:fs/promises', '@aof/contracts/error'],
        'tasks.mjs': ['node:path', 'node:fs/promises', '@aof/contracts/error'],
        'insertion/scaffold.mjs': ['node:path', 'node:fs', 'node:fs/promises', '@aof/foundation/fs', '@aof/contracts/error', '@aof/contracts/delivery'],
        'commands/promote.mjs': ['node:path', 'node:fs', 'node:fs/promises', '@aof/foundation/fs', '@aof/contracts/error', '@aof/contracts/delivery'],
        'promotion.mjs': ['node:path', 'node:fs/promises', '@aof/foundation/fs'],
        'promote-gap-to-chore.mjs': ['@aof/contracts/error'],
        'promote-finding-to-chore.mjs': ['@aof/contracts/error'],
        'archive.mjs': ['node:path', 'node:fs/promises'],
        'reindex.mjs': ['node:path', 'node:fs/promises', '@aof/foundation/fs'],
        'upgrade.mjs': ['@aof/contracts/error'],
        'provenance.mjs': ['node:fs', 'node:path'],
        'corpus.mjs': ['node:fs', 'node:fs/promises', 'node:path'],
        'tune.mjs': ['@aof/contracts/error'],
        'story-contract.mjs': ['node:path'],
        'grade.mjs': ['@aof/contracts/claim-provenance'],
        'index.mjs': ['node:path', 'node:fs/promises'],
        'coherence.mjs': ['node:path', '@aof/contracts/work-plan'],
        'freshness.mjs': ['node:path'],
        'budget.mjs': ['node:path'],
        'rubric.mjs': ['node:path'],
        'loop-record.mjs': ['node:path'],
        'depends.mjs': ['node:path'],
        'lesson-meta.mjs': ['node:path'],
        'controls.mjs': ['node:path'],
        'census.mjs': ['node:path', 'node:fs/promises'],
        'evidence.mjs': ['node:path', 'node:fs/promises'],
        'prompt-layer.mjs': ['node:path', 'node:fs/promises'],
        'seam-liveness.mjs': ['node:path', 'node:fs/promises'],
        'report.mjs': ['node:path'],
        'criterion.mjs': ['node:path', 'node:crypto', 'node:fs/promises'],
        'store.mjs': ['node:path', 'node:fs/promises'],
        'observations.mjs': ['node:os', 'node:path'],
        'records.mjs': ['node:path', 'node:fs', 'node:fs/promises', '@aof/foundation/fs'],
        // 182: `aof work renumber` moves one item and rewrites its references, recall ledgers included,
        // so a renumbered item's recall resolves with no side map.
        'renumber.mjs': ['node:path', 'node:fs/promises', '@aof/contracts/error'],
        // 167/01: the one stat digest of a work tree hashes (path, size, mtime) for the stream memo and the sync gate.
        // 167/07 (ADR-009): the one work-tree watch lives beside the one walk.
        'discovery.mjs': ['node:path', 'node:fs', 'node:fs/promises', 'node:crypto'],
        'validation.mjs': ['node:path', 'node:fs/promises', '@aof/foundation/markdown', '@aof/contracts/delivery'],
        // PR #16 CodeQL: the prototype's HTML-comment strips use the one fixed-point stripper.
        'diagrams/layout.mjs': ['@aof/contracts/error', '@aof/foundation/markdown'],
      } : {};
      const forbidden = ({ file, specifier }) => classifySpecifier(specifier, file, report.family) === 'violation' && !(nativePorts[file.slice(`packages/${name}/src/`.length)] ?? nativePorts[path.basename(file)] ?? []).includes(specifier);
      const external = report.violations.filter(forbidden);
      assert.deepEqual(external, [], name + ': only local imports and explicitly allowed platform/package APIs are allowed');
      // These two child programs load the audited subject by design. The audit isolation gate
      // proves neither implementation is reachable from the parent's import closure.
      assert.deepEqual(report.computed, name === 'work' ? [
        { file: 'packages/work/src/programs/audit-drive.mjs', expression: 'pathToFileURL(control' },
        { file: 'packages/work/src/programs/audit-probe.mjs', expression: 'pathToFileURL(runner' },
        { file: 'packages/work/src/store/board-definition.mjs', expression: 'pathToFileURL(adapter' },
      ] : [], `${name}: computed imports require a named, reviewed loading boundary`);
      const from = report.family.files[0];
      for (const code of [
        'import { invoke } from "../../../packages/core/src/command-core.mjs";',
        `export { x } from "../../${name === 'contracts' ? 'effects/src/dispatch' : 'contracts/src/commands'}.mjs";`,
        'const provider = await import("node:net");',
        'const core = await import(`aof`);',
      ]) {
        const specs = importSpecifiers(code);
        assert.equal(specs.length, 1, 'the planted import is detected');
        assert.equal(forbidden({ file: from, specifier: specs[0].specifier }), true);
      }
      assert.ok(computedDynamicImports('await import(variableName)').length > 0);
      const manifest = JSON.parse(readFileSync(path.join(root, 'packages', name, 'package.json'), 'utf8'));
      assert.deepEqual(Object.keys(manifest.dependencies ?? {}), name === 'server' ? ['@aof/agent-gateway', 'ws'] : name === 'knowledge' ? ['@aof/contracts', '@aof/foundation', '@aof/work'] : name === 'cloud' ? ['@aof/contracts', '@aof/work'] : name === 'messaging' ? ['@aof/contracts', '@aof/foundation', '@inquirer/prompts', 'ws'] : name === 'agent-gateway' ? ['@aof/contracts', '@aof/foundation', '@xterm/headless', 'node-pty'] : name === 'agent-gateway-client' ? ['@grpc/grpc-js', '@grpc/proto-loader'] : name === 'execution' ? ['@aof/agent-gateway', '@aof/contracts', '@aof/foundation'] : name === 'mesh' ? ['@aof/contracts', '@aof/execution', '@aof/foundation', '@aof/server', '@aof/work', '@aof/work-loop', 'ws'] : name === 'work' ? ['@aof/agent-gateway', '@aof/contracts', '@aof/foundation', 'ajv', 'js-yaml', 'picomatch'] : name === 'work-loop' ? ['@aof/contracts', '@aof/foundation'] : name === 'work-graph' ? ['@aof/contracts', '@aof/foundation', '@aof/work'] : name === 'specification-by-example' ? ['@aof/contracts', '@aof/work'] : name === 'learning' ? ['@aof/contracts'] : name === 'diagrams' ? ['@aof/contracts', '@aof/foundation', '@aof/work'] : [], `${name}: only declared lower-level dependencies`);
      for (const target of Object.values(manifest.exports)) {
        assert.ok(target.startsWith('./src/') && !target.includes('..', 2));
        assert.ok(report.family.files.includes(`packages/${name}/${target.slice(2)}`), 'export points to scanned runtime source');
      }
    }
  } },
  { name: 'yarn-installation/production packaging preserves the dependency name of an installed link', run: () => fixture(async dir => {
    write(dir, 'package.json', { name: 'fixture', dependencies: { alias: 'npm:shared@1' } });
    write(dir, 'node_modules/shared/package.json', { name: 'shared', version: '1' });
    symlinkSync(path.join(dir, 'node_modules/shared'), path.join(dir, 'node_modules/alias'), process.platform === 'win32' ? 'junction' : 'dir');
    assert.deepEqual(productionDependencyDirs(dir).map(p => path.relative(dir, p).replaceAll('\\', '/')), ['node_modules/alias']);
  }) },
  { name: 'yarn-installation/production workspaces retain nested runtime versions without development dependencies', run: () => fixture(async dir => {
    write(dir, 'package.json', { name: 'fixture', dependencies: { '@aof/feature': 'workspace:*', shared: '1' } });
    write(dir, 'yarn.lock', readFileSync(path.join(dir, 'yarn.lock'), 'utf8') +
      '"@aof/feature@workspace:packages/feature":\n  version: 1.0.0\n  resolution: "@aof/feature@workspace:packages/feature"\n');
    write(dir, 'packages/feature/package.json', { name: '@aof/feature', dependencies: { shared: '2' }, devDependencies: { tooling: '1' } });
    write(dir, 'packages/feature/node_modules/shared/package.json', { name: 'shared', version: '2' });
    write(dir, 'packages/feature/node_modules/tooling/package.json', { name: 'tooling' });
    write(dir, 'node_modules/shared/package.json', { name: 'shared', version: '1' });
    mkdirSync(path.join(dir, 'node_modules/@aof'), { recursive: true });
    symlinkSync(path.join(dir, 'packages/feature'), path.join(dir, 'node_modules/@aof/feature'), process.platform === 'win32' ? 'junction' : 'dir');
    assert.deepEqual(productionDependencyDirs(dir).map(p => path.relative(dir, p).replaceAll('\\', '/')), [
      'node_modules/@aof/feature', 'node_modules/@aof/feature/node_modules/shared', 'node_modules/shared',
    ]);
  }) },
  { name: 'yarn-installation/production packaging refuses undeclared linked source', run: () => fixture(async dir => {
    write(dir, 'package.json', { name: 'fixture', dependencies: { unexpected: '1' } });
    write(dir, 'unlisted/package.json', { name: 'unexpected' });
    mkdirSync(path.join(dir, 'node_modules'), { recursive: true });
    symlinkSync(path.join(dir, 'unlisted'), path.join(dir, 'node_modules/unexpected'), process.platform === 'win32' ? 'junction' : 'dir');
    assert.throws(() => productionDependencyDirs(dir), /escapes installed packages and locked workspaces/);
  }) },
  { name: 'yarn-installation/audit checks compromised optional packages even when not installed', run: () => fixture(async dir => {
    locked(dir, 'chalk', '5.6.1');
    const diagnostics = await auditSupplyChain(dir);
    assert.ok(diagnostics.some(d => d.code === 'KNOWN_COMPROMISED_VERSION'));
  }) },
  { name: 'yarn-installation/audit rejects blocked families and workspace install hooks', run: () => fixture(async dir => {
    locked(dir, '@tanstack/example', '1.0.0');
    write(dir, 'package.json', { name: 'fixture', scripts: { postinstall: 'node unexpected.mjs' } });
    const codes = (await auditSupplyChain(dir)).map(d => d.code);
    assert.ok(codes.includes('BLOCKED_PACKAGE_FAMILY'));
    assert.ok(codes.includes('UNAPPROVED_INSTALL_SCRIPT'));
  }) },
  { name: 'yarn-installation/audit rejects unapproved installed lifecycle scripts', run: () => fixture(async dir => {
    write(dir, 'node_modules/.yarn-state.yml', '"example@npm:1.0.0":\n  locations:\n    - "node_modules/example"\n');
    write(dir, 'node_modules/example/package.json', { name: 'example', version: '1.0.0', scripts: { install: 'node install.js' } });
    assert.ok((await auditSupplyChain(dir)).some(d => d.code === 'UNAPPROVED_INSTALL_SCRIPT'));
    write(dir, 'node_modules/example/package.json', { name: 'example', version: '1.0.0' });
    write(dir, 'node_modules/example/binding.gyp', '{}');
    assert.ok((await auditSupplyChain(dir)).some(d => d.code === 'UNAPPROVED_INSTALL_SCRIPT'), 'implicit native builds also need approval');
  }) },
  { name: 'yarn-installation/audit retains payload and unsafe-workflow checks', run: () => fixture(async dir => {
    write(dir, 'node_modules/.yarn-state.yml', '"example@npm:1.0.0":\n  locations:\n    - "node_modules/example"\n');
    write(dir, 'node_modules/example/package.json', { name: 'example', version: '1.0.0' });
    write(dir, 'node_modules/example/router_init.js', '');
    write(dir, '.github/workflows/unsafe.yml', 'on: pull_request_target\n');
    const codes = (await auditSupplyChain(dir)).map(d => d.code);
    assert.ok(codes.includes('SUSPICIOUS_PAYLOAD_FILE'));
    assert.ok(codes.includes('UNSAFE_PULL_REQUEST_TARGET_WORKFLOW'));
  }) },
  { name: 'yarn-installation/audit admits a reviewed payload-name collision only at its exact path with its reviewed bytes', run: async () => {
    const reviewed = readFileSync(path.join(root, 'node_modules/d3-shape/src/curve/bundle.js'), 'utf8');
    const payloadCodes = async (files) => fixture(async dir => {
      write(dir, 'node_modules/.yarn-state.yml', '"example@npm:1.0.0":\n  locations:\n    - "node_modules/example"\n');
      write(dir, 'node_modules/example/package.json', { name: 'example', version: '1.0.0' });
      for (const [rel, body] of Object.entries(files)) write(dir, rel, body);
      return (await auditSupplyChain(dir)).filter(d => d.code === 'SUSPICIOUS_PAYLOAD_FILE').map(d => d.path);
    });
    assert.deepEqual(await payloadCodes({ 'node_modules/d3-shape/src/curve/bundle.js': reviewed }), [], 'the reviewed D3 file is admitted');
    assert.deepEqual(await payloadCodes({ 'node_modules/d3/node_modules/d3-shape/src/curve/bundle.js': reviewed }), [], '…including a nested copy of the same bytes');
    assert.deepEqual(await payloadCodes({ 'node_modules/d3-shape/src/curve/bundle.js': reviewed + '\n// one more byte' }), ['node_modules/d3-shape/src/curve/bundle.js'], 'a changed byte still fails');
    assert.deepEqual(await payloadCodes({ 'node_modules/example/bundle.js': reviewed }), ['node_modules/example/bundle.js'], 'the same bytes at another path still fail');
    assert.deepEqual(await payloadCodes({ 'node_modules/not-d3-shape/src/curve/bundle.js': reviewed }), ['node_modules/not-d3-shape/src/curve/bundle.js'], 'a look-alike package still fails');
  } },
  { name: 'yarn-installation/audit rejects enabling scripts globally or for an unreviewed version', run: () => fixture(async dir => {
    write(dir, '.yarnrc.yml', 'enableScripts: true\nnpmRegistryServer: "https://registry.npmjs.org"\n');
    write(dir, 'package.json', { name: 'fixture', dependenciesMeta: { 'node-pty@9.0.0': { built: true } } });
    const codes = (await auditSupplyChain(dir)).map(d => d.code);
    assert.ok(codes.includes('UNSAFE_YARN_CONFIGURATION'));
    assert.ok(codes.includes('UNAPPROVED_BUILD_EXCEPTION'));
  }) },
  { name: 'yarn-installation/lock parser refuses empty locks and understands patched registry packages', run: async () => {
    assert.throws(() => readYarnPackages('__metadata:\n  version: 8\n'), /no packages/);
    assert.throws(() => readYarnPackages('nonsense: value'), /modern Yarn/);
    const [pkg] = readYarnPackages('__metadata:\n  version: 8\n"fsevents@patch:test":\n  version: 2.3.3\n  resolution: "fsevents@patch:fsevents@npm%3A2.3.3#optional!builtin<compat/fsevents>"\n');
    assert.equal(pkg.name, 'fsevents');
    assert.equal(pkg.registry, true);
  } },
  { name: 'yarn-installation/production closure includes nested versions and peers but omits development dependencies', run: () => fixture(async dir => {
    write(dir, 'package.json', { name: 'fixture', dependencies: { a: '1', shared: '1' }, devDependencies: { tooling: '1' } });
    write(dir, 'node_modules/a/package.json', { name: 'a', dependencies: { shared: '2' }, peerDependencies: { peer: '*' }, optionalDependencies: { absent: '*' } });
    write(dir, 'node_modules/a/node_modules/shared/package.json', { name: 'shared', version: '2' });
    write(dir, 'node_modules/shared/package.json', { name: 'shared', version: '1' });
    write(dir, 'node_modules/peer/package.json', { name: 'peer' });
    write(dir, 'node_modules/node_modules/peer/package.json', { name: 'peer', version: 'wrong-location' });
    write(dir, 'node_modules/tooling/package.json', { name: 'tooling' });
    assert.deepEqual(productionDependencyDirs(dir).map(p => path.relative(dir, p).replaceAll('\\', '/')), [
      'node_modules/a', 'node_modules/a/node_modules/shared', 'node_modules/peer', 'node_modules/shared',
    ]);
  }) },
  { name: 'yarn-installation/production packaging refuses a missing required package', run: () => fixture(async dir => {
    write(dir, 'package.json', { name: 'fixture', dependencies: { missing: '1' } });
    assert.throws(() => productionDependencyDirs(dir), /Missing production dependency missing/);
  }) },
  { name: 'yarn-installation/pinned tool and configuration agree; no competing npm lockfiles remain', run: async () => {
    const pkg = JSON.parse(readFileSync(path.join(root, 'package.json'), 'utf8'));
    const config = readFileSync(path.join(root, '.yarnrc.yml'), 'utf8');
    assert.match(config, new RegExp('yarn-' + pkg.packageManager.slice(5).replaceAll('.', '\\.') + '\\.cjs'));
    const { existsSync } = await import('node:fs');
    assert.equal(existsSync(path.join(root, 'package-lock.json')), false);
    assert.equal(existsSync(path.join(root, 'apps/ui/package-lock.json')), false);
  } },
  // 179/01 task 01 — `@aof/learning` is a workspace member with only lower-level dependencies, and the
  // repository runner owns its suites (179/ARCHITECTURE ADR-004).
  { name: '179/01 the learning package is a workspace member with only lower-level dependencies', run: async () => {
    const manifest = JSON.parse(readFileSync(path.join(root, 'packages/learning/package.json'), 'utf8'));
    assert.equal(manifest.name, '@aof/learning');
    assert.equal(manifest.private, true);
    assert.equal(manifest.type, 'module');
    assert.ok(Object.keys(manifest.exports).includes('./mode'), 'it exports ./mode'); // 179/02 adds ./contribution
    assert.deepEqual(Object.keys(manifest.dependencies), ['@aof/contracts']);
    const lock = readFileSync(path.join(root, 'yarn.lock'), 'utf8');
    assert.match(lock, /^"@aof\/learning@workspace:\*, @aof\/learning@workspace:packages\/learning":$/mu, 'the root yarn.lock resolves the workspace');
    assert.deepEqual(await auditSupplyChain(root), [], 'the supply-chain audit passes');
  } },
  { name: '179/01 the learning package\'s own suites run under the repository runner', run: async () => {
    const runner = readFileSync(path.join(root, 'scripts/test.mjs'), 'utf8');
    assert.match(runner, /import \{ tests as \w+ \} from "\.\.\/packages\/learning\/test\/index\.mjs";/u, 'scripts/test.mjs imports the package index');
    const { tests } = await import('../../packages/learning/test/index.mjs');
    const { modeTests } = await import('../../packages/learning/test/mode.suite.mjs');
    assert.ok(modeTests.length > 0 && modeTests.every((test) => tests.includes(test)), 'the index runs mode.suite.mjs');
  } },
];
