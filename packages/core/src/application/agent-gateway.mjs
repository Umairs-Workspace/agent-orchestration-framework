import { readFile, stat } from 'node:fs/promises';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { globalWorkspacePaths } from '../workspace.mjs';

const invalid = (message, cause) => Object.assign(new Error(message, cause == null ? {} : { cause }), { code: 'agent-gateway-config-invalid' });
const settingFile = (env) => globalWorkspacePaths({ env }).configPath;

// Where this machine runs its agent sessions: `agentGateway` in the machine's own config, never a
// project's. A project's config arrives with a clone, and this setting decides who receives prompts
// and which module is loaded.
export async function readGatewaySetting({ env = process.env } = {}) {
  const file = settingFile(env);
  let text;
  try { text = await readFile(file, 'utf8'); } catch (error) { if (error.code === 'ENOENT') return undefined; throw error; }
  try { return JSON.parse(text)?.agentGateway; } catch (error) {
    // A torn file is only this module's concern when it names the gateway: guessing would run
    // work somewhere the operator did not choose.
    if (!text.includes('"agentGateway"')) return undefined;
    throw invalid(`${file} is not valid JSON, so its agentGateway setting cannot be read: ${error.message}`);
  }
}

const isFile = (file) => stat(file).then((entry) => entry.isFile(), () => false);

// Load the module `agentGateway.module` names. Its extension may be left out.
async function loadRuntimes(named) {
  let file = null;
  for (const name of [named, `${named}.mjs`, `${named}.js`, path.join(named, 'index.mjs')]) if (await isFile(name)) { file = name; break; }
  if (file == null) throw invalid(`agentGateway: there is no module at ${named}`);
  let loaded;
  try { loaded = await import(pathToFileURL(file).href); } catch (error) { throw invalid(`agentGateway: the module ${file} failed to load: ${error.message}`, error); }
  if (typeof loaded.createRuntimes !== 'function') throw invalid(`agentGateway: the module ${file} must export createRuntimes({ composePrompt, reportDegrade })`);
  return loaded.createRuntimes;
}

// placeRuntimes({ local }) → the same adapters, each session placed when it starts: with this
// program's own runtimes, with those of the module the machine names, or in the gateway service. The
// module and the service's client load only once a machine asks for them.
export function placeRuntimes({ local, composePrompt, reportDegrade, readSetting = readGatewaySetting, baseDir = () => path.dirname(settingFile(process.env)) }) {
  const placed = new Map();
  async function place(runtime) {
    const setting = await readSetting();
    if (setting === undefined) return local[runtime];
    const { resolveConnection } = await import('@aof/agent-gateway-client/connection');
    const connection = resolveConnection(setting, { baseDir: baseDir() });
    if (connection.mode === 'integrated' && connection.module == null) return local[runtime];
    const key = JSON.stringify(connection);
    if (!placed.has(key)) {
      placed.set(key, connection.mode === 'integrated'
        ? (await loadRuntimes(connection.module))({ composePrompt, reportDegrade })
        : (await import('@aof/agent-gateway-client/runtime-adapter')).createGatewayRuntimes({ connection, composePrompt, reportDegrade }));
    }
    const adapter = placed.get(key)[runtime];
    if (typeof adapter?.drive !== 'function') throw invalid(`agentGateway: ${connection.module} provides no "${runtime}" runtime`);
    return adapter;
  }
  const adapterFor = (runtime) => Object.freeze({
    capabilities: local[runtime].capabilities,
    async drive(brief, options = {}) {
      // An unattended launch starts the declared loop, not an agent. The loop's own sessions are placed.
      if (Object.hasOwn(options, 'unattended')) return local[runtime].drive(brief, options);
      let adapter;
      try { adapter = await place(runtime); } catch (error) {
        reportDegrade('agent-gateway', error);
        return { outcome: 'failed', failureReason: error.code ?? 'agent_error', sessionId: null, processStarted: false };
      }
      return adapter.drive(brief, options);
    },
    canResume: async (sessionId, options) => (await place(runtime)).canResume(sessionId, options),
    ...(local[runtime].cleanupThreads ? { async cleanupThreads(candidates, options) {
      const adapter = await place(runtime);
      if (!adapter.cleanupThreads) throw new Error("The configured agent gateway does not support Codex thread cleanup.");
      return adapter.cleanupThreads(candidates, options);
    } } : {}),
    ...(local[runtime].inspectCapabilities ? { inspectCapabilities: async (options) => (await place(runtime)).inspectCapabilities(options) } : {}),
  });
  return Object.fromEntries(Object.keys(local).map((runtime) => [runtime, adapterFor(runtime)]));
}

// Where the service listens on this machine, and where this machine's own sessions run. The service
// has an endpoint whatever the mode is.
async function gatewayPlan(env) {
  const [setting, { resolveConnection, serviceWanted }] = await Promise.all([readGatewaySetting({ env }), import('@aof/agent-gateway-client/connection')]);
  const options = { baseDir: path.dirname(settingFile(env)) };
  const { mode, module = null } = resolveConnection(setting, options);
  return { mode, module, service: serviceWanted(setting, options), connection: resolveConnection({ ...setting, mode: 'grpc' }, options) };
}

// For `mesh status`, which the desktop app polls: whether to run the service. It never fails the poll.
export async function gatewayServiceStatus({ env = process.env } = {}) {
  try {
    const setting = await readGatewaySetting({ env });
    if (setting === undefined) return { service: true };
    const { serviceWanted } = await import('@aof/agent-gateway-client/connection');
    return { service: serviceWanted(setting, { baseDir: path.dirname(settingFile(env)) }) };
  } catch (error) { return { service: false, error: error.message }; }
}

export async function probeAgentGateway({ env = process.env } = {}) {
  const { connection, ...plan } = await gatewayPlan(env);
  const { openGateway } = await import('@aof/agent-gateway-client/client');
  const gateway = openGateway(connection);
  try {
    const { contract, build, runtimes } = await gateway.info();
    return { ...plan, endpoint: gateway.endpoint, running: true, build, contract, runtimes: Object.keys(runtimes) };
  } catch (error) {
    return { ...plan, endpoint: gateway.endpoint, running: false, reason: error.code ?? 'gateway_unavailable' };
  } finally { await gateway.close(); }
}

// Run the service in this process → { endpoint, stop }.
export async function startAgentGateway({ build, log, env = process.env }) {
  const { connection } = await gatewayPlan(env);
  const { listen } = await import('@aof/agent-gateway-service/listen');
  return listen({ endpoint: connection.endpoint, tokenFile: connection.tokenFile, build, log });
}
