import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import path from "node:path";
import test from "node:test";
import Ajv from "ajv";
import { renderContract } from "../generate-contract.mjs";
import { parseEndpoint, profileForPlatform, resolveConnection, serviceWanted } from "../src/connection.mjs";
import { decodeQuestion, decodeResult, encodeQuestion, encodeResult } from "../src/contract.mjs";

const homedir = path.resolve("/home/me");
const on = (platform, config) => resolveConnection(config, { platform, homedir, baseDir: path.join(homedir, ".aof") });

test("the system picks the profile, and Linux takes the socket one", () => {
  assert.deepEqual(["darwin", "linux", "win32"].map(profileForPlatform), ["macos", "macos", "windows"]);
  assert.deepEqual(on("darwin", { mode: "grpc" }), { mode: "grpc", profile: "macos", endpoint: { kind: "unix", path: path.join(homedir, ".agent-gateway/gateway.sock") }, connectTimeoutMs: 2000, tokenFile: null });
  assert.deepEqual(on("win32", { mode: "grpc" }), { mode: "grpc", profile: "windows", endpoint: { kind: "tcp", host: "127.0.0.1", port: 4190 }, connectTimeoutMs: 2000, tokenFile: path.join(homedir, ".agent-gateway/token") });
  assert.equal(on("darwin", { mode: "grpc", use: "windows" }).profile, "windows");
});

test("nothing set means integrated", () => {
  for (const config of [undefined, null, {}, { mode: "integrated" }]) assert.deepEqual(on("darwin", config), { mode: "integrated", module: null });
});

test("an integrated module is a path, from the setting's own folder when it is relative", () => {
  const at = (module) => on("darwin", { mode: "integrated", module }).module;
  assert.equal(at("../src/gateway/index"), path.join(homedir, "src/gateway/index"));
  assert.equal(at("~/gateway/index.mjs"), path.join(homedir, "gateway/index.mjs"));
  assert.equal(at(path.resolve("/opt/gateway.mjs")), path.resolve("/opt/gateway.mjs"));
});

test("the service is wanted unless it is turned off, whatever the mode", () => {
  for (const config of [undefined, {}, { mode: "grpc" }, { mode: "integrated", service: true }]) assert.equal(serviceWanted(config), true);
  assert.equal(serviceWanted({ mode: "grpc", service: false }), false);
  assert.throws(() => serviceWanted({ mode: "pigeon" }), { code: "agent-gateway-config-invalid" });
});

test("a profile changes only what it names", () => {
  const { endpoint, tokenFile } = on("win32", { mode: "grpc", profiles: { windows: { endpoint: "http://localhost:5000" } } });
  assert.deepEqual([endpoint.port, tokenFile], [5000, path.join(homedir, ".agent-gateway/token")]);
});

const REFUSED = {
  "an unknown mode": { mode: "carrier-pigeon" },
  "an unknown key": { mode: "grpc", endpoint: "unix:///x" },
  "an unknown profile key": { mode: "grpc", profiles: { macos: { host: "x" } } },
  "another machine": { mode: "grpc", profiles: { macos: { endpoint: "http://10.0.0.5:4190", tokenFile: "/t" } } },
  "every interface": { mode: "grpc", profiles: { macos: { endpoint: "http://0.0.0.0:4190", tokenFile: "/t" } } },
  "a relative socket": { mode: "grpc", profiles: { macos: { endpoint: "unix://gateway.sock" } } },
  "a bad timeout": { mode: "grpc", connectTimeoutMs: 0 },
  "a module that is not a path": { mode: "integrated", module: "some-package" },
  "a service that is not yes or no": { service: "off" },
  "a list": [],
};
// Rules that need more than one field at once, or a number's range, which the schema leaves to the code.
const REFUSED_BY_CODE = {
  "a port without a token": { mode: "grpc", use: "mine", profiles: { mine: { endpoint: "http://127.0.0.1:1" } } },
  "a profile that is not there": { mode: "grpc", use: "mine" },
  "a port out of range": { mode: "grpc", profiles: { macos: { endpoint: "http://127.0.0.1:70000", tokenFile: "/t" } } },
};
test("anything not understood is refused, never guessed", () => {
  for (const [name, config] of Object.entries({ ...REFUSED, ...REFUSED_BY_CODE })) assert.throws(() => on("darwin", config), { code: "agent-gateway-config-invalid" }, name);
  assert.throws(() => parseEndpoint("https://127.0.0.1:1"), { code: "agent-gateway-config-invalid" });
});

test("the JSON Schema agrees with the code", async () => {
  const validate = new Ajv().compile(JSON.parse(await readFile(new URL("../schema/connection.schema.json", import.meta.url), "utf8")));
  for (const [name, config] of Object.entries(REFUSED)) assert.equal(validate(config), false, name);
  for (const config of [{}, { mode: "integrated", module: "../gateway/index", service: false }, { mode: "grpc" }, { mode: "grpc", use: "windows", connectTimeoutMs: 5 }, { mode: "grpc", profiles: { macos: { endpoint: "unix://~/g.sock" }, windows: { endpoint: "http://127.0.0.1:4190", tokenFile: "~/t" } } }]) {
    assert.equal(validate(config), true, JSON.stringify(validate.errors));
    on("darwin", config);
  }
});

test("the generated descriptor is the .proto's", async () => {
  assert.equal(await readFile(new URL("../src/contract.generated.mjs", import.meta.url), "utf8"), renderContract(), "run: yarn workspace @aof/agent-gateway-client generate");
});

test("a result and a question survive the codec", () => {
  for (const result of [
    { outcome: "done", sessionId: "s" },
    { outcome: "failed", failureReason: "timeout", sessionId: null, processStarted: false },
    { outcome: "failed", failureReason: "blocked_screen", sessionId: "s", screen: { id: "trust" } },
    { outcome: "needs-input", sessionId: "s", question: { token: "t", text: "?", choices: [] }, processStarted: true },
  ]) assert.deepEqual(decodeResult(encodeResult(result)), result);
  for (const question of ["text", { token: "t", text: "x", choices: [{ label: "a" }] }]) assert.deepEqual(decodeQuestion(encodeQuestion(question)), question);
});
