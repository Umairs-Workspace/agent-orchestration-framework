// One golden step. Keep operational files in private directories created by this invocation.
import assert from "node:assert/strict";
import { mkdirSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { spawnCliSync } from "../../../support/cli-spawn.mjs";
import { workStreamLanes } from "../../work-stream.lane.mjs";
import { exportStream, isBoardStore, publishSeed, saveExport, seedProject } from "./file-adapter.mjs";

if (process.argv[1] && pathToFileURL(path.resolve(process.argv[1])).href === import.meta.url) {
  const [family, id] = process.argv.slice(2);
  const envelope = await runWorkStreamCase({ family, id, project: process.cwd(),
    globalHome: process.env.AOF_GLOBAL_HOME, store: process.env.AOF_WORK_STREAM_STORE });
  console.log(JSON.stringify(envelope));
}

export async function runWorkStreamCase({ family, id, project, globalHome, store, application, read, onLaunch }) {
  const scenario = workStreamLanes.find(lane => lane.id === family)?.scenarios.find(candidate => candidate.id === id);
  if (!scenario) throw Error(`unknown work-stream case ${family}/${id}`);
  const { entry, format } = scenario;
  // 209/05 — archiving is a local file mode operation: over a board that keeps the documents in the
  // repository every archive case is refused as local-only and leaves the stream as it found it. The
  // Linear template holds them (219/ADR-007), so there archive runs as in file mode and clears what the
  // board holds (219/08).
  const DOCUMENTS_ON_BOARD = new Set(["linear"]);
  const boardArchive = isBoardStore(store) && !DOCUMENTS_ON_BOARD.has(store) && entry.argv[0] === "archive";
  const mode = boardArchive ? "refuse" : entry.mode;
  const subject = path.join(project, "subject");
  const home = path.join(globalHome, "subject");
  const cli = fileURLToPath(new URL("../../../../packages/core/bin/aof.mjs", import.meta.url));
  function runCli(argv) {
    onLaunch?.(argv);
    return spawnCliSync(process.execPath, ["--import", new URL("./clock.mjs", import.meta.url).href, cli, ...argv], {
      cwd: subject, windowsHide: true, encoding: "utf8", maxBuffer: 8 * 1024 * 1024,
      // 216 — claude's trust config is the home's: never the machine's ~/.claude.json, whose state
      // (and a rewrite in flight) would otherwise decide whether doctor warns auto-approve-undeclared.
      env: { ...process.env, AOF_WORK_STREAM_STORE: store, AOF_GLOBAL_HOME: home, AOF_TEST_CLAUDE_HOME: home, NODE_NO_WARNINGS: "1", TZ: "UTC" },
    });
  }
  mkdirSync(subject);
  try {
    mkdirSync(home);
    try {
      const root = seedProject(subject, { ...entry, store: store });
      // 209/05 — a board-backed case starts from the seed published to its board, through the
      // public publication verb, exactly as a completed refinement would leave it.
      if (isBoardStore(store)) await publishSeed(subject, home, application);
      const before = exportStream(root);
      saveExport(project, "before", before);
      const argv = ["work", ...entry.argv, ...(format === "json" ? ["--json"] : [])];
      let exit = null;
      if (mode !== "seed") {
        const result = read ? await read(application, subject, argv) : runCli(argv);
        exit = result.status;
        const expected = boardArchive ? 1 : entry.exit?.[format] ?? (mode === "refuse" ? 1 : 0);
        assert.equal(exit, expected, `${family}/${id} ${argv.join(" ")}: ${result.error ?? ""}\n${result.stdout}\n${result.stderr}`);
        if (mode !== "write") {
          writeFileSync(path.join(project, "stdout"), result.stdout);
          writeFileSync(path.join(project, "stderr"), result.stderr);
        }
        if (format === "json") {
          const json = JSON.parse(result.stdout);
          if (boardArchive) assert.equal(json.code, "work-board-archive-local-only", id);
          else if (entry.code) assert.equal(json.code, entry.code, id);
          for (const phrase of boardArchive ? [] : entry.contains ?? []) assert.ok(JSON.stringify(json).includes(phrase), `${id} missing ${phrase}: ${result.stdout}`);
        }
      }
      const after = exportStream(root);
      if (mode !== "write") assert.deepEqual(after, before, `${id} changed the stream`);
      else assert.notDeepEqual(after, before, `${id} wrote nothing`);
      saveExport(project, "stream", after);
      for (const [index, query] of (boardArchive ? [] : entry.observe ?? []).entries()) {
        const argv = ["work", ...query.split(" "), "--json"];
        const reply = runCli(argv);
        assert.equal(reply.status, 0, `${query}: ${reply.stderr}`);
        const rows = JSON.parse(reply.stdout);
        assert.ok(Array.isArray(rows) && rows.length > 0, `${query} returned no rows`);
        const dir = path.join(project, `observation-${index + 1}`);
        mkdirSync(dir);
        writeFileSync(path.join(dir, "command.json"), JSON.stringify({ argv, exit: reply.status }, null, 2) + "\n");
        writeFileSync(path.join(dir, "stdout"), reply.stdout);
        writeFileSync(path.join(dir, "stderr"), reply.stderr);
        assert.deepEqual(exportStream(root), after, `${query} changed the stream`);
      }
      return { argv: mode === "seed" ? [] : argv, exit };
    } finally { rmSync(home, { recursive: true, force: true }); }
  } finally { rmSync(subject, { recursive: true, force: true }); }
}
