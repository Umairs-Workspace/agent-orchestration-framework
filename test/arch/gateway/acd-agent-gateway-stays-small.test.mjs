// The agent gateway starts and drives claude and codex, and does nothing else. It is meant to be
// usable by programs that are not AOF, so what it depends on, loads and offers is a named list here,
// compared exactly in both directions. To grow the gateway, edit the list: the edit is the review.
// Something the gateway stops using has to leave the list too.
import assert from "node:assert/strict";
import { readFile, readdir } from "node:fs/promises";
import { createRequire } from "node:module";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { importSpecifiers } from "../../support/module-family.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..", "..");
const SERVICE = "apps/agent-gateway";
const ENTRIES = [`${SERVICE}/src/index.mjs`, `${SERVICE}/src/listen.mjs`];

const DEPENDENCIES = {
  "apps/agent-gateway": ["@aof/agent-gateway", "@aof/agent-gateway-client", "@aof/execution", "@grpc/grpc-js"],
  "packages/agent-gateway": ["@aof/contracts", "@aof/foundation", "@xterm/headless", "node-pty"],
  // The client has no @aof dependency, so another program can take it alone.
  "packages/agent-gateway-client": ["@grpc/grpc-js", "@grpc/proto-loader"],
};

// Every module of this repository the running service loads, by package. No work store, mesh, loop,
// board server or application core.
const LOADS = {
  "apps/agent-gateway": ["index", "listen", "runtimes", "service", "session"],
  "packages/agent-gateway": [
    "claude-transcripts", "claude-trust", "codex-app-server", "codex-events", "codex-executable", "codex-process-environment",
    "codex-protocol-profile", "providers", "pty", "runtime-session", "session-attachment", "session-driver",
    "terminal/claude-screens", "terminal/screen", "terminal/session-screen",
  ],
  "packages/agent-gateway-client": ["connection", "contract", "contract.generated"],
  // The vocabulary a session is started with: its model, effort and time limits.
  "packages/contracts": ["agent-mode", "error", "legacy-run-values", "loop-bounds", "tui-ready", "work-plan"],
  "packages/execution": ["otel-attribution", "runtime-selection", "session-model"],
  "packages/foundation": ["awake-clock"],
};
const LOADS_FROM_NPM = ["@grpc/grpc-js", "@grpc/proto-loader", "@xterm/headless", "node-pty"];

const CALLS = ["CanResume", "GetInfo", "InspectRuntime", "RunSession"];

// The one module of AOF that runs the service.
const HOST = "packages/core/src/application/agent-gateway.mjs";

const read = (file) => readFile(path.join(root, file), "utf8");
const isLocal = (specifier) => specifier.startsWith(".") || specifier === "aof" || specifier.startsWith("aof/") || specifier.startsWith("@aof/");
const packageName = (specifier) => specifier.split("/").slice(0, specifier.startsWith("@") ? 2 : 1).join("/");

// What loading `entries` brings in, deferred imports included. `extra` plants imports in the first entry.
async function reach(entries, extra = "") {
  const modules = new Map();
  const npm = new Set();
  async function visit(file, planted = "") {
    if (modules.has(file)) return;
    modules.set(file, null);
    if (!/\.[cm]?js$/u.test(file)) return;
    for (const { specifier } of importSpecifiers(await read(file) + planted)) {
      if (isLocal(specifier)) await visit(path.relative(root, createRequire(path.join(root, file)).resolve(specifier)).replaceAll("\\", "/"));
      else if (!specifier.startsWith("node:")) npm.add(packageName(specifier));
    }
  }
  for (const [index, entry] of entries.entries()) await visit(entry, index === 0 ? extra : "");
  return { modules: [...modules.keys()].sort(), npm: [...npm].sort() };
}

const expectedModules = Object.entries(LOADS).flatMap(([owner, names]) => names.map((name) => `${owner}/src/${name}.mjs`)).sort();

async function sourceFiles(directory) {
  const found = [];
  for (const entry of await readdir(path.join(root, directory), { withFileTypes: true })) {
    const file = `${directory}/${entry.name}`;
    if (entry.isDirectory()) {
      if (!["node_modules", "dist", "target", "test"].includes(entry.name)) found.push(...await sourceFiles(file));
    } else if (/\.[cm]?js$/u.test(entry.name)) found.push(file);
  }
  return found;
}

export const archTests = [
  {
    name: "arch/agent-gateway-stays-small: the gateway's three packages declare exactly the dependencies named here",
    async run() {
      for (const [owner, expected] of Object.entries(DEPENDENCIES)) {
        const manifest = JSON.parse(await read(`${owner}/package.json`));
        const declared = ["dependencies", "optionalDependencies", "peerDependencies"].flatMap((kind) => Object.keys(manifest[kind] ?? {})).sort();
        assert.deepEqual(declared, expected, `${owner}/package.json`);
      }
    },
  },
  {
    name: "arch/agent-gateway-stays-small: the running service loads exactly the modules named here",
    async run() {
      const { modules, npm } = await reach(ENTRIES);
      assert.deepEqual(modules, expectedModules);
      assert.deepEqual(npm, LOADS_FROM_NPM);
    },
  },
  {
    name: "arch/agent-gateway-stays-small: an import of the work store, static or deferred, is caught",
    async run() {
      for (const planted of ['\nimport "@aof/work/observe";\n', '\nawait import("@aof/work/observe");\n']) {
        // Resolved from a package that has it: the service itself no longer can.
        const { modules } = await reach(["packages/core/src/workspace.mjs"], planted);
        assert.ok(modules.includes("packages/work/src/observe.mjs"), planted.trim());
      }
      assert.ok(!expectedModules.some((file) => /^packages\/(work|work-loop|work-graph|mesh|server|core|knowledge|messaging)\//u.test(file)));
    },
  },
  {
    name: "arch/agent-gateway-stays-small: the service offers exactly the calls named here",
    async run() {
      const proto = await read("packages/agent-gateway-client/proto/agent_gateway.proto");
      assert.deepEqual([...proto.matchAll(/^\s*rpc\s+(\w+)/gmu)].map((match) => match[1]).sort(), CALLS);
      assert.equal([...proto.matchAll(/^service\s+\w+/gmu)].length, 1);
    },
  },
  {
    name: "arch/agent-gateway-stays-small: one module of AOF runs the service, and nothing else imports it",
    async run() {
      const importers = [];
      for (const file of [...await sourceFiles("packages"), ...await sourceFiles("apps")]) {
        if (file.startsWith(`${SERVICE}/`)) continue;
        if (importSpecifiers(await read(file)).some(({ specifier }) => packageName(specifier) === "@aof/agent-gateway-service")) importers.push(file);
      }
      assert.deepEqual(importers, [HOST]);
    },
  },
];
