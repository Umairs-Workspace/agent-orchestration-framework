import { readWorkItemView } from "@aof/work/store/work-item-store";
import { readItemMeta } from "@aof/work/records";

const nativeId = /^[\da-f]{8}-(?:[\da-f]{4}-){3}[\da-f]{12}$/iu;
const phaseOf = run => run.brief?.loop?.phase ?? run.brief?.phase;
const needsBuildContext = phase => ["build", "continue", "fix", "repair"].includes(phase);

// A fix can share the original build's thread. Every run using that thread
// must have settled, and a completed verify procedure can still decline an item.
export function archiveCandidates(item, runs, done) {
  const groups = new Map();
  for (const run of runs) {
    if (!nativeId.test(run.sessionId)) continue;
    if (!groups.has(run.sessionId)) groups.set(run.sessionId, []);
    groups.get(run.sessionId).push(run);
  }
  const candidates = [];
  for (const [threadId, owners] of groups) {
    const turnIds = [];
    const safe = owners.every(run => {
      const phase = phaseOf(run);
      const observation = run.brief?.runtimeObservation;
      if (run.itemRef !== item.ref || run.execution?.runtime !== "codex"
          || run.state !== "done" || run.outcome !== "done" || run.resumeAfter != null
          || run.asks?.some(ask => ask.answeredAt == null)
          || observation?.runtime !== "codex" || !Array.isArray(observation.turns) || !observation.turns.length
          || !(needsBuildContext(phase) ? done : ["refine", "review", "decision-review", "verify", "assess"].includes(phase))) return false;
      for (const turn of observation.turns) {
        if (turn.sessionId !== threadId || !turn.turnId || turn.reviews?.some(r => r.observationState === "pending")) return false;
        turnIds.push(turn.turnId);
      }
      return true;
    });
    if (safe) {
      const worktrees = owners.map(run => run.brief?.lane?.worktree).filter(value => typeof value === "string" && value);
      candidates.push({ threadId, itemRef: item.ref, turnIds, ...(worktrees.length ? { worktrees } : {}) });
    }
  }
  return candidates;
}

export function createSessionCleanup({ readRuns, cleanupThreads, reportDegrade, env }) {
  async function collect(item, view, current) {
    const runs = await readRuns(item);
    if (!runs.some(run => run.execution?.runtime === "codex" && nativeId.test(run.sessionId))) return [];
    const done = runs.some(run => needsBuildContext(phaseOf(run))) && (await readItemMeta(item, view)).status === "done";
    const candidates = archiveCandidates(item, runs, done);
    if (!current) return candidates;
    const builds = new Set(runs.filter(run => needsBuildContext(phaseOf(run))).map(run => run.sessionId));
    return candidates.filter(row => row.threadId === current.sessionId || (done && builds.has(row.threadId)));
  }

  async function cleanup(workspace, candidates, apply) {
    if (!candidates.length) return [];
    return cleanupThreads(candidates, { cwd: workspace.projectRoot, env, apply });
  }

  async function afterCompletion(item, record, workspace) {
    if (!workspace?.projectRoot || !item.dir || record.state !== "done"
        || record.execution?.runtime !== "codex" || !nativeId.test(record.sessionId)) return;
    try {
      const results = await cleanup(workspace, await collect(item, null, record), true);
      if (results.some(row => ["failed", "unavailable"].includes(row.status))) throw new Error("archive failed");
    } catch {
      reportDegrade("codex-thread-archive", new Error(`Could not archive Codex history for ${item.ref}. Retry with aof sessions cleanup --apply.`));
    }
  }

  const command = {
    id: "sessions:cleanup",
    input: { type: "object", properties: { apply: { type: "boolean" } }, additionalProperties: false },
    async run({ apply = false }, { workspace }) {
      const view = await readWorkItemView(workspace);
      const candidates = [];
      for (const item of view.items) {
        if (item.dir && item.number != null) candidates.push(...await collect(item, view));
      }
      return { apply, results: await cleanup(workspace, candidates, apply) };
    },
    cli: {
      route: ["sessions", "cleanup"],
      spec: {
        usage: "aof sessions cleanup [--apply] [--json]",
        flags: { apply: { type: "boolean", description: "archive eligible Codex threads (default is preview)" } },
      },
      argv(args, options = {}) {
        if (args.length) throw new Error("sessions cleanup takes no positional arguments");
        return { apply: options.apply === true };
      },
      render({ apply, results }) {
        return [apply ? "Codex cleanup" : "Preview only. Use --apply to archive eligible threads.",
          ...results.map(row => `${row.itemRef}  ${row.threadId}  ${row.status}`),
          results.length ? "" : "No completed Codex threads to check."].filter(Boolean).join("\n");
      },
      json: result => result,
    },
  };
  return { command, afterCompletion };
}
