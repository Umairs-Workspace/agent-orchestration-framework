import path from "node:path";
import { observeWorkTree } from "@aof/work/store/work-item-store";
import { processCostMeter } from "@aof/foundation/cost-meter";
import { resolvePeers as resolveFabricPeers } from "./fabric.mjs";

// THE NODE'S OWN STATUS, ANSWERED BY A PROCESS THAT IS ALREADY RUNNING (167/ADR-011).
//
// The desktop reads `aof mesh status --json` every few seconds. As a spawned command that costs a whole
// `aof` start each time: 13 CPU-seconds on a loaded machine, ~90% of it loading modules, for an answer
// that takes ~50 ms once they are loaded. So the `mesh ui` daemon the desktop already supervises answers
// it, from the SAME `mesh:status` command over the same directory. It is one data command still; only
// the process it runs in differs, and the desktop falls back to spawning it.
//
// Two things are held here that a one-shot command has no use for:
//   · the fabric's peer map for PEERS_TTL_MS, because reading it spawns `tailscale`;
//   · each item's run records for `--declarations`, dropped by the tree's own watch. Reading them all
//     took over 80 s on a machine with 6,000 of them, to learn that none had changed.

const PEERS_TTL_MS = 15 * 1000;
// A declarations answer slower than this is left out of the document, which the supervisor reads as
// "change nothing", and is handed over by a later ask.
const DECLARATIONS_WAIT_MS = 2 * 1000;
const DECLARATIONS_FRESH_MS = 10 * 1000;
// A watch can miss an event without saying so; no record is believed for longer than this.
const RUNS_SAFETY_MS = 60 * 60 * 1000;

// createRunRecordMemory({ readRuns }) → { retain(workDirs), list(workspace, read), readRuns(workDir, item),
// close() } — a watched tree's items, and the run records of each, read once and again only after
// something moved under them. A tree that cannot be watched is read as before, every time.
export function createRunRecordMemory({ readRuns, observe = observeWorkTree, reportDegrade, now = () => performance.now(), safetyMs = RUNS_SAFETY_MS }) {
  let closed = false;
  const trees = new Map(); // resolved workDir → { observation, stop, listed, items: Map<item dir, { runs, readAt }> }
  const dirs = new WeakMap(); // item → its resolved dir
  const forget = (key) => {
    const tree = trees.get(key);
    trees.delete(key);
    tree?.stop();
    tree?.observation.dispose();
  };
  const dirOf = (item) => {
    let dir = dirs.get(item);
    if (dir === undefined) dirs.set(item, dir = path.resolve(item.dir));
    return dir;
  };
  const moved = (tree, key, event, name) => {
    if (!tree.observation.settled()) tree.listed = null;
    // No name says anything may have moved. A `~` may be a Windows short name, which matches no item.
    if (name == null || name.includes("~")) return tree.items.clear();
    const parts = path.normalize(name).split(path.sep);
    parts.forEach((part, index) => { if (part === "runs") tree.items.delete(path.join(key, ...parts.slice(0, index))); });
    if (event !== "rename") return;
    // A folder made, moved or removed takes every item under it along.
    const at = path.join(key, ...parts);
    for (const dir of tree.items.keys()) if (dir === at || dir.startsWith(at + path.sep)) tree.items.delete(dir);
  };
  return {
    retain(workDirs) {
      if (closed) return; // a read still running when the daemon stops arms nothing
      const keep = new Set([...workDirs].map((dir) => path.resolve(dir)));
      for (const key of [...trees.keys()]) if (!keep.has(key)) forget(key);
      for (const key of keep) {
        if (trees.has(key)) continue;
        const tree = { observation: observe(key, { reportDegrade, meter: processCostMeter }), stop: null, listed: null, items: new Map() };
        tree.stop = tree.observation.subscribe((event, name) => moved(tree, key, event, name));
        trees.set(key, tree);
      }
    },
    // The listing is the files' to answer only where files hold the items; a board's is read every time.
    async list(workspace, read) {
      const tree = trees.get(path.resolve(workspace.workDir));
      const store = workspace.config?.work?.store;
      if (tree == null || (store !== undefined && store !== "files")) return read();
      if (tree.listed?.items != null && tree.observation.settled()) return tree.listed.items;
      // Placed BEFORE the read, as a run's is: an event that moves the tree meanwhile removes it.
      const listing = { items: null };
      tree.listed = listing;
      const items = await read();
      if (tree.observation.settled()) listing.items = items;
      return items;
    },
    async readRuns(workDir, item) {
      const tree = trees.get(path.resolve(workDir));
      if (tree == null || !tree.observation.watched()) return readRuns(item);
      const dir = dirOf(item);
      const held = tree.items.get(dir);
      if (held?.runs != null && now() - held.readAt < safetyMs) return held.runs;
      // Placed BEFORE the read, so an event while it runs removes it and the answer is not kept.
      const entry = { runs: null, readAt: now() };
      tree.items.set(dir, entry);
      const runs = await readRuns(item);
      entry.runs = runs;
      return runs;
    },
    close() {
      closed = true;
      for (const key of [...trees.keys()]) forget(key);
    },
  };
}

export function createNodeStatusReader({ loadWorkspace, meshStatusCommand, loadDeclarations, readRuns, reportDegrade }) {
  // openNodeStatus({ projectDir, configPath }) → { read({ declarations }), close() }
  function openNodeStatus({ projectDir, configPath, resolvePeers = resolveFabricPeers, now = () => performance.now(), declarationsWaitMs = DECLARATIONS_WAIT_MS, runMemory = createRunRecordMemory({ readRuns, reportDegrade }) }) {
    let peers = null; // { at, answer }
    const peersFor = (config, options) => {
      if (peers == null || now() - peers.at >= PEERS_TTL_MS) peers = { at: now(), answer: resolvePeers(config, options) };
      return peers.answer;
    };

    let flight = null;
    let ready = null; // { at, value } — an answer nobody has been handed yet
    const readDeclarations = async (workspace) => {
      const { supervisedDeclarations } = await loadDeclarations();
      const nodeId = typeof workspace.config?.mesh?.nodeId === "string" ? workspace.config.mesh.nodeId : null;
      return supervisedDeclarations(workspace, nodeId, new Date().toISOString(), { runMemory });
    };
    const declarationsFor = async (workspace) => {
      if (ready != null && now() - ready.at >= DECLARATIONS_FRESH_MS) ready = null;
      if (ready == null) {
        flight ??= readDeclarations(workspace)
          .then((value) => { ready = { at: now(), value }; }, (error) => reportDegrade?.("node-status-declarations", error))
          .finally(() => { flight = null; });
        let timer;
        await Promise.race([flight, new Promise((resolve) => { timer = setTimeout(resolve, declarationsWaitMs); })]);
        clearTimeout(timer);
      }
      const answer = ready?.value;
      ready = null;
      return answer;
    };

    return {
      async read({ declarations = false } = {}) {
        const workspace = await loadWorkspace(projectDir, configPath);
        const result = await meshStatusCommand.run({}, { workspace, resolvePeers: peersFor });
        const answer = declarations ? await declarationsFor(workspace) : undefined;
        return answer === undefined ? result : { ...result, declarations: answer };
      },
      close: () => runMemory.close(),
    };
  }
  return { openNodeStatus };
}
