import os from "node:os";
import path from "node:path";

// How a caller reaches the agent gateway: read from a plain object, never from a file. Which file
// holds it is the caller's decision. `mode` names a code adapter; the rest only configures it.
//
//   { "mode": "integrated", "module": "~/src/my-gateway/index" }
//   { "mode": "grpc", "use": "macos", "connectTimeoutMs": 2000,
//     "profiles": { "macos": { "endpoint": "unix://~/.agent-gateway/gateway.sock" } } }
//
// `integrated` runs sessions in the calling program, from `module` or from what the caller has built
// in. `service: false` tells whoever starts the gateway service on this machine not to.
//
// schema/connection.schema.json states the same rules for other languages; its test keeps them equal.
export const GATEWAY_MODES = Object.freeze(["integrated", "grpc"]);
export const DEFAULT_PROFILES = Object.freeze({
  macos: Object.freeze({ endpoint: "unix://~/.agent-gateway/gateway.sock" }),
  windows: Object.freeze({ endpoint: "http://127.0.0.1:4190", tokenFile: "~/.agent-gateway/token" }),
});
const LOOPBACK = new Set(["127.0.0.1", "[::1]", "localhost"]);
const CONFIG_KEYS = ["mode", "module", "service", "use", "connectTimeoutMs", "profiles"];
const PROFILE_KEYS = ["endpoint", "tokenFile"];

const object = (value) => value !== null && typeof value === "object" && !Array.isArray(value);
const text = (value) => typeof value === "string" && value.trim().length > 0;
function refuse(message) {
  return Object.assign(new Error(`agentGateway: ${message}`), { code: "agent-gateway-config-invalid" });
}
function closed(value, keys, where) {
  if (!object(value)) throw refuse(`${where} must be an object`);
  const unknown = Object.keys(value).filter((key) => !keys.includes(key));
  if (unknown.length > 0) throw refuse(`${where} has an unknown key "${unknown[0]}" (known: ${keys.join(", ")})`);
}

// Linux, WSL included, takes the socket profile: a Unix socket behaves there as it does on macOS.
export const profileForPlatform = (platform = process.platform) => platform === "win32" ? "windows" : "macos";

export function expandHome(value, homedir = os.homedir()) {
  return value === "~" ? homedir : /^~[\\/]/u.test(value) ? path.join(homedir, value.slice(2)) : value;
}

// parseEndpoint(value) → { kind: "unix", path } | { kind: "tcp", host, port }. Only this machine: a
// session's working directory means nothing on another one, and the port carries no encryption.
export function parseEndpoint(value, { homedir } = {}) {
  if (!text(value)) throw refuse("a profile needs an endpoint");
  if (value.startsWith("unix://")) {
    const file = expandHome(value.slice("unix://".length), homedir);
    if (!path.isAbsolute(file)) throw refuse(`the socket path in "${value}" must be absolute or start with ~/`);
    return Object.freeze({ kind: "unix", path: file });
  }
  const match = /^http:\/\/(\[[^\]]+\]|[^:/]+):(\d{1,5})\/?$/u.exec(value);
  if (!match) throw refuse(`"${value}" is not an endpoint; use unix://<path> or http://127.0.0.1:<port>`);
  const port = Number(match[2]);
  if (!LOOPBACK.has(match[1])) throw refuse(`"${value}" is not on this machine; only a loopback address is supported`);
  if (port < 1 || port > 65535) throw refuse(`"${value}" has no usable port`);
  return Object.freeze({ kind: "tcp", host: match[1] === "localhost" ? "127.0.0.1" : match[1], port });
}

// A module is named by path, so that reading the setting says exactly which code runs. A relative one
// starts at the folder of the file that holds the setting.
function modulePath(value, { homedir, baseDir }) {
  if (!text(value)) throw refuse("module must be a path");
  const file = expandHome(value, homedir);
  if (path.isAbsolute(file)) return path.normalize(file);
  if (!/^\.{1,2}[\\/]/u.test(file) || baseDir == null) throw refuse(`module "${value}" must be a path: absolute, or starting with ~/, ./ or ../`);
  return path.resolve(baseDir, file);
}

// serviceWanted(config) → whether this machine should run the gateway service. It is on unless it is
// turned off, whatever the mode: other programs may use it while this one runs integrated.
export function serviceWanted(config, options) {
  resolveConnection(config, options);
  return config?.service !== false;
}

// resolveConnection(config) → { mode: "integrated", module } or everything a grpc caller needs. It throws a
// coded error on anything it does not understand: a misread setting must not start work elsewhere.
export function resolveConnection(config, { platform = process.platform, homedir = os.homedir(), baseDir = null } = {}) {
  if (config == null) return Object.freeze({ mode: "integrated", module: null });
  closed(config, CONFIG_KEYS, "the setting");
  const mode = config.mode ?? "integrated";
  if (!GATEWAY_MODES.includes(mode)) throw refuse(`mode "${mode}" is not supported (${GATEWAY_MODES.join(" or ")})`);
  if (config.service !== undefined && typeof config.service !== "boolean") throw refuse("service must be true or false");
  const module = config.module === undefined ? null : modulePath(config.module, { homedir, baseDir });
  const own = config.profiles ?? {};
  if (!object(own)) throw refuse("profiles must be an object");
  const profiles = { ...DEFAULT_PROFILES };
  for (const [name, profile] of Object.entries(own)) {
    closed(profile, PROFILE_KEYS, `profile "${name}"`);
    if (profile.tokenFile !== undefined && !text(profile.tokenFile)) throw refuse(`profile "${name}": tokenFile must be a path`);
    profiles[name] = { ...profiles[name], ...profile };
    parseEndpoint(profiles[name].endpoint, { homedir });
  }
  if (config.use !== undefined && !text(config.use)) throw refuse("use must name a profile");
  const name = config.use ?? profileForPlatform(platform);
  if (!Object.hasOwn(profiles, name)) throw refuse(`use names "${name}", which is not a profile (${Object.keys(profiles).join(", ")})`);
  const connectTimeoutMs = config.connectTimeoutMs ?? 2_000;
  if (!Number.isSafeInteger(connectTimeoutMs) || connectTimeoutMs < 1) throw refuse("connectTimeoutMs must be a positive whole number");
  if (mode === "integrated") return Object.freeze({ mode, module });
  const endpoint = parseEndpoint(profiles[name].endpoint, { homedir });
  // Any program on the machine can reach a port, so a port always needs the token. A socket's folder
  // already admits this user only.
  if (endpoint.kind === "tcp" && !text(profiles[name].tokenFile)) throw refuse(`profile "${name}" uses a port, so it needs a tokenFile`);
  return Object.freeze({ mode, profile: name, endpoint, connectTimeoutMs,
    tokenFile: endpoint.kind === "tcp" ? expandHome(profiles[name].tokenFile, homedir) : null });
}

export const describeEndpoint = (endpoint) => endpoint.kind === "unix" ? `unix://${endpoint.path}` : `http://${endpoint.host}:${endpoint.port}`;
