import { randomBytes } from "node:crypto";
import { chmod, lstat, mkdir, rename, rm, unlink, writeFile } from "node:fs/promises";
import net from "node:net";
import path from "node:path";
import { grpc } from "@aof/agent-gateway-client/contract";
import { describeEndpoint } from "@aof/agent-gateway-client/connection";
import { createGatewayService } from "./service.mjs";

// The kernel's own limit on a socket path (sun_path), less its terminator.
const SOCKET_PATH_BYTES = process.platform === "linux" ? 107 : 103;
const fault = (code, message, cause) => Object.assign(new Error(message, cause == null ? {} : { cause }), { code });

const answers = (options) => new Promise((resolve) => {
  const socket = net.connect(options);
  socket.once("connect", () => { socket.destroy(); resolve(true); });
  socket.once("error", () => resolve(false));
});

async function privateFolder(folder) {
  await mkdir(folder, { recursive: true, mode: 0o700 });
  if (process.platform === "win32") return; // a user's profile folder already admits that user only
  const entry = await lstat(folder);
  if (!entry.isDirectory() || entry.uid !== process.getuid()) throw fault("gateway-folder-unsafe", `${folder} must be a folder this user owns`);
  if ((entry.mode & 0o077) !== 0) throw fault("gateway-folder-unsafe", `${folder} is open to other users; run: chmod 700 ${folder}`);
}

// A socket file left by a crash is removed only once nothing answers on it, and only if it is a socket.
async function clearSocket(file) {
  const entry = await lstat(file).catch((error) => { if (error.code === "ENOENT") return null; throw error; });
  if (entry == null) return;
  if (!entry.isSocket()) throw fault("gateway-socket-occupied", `${file} exists and is not a socket; it was left alone`);
  if (await answers({ path: file })) throw fault("gateway-already-running", `unix://${file} is already in use by another agent gateway`);
  await unlink(file);
}

async function writeToken(file, token) {
  await privateFolder(path.dirname(file));
  const draft = `${file}.${process.pid}`;
  await writeFile(draft, `${token}\n`, { mode: 0o600, flag: "wx" });
  await rename(draft, file);
}

const bind = (server, address) => new Promise((resolve, reject) => {
  server.bindAsync(address, grpc.ServerCredentials.createInsecure(), (error, port) => error ? reject(error) : resolve(port));
});

// listen({ endpoint, tokenFile }) → { endpoint, stop }. A port always gets a token, new at every
// start; it is written only after the port is ours, so a second gateway cannot replace the first's.
export async function listen({ endpoint, tokenFile = null, ...service }) {
  if (endpoint.kind === "unix") {
    if (Buffer.byteLength(endpoint.path) > SOCKET_PATH_BYTES) throw fault("gateway-socket-path", `The socket path is too long for this system (${SOCKET_PATH_BYTES} bytes): ${endpoint.path}`);
    await privateFolder(path.dirname(endpoint.path));
    await clearSocket(endpoint.path);
    const gateway = createGatewayService(service);
    await bind(gateway.server, `unix:${endpoint.path}`);
    await chmod(endpoint.path, 0o600);
    return { endpoint: describeEndpoint(endpoint), gateway, async stop(options) { const ended = await gateway.stop(options); await rm(endpoint.path, { force: true }); return ended; } };
  }
  if (tokenFile == null) throw fault("gateway-token-required", "A port needs a token file: any program on this machine can reach it");
  if (await answers({ host: endpoint.host, port: endpoint.port })) throw fault("gateway-already-running", `${describeEndpoint(endpoint)} is already in use`);
  const token = randomBytes(32).toString("hex");
  const gateway = createGatewayService({ ...service, token });
  try {
    await bind(gateway.server, `${endpoint.host}:${endpoint.port}`);
  } catch (error) {
    throw fault("gateway-port-in-use", `Cannot listen on ${describeEndpoint(endpoint)}: ${error.message}`, error);
  }
  try {
    await writeToken(tokenFile, token);
  } catch (error) {
    gateway.server.forceShutdown();
    throw error;
  }
  return { endpoint: describeEndpoint(endpoint), gateway, async stop(options) { const ended = await gateway.stop(options); await rm(tokenFile, { force: true }); return ended; } };
}
