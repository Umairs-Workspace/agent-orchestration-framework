import { defaultWorkspace as _aofWorkspace } from "aof/workspace-services";
import { defaultApplication as _aofApplication } from "aof/default-application";
// The runtime files, the pins and the checkouts move a duplicate id onto the canonical one (224/02,
// tasks 00 and 01; ADR-002, ADR-003, ADR-006).
//
// Every case builds the participants from the application's own seams under an isolated
// AOF_GLOBAL_HOME: the loop records' homes, the checkout pin and path, the workspace loader and the
// one precedence `resolveWorkspaceId`. Records are written through their homes' own writers, and
// each identity check asks `resolveWorkspaceId` of a freshly loaded workspace, never the config text.
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { chmod, mkdir, mkdtemp, readFile, readdir, rm, stat, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createRekeyFileParticipants } from "@aof/mesh/rekey-file-participants";
import { workspaceDescriptorPath } from "@aof/mesh/global-node-registry";
import { resolveWorkspaceId, workspaceIdFromPath } from "@aof/mesh/workspace-identity";
import { writeRepoPublishedMarker } from "@aof/mesh/repo-marker";
import { spawnCliSync } from "../../support/cli-spawn.mjs";
const loadWorkspace = _aofWorkspace.work.loadWorkspace;
const globalMeshPaths = _aofApplication.paths.globalMeshPaths;
const askRequests = _aofApplication.loop.askRequest;
const stopRequests = _aofApplication.loop.stopRequest;
const { pinWorkspaceIdInCheckout, meshCheckoutPath } = _aofApplication.mesh.workerRepoAdmission;
const askMessages = _aofApplication.messaging.askMessages;

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..", "..");
const cliPath = path.join(repoRoot, "packages", "core", "bin", "aof.mjs");
const FROM = "a1";
const TO = "c9";
const AUGUST = "2026-08-01T10:00:00.000Z";
const SEPTEMBER = "2026-09-01T10:00:00.000Z";

const participantsFor = () => createRekeyFileParticipants({ globalMeshPaths, askRequests, stopRequests, askMessages, loadWorkspace, resolveWorkspaceId, pinWorkspaceIdInCheckout, meshCheckoutPath });

async function withHome(fn) {
  const root = await mkdtemp(path.join(os.tmpdir(), "aof-rekey-files-"));
  const home = path.join(root, "home");
  const env = { AOF_GLOBAL_HOME: home };
  const paths = globalMeshPaths({ env });
  const participants = participantsFor();
  try {
    return await fn({
      root,
      env,
      paths,
      plan: (from = FROM, to = TO) => participants.plan({ from, to, env }),
      apply: (from = FROM, to = TO) => participants.apply({ from, to, env }),
      descriptorFile: (id) => workspaceDescriptorPath(paths.workspacesRoot, id),
      asksDir: askRequests.loopAsksDir(env),
      stopsDir: stopRequests.loopStopsDir(env),
      resumesDir: stopRequests.loopResumesDir(env),
      startsDir: stopRequests.loopStartsDir(env),
    });
  } finally {
    await chmod(path.join(home, "mesh", "workspaces"), 0o755).catch(() => {});
    await rm(root, { recursive: true, force: true });
  }
}

// A descriptor written the way the registry snapshot writes one.
async function descriptor(file, { workspaceId, projectRoot = "/repo", publishedAt = AUGUST } = {}) {
  await mkdir(path.dirname(file), { recursive: true });
  await writeFile(file, `${JSON.stringify({ workspaceId, projectRoot, workDir: path.join(projectRoot, "wiki", "work"), name: "repo", meshEnabled: true, controlNode: null, cloneUrl: null, publishedAt, memberNodeIds: [] }, null, 2)}\n`);
}

async function project(root, { pin = null, marker = null } = {}) {
  const projectRoot = path.join(root, "repo");
  await mkdir(path.join(projectRoot, "wiki", "work"), { recursive: true });
  await mkdir(path.join(projectRoot, ".aof"), { recursive: true });
  const config = { name: "repo", work: { dir: "./wiki/work" }, review: { keep: true }, mesh: { enabled: true, ...(pin ? { workspaceId: pin } : {}) } };
  await writeFile(path.join(projectRoot, ".aof", "aof.config.json"), `${JSON.stringify(config, null, 2)}\n`);
  if (marker) await writeRepoPublishedMarker({ configPath: path.join(projectRoot, ".aof", "aof.config.json"), workspaceId: marker, now: AUGUST, projectRoot, gitRemoteExec: async () => ({ stdout: "https://github.com/acme/repo.git\n", stderr: "", status: 0 }) });
  return projectRoot;
}

async function resolves(projectRoot, env) {
  return resolveWorkspaceId(await loadWorkspace(projectRoot, undefined, { env }));
}

async function configOf(projectRoot) {
  return JSON.parse(await readFile(path.join(projectRoot, ".aof", "aof.config.json"), "utf8"));
}

async function exists(target) {
  return stat(target).then(() => true, () => false);
}

// Every file under `dir`, with its bytes, so "unchanged" means byte for byte.
async function snapshot(dir) {
  const out = {};
  async function walk(current) {
    for (const entry of await readdir(current, { withFileTypes: true }).catch(() => [])) {
      const full = path.join(current, entry.name);
      if (entry.isDirectory()) await walk(full);
      else out[path.relative(dir, full)] = await readFile(full, "utf8");
    }
  }
  await walk(dir);
  return out;
}

async function gitCheckout(dir, pin) {
  await mkdir(path.join(dir, ".aof"), { recursive: true });
  await mkdir(path.join(dir, "wiki", "work"), { recursive: true });
  await writeFile(path.join(dir, ".aof", "aof.config.json"), `${JSON.stringify({ name: "repo", work: { dir: "./wiki/work" }, mesh: { workspaceId: pin } }, null, 2)}\n`);
  const git = (...args) => execFileSync("git", args, { cwd: dir, encoding: "utf8", env: { ...process.env, GIT_AUTHOR_NAME: "t", GIT_AUTHOR_EMAIL: "t@t", GIT_COMMITTER_NAME: "t", GIT_COMMITTER_EMAIL: "t@t" } }).trim();
  git("init", "-q", "-b", "main");
  git("add", "-A");
  git("commit", "-q", "-m", "seed");
  return git;
}

export const workspaceRekeyFilesTests = [
  // ── task 00: the descriptor files and the loop records ──────────────────────────────────────
  {
    name: "workspace-rekey-files (224/02): E1 · A lone descriptor is renamed and rewritten",
    async run() {
      await withHome(async ({ apply, descriptorFile }) => {
        await descriptor(descriptorFile(FROM), { workspaceId: FROM, projectRoot: "/repo" });
        await apply();
        const moved = JSON.parse(await readFile(descriptorFile(TO), "utf8"));
        assert.equal(moved.workspaceId, TO);
        assert.equal(moved.projectRoot, "/repo");
        assert.equal(await exists(descriptorFile(FROM)), false);
      });
    },
  },
  {
    name: "workspace-rekey-files (224/02): E2 · A descriptor held under both ids keeps the canonical one",
    async run() {
      await withHome(async ({ apply, descriptorFile }) => {
        await descriptor(descriptorFile(FROM), { workspaceId: FROM, publishedAt: AUGUST });
        await descriptor(descriptorFile(TO), { workspaceId: TO, publishedAt: SEPTEMBER });
        const fromText = await readFile(descriptorFile(FROM), "utf8");
        const toText = await readFile(descriptorFile(TO), "utf8");
        const result = await apply();
        assert.equal(await readFile(descriptorFile(TO), "utf8"), toText);
        assert.equal(await exists(descriptorFile(FROM)), false);
        assert.deepEqual(result.losers.map((loser) => loser.row), [JSON.parse(fromText)]);
      });
    },
  },
  {
    name: "workspace-rekey-files (224/02): E3 · An ask keeps everything but its workspace",
    async run() {
      await withHome(async ({ root, env, apply, asksDir }) => {
        const asked = await askRequests.openAsk(asksDir, { runId: "r-1", ref: "224/02", workspaceId: FROM, question: "Which branch?", now: () => new Date(AUGUST) });
        await apply();
        const after = await askRequests.readAsk(asksDir, "r-1");
        assert.equal(after.workspaceId, TO);
        assert.deepEqual({ ...after, workspaceId: FROM }, asked, "question, state and answer unchanged");
        const projectRoot = await project(root, { pin: TO });
        const listed = spawnCliSync(process.execPath, [cliPath, "work", "questions", "--json"], { cwd: projectRoot, encoding: "utf8", env: { ...process.env, ...env, NODE_NO_WARNINGS: "1" } });
        assert.equal(listed.status, 0, listed.stderr);
        assert.match(listed.stdout, /"r-1"/, "aof work questions in a workspace that resolves c9 lists it");
      });
    },
  },
  {
    name: "workspace-rekey-files (224/02): E4 · A start request is renamed as well as rewritten",
    async run() {
      await withHome(async ({ apply, startsDir }) => {
        await stopRequests.requestLoopStart(startsDir, { scope: "224", workspaceId: FROM, by: "operator", now: () => new Date(AUGUST) });
        await apply();
        const [moved] = await stopRequests.readStartRequests(startsDir, { workspaceId: TO });
        assert.equal(moved.workspaceId, TO);
        assert.ok(await exists(path.join(startsDir, `${TO}--224.json`)));
        assert.equal(await exists(path.join(startsDir, `${FROM}--224.json`)), false);
      });
    },
  },
  {
    name: "workspace-rekey-files (224/02): E5 · A start request held under both ids keeps the canonical one",
    async run() {
      await withHome(async ({ apply, startsDir }) => {
        const older = await stopRequests.requestLoopStart(startsDir, { scope: "224", workspaceId: FROM, by: "operator", now: () => new Date(AUGUST) });
        await stopRequests.requestLoopStart(startsDir, { scope: "224", workspaceId: TO, by: "operator", now: () => new Date(SEPTEMBER) });
        const toText = await readFile(path.join(startsDir, `${TO}--224.json`), "utf8");
        const result = await apply();
        assert.deepEqual(await readdir(startsDir), [`${TO}--224.json`]);
        assert.equal(await readFile(path.join(startsDir, `${TO}--224.json`), "utf8"), toText);
        assert.deepEqual(result.losers.map((loser) => loser.row), [older]);
      });
    },
  },
  {
    name: "workspace-rekey-files (224/02): E6 · Another workspace's records are untouched",
    async run() {
      await withHome(async ({ apply, asksDir }) => {
        await askRequests.openAsk(asksDir, { runId: "r-1", ref: "1", workspaceId: FROM, question: "q", now: () => new Date(AUGUST) });
        await askRequests.openAsk(asksDir, { runId: "r-2", ref: "2", workspaceId: "b2", question: "q", now: () => new Date(AUGUST) });
        const before = await readFile(askRequests.askRequestPath(asksDir, "r-2"), "utf8");
        await apply();
        assert.equal(await readFile(askRequests.askRequestPath(asksDir, "r-2"), "utf8"), before);
      });
    },
  },
  ...["stop", "resume"].map((kind) => ({
    name: `workspace-rekey-files (224/02): Each loop record kind moves — ${kind}`,
    async run() {
      await withHome(async ({ apply, stopsDir, resumesDir }) => {
        if (kind === "stop") await stopRequests.requestLoopStop(stopsDir, { loopRunId: "lp-1", scope: "224", workspaceId: FROM, by: "operator", now: () => new Date(AUGUST) });
        else await stopRequests.requestLoopResume(resumesDir, { loopRunId: "lp-1", scope: "224", workspaceId: FROM, by: "operator", now: () => new Date(AUGUST) });
        await apply();
        const record = kind === "stop" ? await stopRequests.readStopRequest(stopsDir, "lp-1") : await stopRequests.readResumeRequest(resumesDir, "lp-1");
        assert.equal(record.workspaceId, TO);
      });
    },
  })),
  {
    name: "workspace-rekey-files (224/02): The preview writes nothing",
    async run() {
      await withHome(async ({ root, paths, plan, descriptorFile, asksDir, startsDir }) => {
        await descriptor(descriptorFile(FROM), { workspaceId: FROM });
        await askRequests.openAsk(asksDir, { runId: "r-1", ref: "1", workspaceId: FROM, question: "q", now: () => new Date(AUGUST) });
        await stopRequests.requestLoopStart(startsDir, { scope: "224", workspaceId: FROM, by: "operator", now: () => new Date(AUGUST) });
        const before = await snapshot(paths.meshRoot);
        const moves = (await plan()).filter((entry) => entry.kind === "move");
        assert.deepEqual(moves.map((entry) => entry.place).sort(), ["ask-requests", "start-requests", "workspaces/"]);
        assert.deepEqual(await snapshot(paths.meshRoot), before);
        assert.ok(root);
      });
    },
  },

  // ── task 01: the pin, the repo marker and the managed checkout ──────────────────────────────
  {
    name: "workspace-rekey-files (224/02): E7 · A pinned project is re-pinned",
    async run() {
      await withHome(async ({ root, env, apply, descriptorFile }) => {
        const projectRoot = await project(root, { pin: FROM });
        await descriptor(descriptorFile(FROM), { workspaceId: FROM, projectRoot });
        const before = await configOf(projectRoot);
        await apply();
        assert.equal(await resolves(projectRoot, env), TO);
        assert.deepEqual(await configOf(projectRoot), { ...before, mesh: { ...before.mesh, workspaceId: TO } });
      });
    },
  },
  {
    name: "workspace-rekey-files (224/02): E8 · A path-derived project gains its first pin",
    async run() {
      await withHome(async ({ root, env, apply, descriptorFile }) => {
        const projectRoot = await project(root);
        const derived = workspaceIdFromPath(projectRoot);
        await descriptor(descriptorFile(derived), { workspaceId: derived, projectRoot });
        assert.equal(await resolves(projectRoot, env), derived);
        await apply(derived, TO);
        assert.equal((await configOf(projectRoot)).mesh.workspaceId, TO);
        assert.equal(await resolves(projectRoot, env), TO);
      });
    },
  },
  {
    name: "workspace-rekey-files (224/02): E9 · The published marker names the canonical id",
    async run() {
      await withHome(async ({ root, apply, descriptorFile }) => {
        const projectRoot = await project(root, { pin: FROM, marker: FROM });
        await descriptor(descriptorFile(FROM), { workspaceId: FROM, projectRoot });
        const before = (await configOf(projectRoot)).mesh.repo;
        await apply();
        const after = (await configOf(projectRoot)).mesh.repo;
        assert.deepEqual(after, { ...before, workspaceId: TO });
        assert.equal(after.published, true);
      });
    },
  },
  {
    name: "workspace-rekey-files (224/02): E10 · A lone checkout is renamed and re-pinned",
    async run() {
      await withHome(async ({ env, apply }) => {
        const fromDir = meshCheckoutPath(FROM, { env });
        const git = await gitCheckout(fromDir, FROM);
        const head = git("rev-parse", "HEAD");
        await apply();
        const toDir = meshCheckoutPath(TO, { env });
        assert.equal(await exists(fromDir), false);
        assert.equal(execFileSync("git", ["rev-parse", "HEAD"], { cwd: toDir, encoding: "utf8" }).trim(), head, "the same commits");
        assert.equal(await resolves(toDir, env), TO);
      });
    },
  },
  {
    name: "workspace-rekey-files (224/02): E11 · A checkout under both ids blocks the apply",
    async run() {
      await withHome(async ({ root, env, paths, plan, apply, descriptorFile, asksDir }) => {
        await gitCheckout(meshCheckoutPath(FROM, { env }), FROM);
        await gitCheckout(meshCheckoutPath(TO, { env }), TO);
        const projectRoot = await project(root, { pin: FROM });
        await descriptor(descriptorFile(FROM), { workspaceId: FROM, projectRoot });
        await askRequests.openAsk(asksDir, { runId: "r-1", ref: "1", workspaceId: FROM, question: "q", now: () => new Date(AUGUST) });
        const [blocker] = (await plan()).filter((entry) => entry.kind === "blocker");
        assert.ok(blocker.message.includes(meshCheckoutPath(FROM, { env })) && blocker.message.includes(meshCheckoutPath(TO, { env })), "the blocker names both directories");
        const meshBefore = await snapshot(paths.meshRoot);
        const configBefore = await readFile(path.join(projectRoot, ".aof", "aof.config.json"), "utf8");
        const result = await apply();
        assert.equal(result.applied, false);
        assert.deepEqual(await snapshot(paths.meshRoot), meshBefore);
        assert.equal(await readFile(path.join(projectRoot, ".aof", "aof.config.json"), "utf8"), configBefore);
        assert.ok(await exists(meshCheckoutPath(FROM, { env })) && await exists(meshCheckoutPath(TO, { env })));
      });
    },
  },
  {
    name: "workspace-rekey-files (224/02): a project configured only at its root is a blocker, never given a second config",
    async run() {
      await withHome(async ({ root, env, plan, apply, descriptorFile }) => {
        const projectRoot = path.join(root, "repo");
        await mkdir(path.join(projectRoot, "wiki", "work"), { recursive: true });
        await writeFile(path.join(projectRoot, "aof.config.json"), `${JSON.stringify({ name: "repo", work: { dir: "./wiki/work" }, mesh: { workspaceId: FROM } }, null, 2)}\n`);
        await descriptor(descriptorFile(FROM), { workspaceId: FROM, projectRoot });
        assert.deepEqual((await plan()).filter((entry) => entry.kind === "blocker").map((entry) => entry.code), ["rekey-config-not-pinnable"]);
        assert.equal((await apply()).applied, false);
        assert.equal(await exists(path.join(projectRoot, ".aof")), false);
        assert.equal(await resolves(projectRoot, env), FROM);
      });
    },
  },
  {
    name: "workspace-rekey-files (224/02): The identity is written after every other file",
    async run() {
      await withHome(async ({ root, env, paths, apply, descriptorFile, asksDir }) => {
        const projectRoot = await project(root, { pin: FROM });
        await descriptor(descriptorFile(FROM), { workspaceId: FROM, projectRoot });
        await askRequests.openAsk(asksDir, { runId: "r-1", ref: "1", workspaceId: FROM, question: "q", now: () => new Date(AUGUST) });
        await chmod(paths.workspacesRoot, 0o555);
        await assert.rejects(apply(), "the descriptor rewrite fails");
        assert.equal(await resolves(projectRoot, env), FROM);
        await chmod(paths.workspacesRoot, 0o755);
        await apply();
        assert.equal(await resolves(projectRoot, env), TO);
        const named = Object.entries(await snapshot(paths.meshRoot)).filter(([file, text]) => file.includes(FROM) || text.includes(`"${FROM}"`));
        assert.deepEqual(named, [], "no file names a1");
      });
    },
  },
];
