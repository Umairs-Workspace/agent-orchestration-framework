import { stat } from "node:fs/promises";
import path from "node:path";
import { stripVTControlCharacters } from "node:util";
import { attemptDeadlines } from "@aof/contracts/loop-bounds";

export const PHASE_COMPLETION_CONTRACT = "Phase completion is independent of acceptance or a positive verdict. For every phase, including refine, continue and verify, completion means the requested procedure ran to its decision, all spawned agents finished, and the verdict and findings were recorded and routed. A declined acceptance, failed check, or request for developer rework is a completed procedure when its findings are recorded and routed; the item may remain unfinished. Report a phase failure only when the procedure could not be carried out. A blocking business question requiring an answer is needs_input instead of completion.";

// Arm the ceiling separately. Neither a stalled activity read nor a stream
// of fresh activity can delay it. All callbacks share one settlement guard.
export function armSessionDeadline({ clock, bounds, from = Date.now(), active, expire }) {
  const { checkMs, hardMs } = attemptDeadlines(bounds);
  let closed = false;
  let check;
  function clear() {
    closed = true;
    check?.clear();
    ceiling.clear();
  }
  function stop() {
    if (closed) return;
    clear();
    expire();
  }
  const ceiling = clock.setTimeout(stop, hardMs + 1, { from });
  async function inspect() {
    if (closed) return;
    try {
      if (!await active()) return stop();
    } catch {
      return stop();
    }
    if (!closed) check = clock.setTimeout(inspect, Math.min(checkMs, bounds.heartbeatMs || checkMs));
  }
  if (checkMs < hardMs) check = clock.setTimeout(inspect, checkMs + 1, { from });
  return { clear };
}

// Runtime policy ends at this boundary; adapters own their native lifecycle and cleanup.
export function createRuntimeSession({ adapters }) {
  const registered = new Map(Object.entries(adapters ?? {}));
  for (const [runtime, adapter] of registered) {
    if (typeof adapter?.drive !== "function") throw new TypeError(`${runtime}: adapter.drive is required`);
  }

  function capabilities(runtime) {
    return registered.get(runtime)?.capabilities ?? null;
  }

  async function inspectCapabilities(runtime, options = {}) {
    const adapter = registered.get(runtime);
    return typeof adapter?.inspectCapabilities === "function" ? adapter.inspectCapabilities(options) : capabilities(runtime);
  }

  async function canResume(runtime, sessionId, options = {}) {
    const adapter = registered.get(runtime);
    if (typeof sessionId !== "string" || !sessionId || typeof adapter?.canResume !== "function") return false;
    return adapter.canResume(sessionId, options);
  }

  async function drive(brief, options = {}) {
    const runtime = options.execution?.runtime ?? options.runtime ?? "claude";
    const adapter = registered.get(runtime);
    if (!adapter) return { outcome: "failed", failureReason: "unsupported_runtime", sessionId: null, processStarted: false };
    const controller = new AbortController();
    const abort = () => controller.abort(options.signal?.reason);
    options.signal?.addEventListener("abort", abort, { once: true });
    if (options.signal?.aborted) abort();
    let sessionId = null;
    let persistenceFailure = null;
    let pending = Promise.resolve();
    let releaseStop;
    const stopped = new Promise(resolve => { releaseStop = resolve; });
    controller.signal.addEventListener("abort", releaseStop, { once: true });
    if (controller.signal.aborted) releaseStop();
    const flush = () => Promise.race([pending.then(() => true), stopped.then(() => false)]);
    const publish = (kind, value) => {
      // Adapters may emit synchronously. Attach the rejection handler immediately, and
      // retain it here even when a legacy transport treats callback faults as advisory.
      pending = pending.then(async () => {
        if (persistenceFailure) return;
        if (kind === "Identity") sessionId = value;
        await options[`on${kind}`]?.(value);
      }).catch(() => {
        persistenceFailure ??= kind.toLowerCase();
        controller.abort();
      });
      return pending;
    };
    let result;
    try {
      result = await adapter.drive(brief, {
        ...options,
        signal: controller.signal,
        onIdentity: value => publish("Identity", value),
        onActivity: value => publish("Activity", value),
        onQuestion: value => publish("Question", value),
        onTurnStarted: value => publish("TurnStarted", value),
        onUsage: value => publish("Usage", value),
      });
      if (result?.outcome === "failed") controller.abort();
      if (!await flush()) return { ...result, outcome: "failed", failureReason: persistenceFailure ? "persistence_failed" : result?.failureReason ?? "abort", sessionId };
      if (result?.sessionId && result.sessionId !== sessionId) await publish("Identity", result.sessionId);
      // Wait for every event queued before terminal settlement, including unawaited
      // synchronous producers. Completion never outruns durable identity or questions.
      if (!await flush()) return { ...result, outcome: "failed", failureReason: persistenceFailure ? "persistence_failed" : "abort", sessionId };
      if (persistenceFailure) return { ...result, outcome: "failed", failureReason: "persistence_failed", persistenceEvent: persistenceFailure, sessionId };
      if (!["done", "failed", "needs-input"].includes(result?.outcome)) {
        return { outcome: "failed", failureReason: "invalid_session_result", sessionId };
      }
      return { ...result, sessionId: result.sessionId ?? sessionId };
    } catch {
      controller.abort();
      await flush();
      return { outcome: "failed", failureReason: persistenceFailure ? "persistence_failed" : "agent_error", sessionId, ...(persistenceFailure ? { persistenceEvent: persistenceFailure } : {}) };
    } finally {
      options.signal?.removeEventListener("abort", abort);
      controller.signal.removeEventListener("abort", releaseStop);
      controller.abort();
    }
  }

  return Object.freeze({ drive, capabilities, inspectCapabilities, canResume });
}

export function createClaudeSessionAdapter({ driveInteractiveClaudeSession, claudeProjectsDir, readAskQuestion, readPendingAsk }) {
  if (typeof driveInteractiveClaudeSession !== "function") throw new TypeError("Claude session driver is required");
  return Object.freeze({
    capabilities: Object.freeze({ transport: "pty", nativeIdentity: true, resume: true, questions: true, usage: false }),
    async canResume(sessionId, { cwd, env } = {}) {
      if (!/^[A-Za-z0-9_-]+$/.test(sessionId) || typeof cwd !== "string" || typeof claudeProjectsDir !== "function") return false;
      try {
        return (await stat(path.join(claudeProjectsDir({ cwd, env }), `${sessionId}.jsonl`))).isFile();
      } catch (error) {
        if (error.code === "ENOENT" || error.code === "ENOTDIR") return false;
        throw error;
      }
    },
    async drive(brief, options = {}) {
      const since = new Date().toISOString();
      let output = "";
      const result = await driveInteractiveClaudeSession(brief, {
        ...options,
        driver: options.driver ?? "claude",
        onSessionIdCaptured: async id => {
          await options.onIdentity?.(id);
          await options.onSessionIdCaptured?.(id);
        },
        onOutputChunk: (chunk, id) => {
          output = (output + stripVTControlCharacters(String(chunk))).slice(-8192);
          options.onActivity?.({ type: "output", sessionId: id });
          options.onOutputChunk?.(chunk, id);
        },
      });
      if (result?.outcome === "needs-input") {
        const lookup = { cwd: brief.worktreeCwd, env: options.env, sessionId: result.sessionId };
        const pending = options.heartbeat?.itemDir && readPendingAsk
          ? await readPendingAsk({ ...lookup, itemDir: options.heartbeat.itemDir, since }) : null;
        // Native records remain authoritative. The bounded four-line producer is
        // also available when the terminal sentinel arrives before its transcript.
        const terminalQuestion = output.match(/(?:^|\n)(Decision needed:[^\n]*\nOptions:[^\n]*\nI would pick:[^\n]*\nWhat the answer changes:[^\n]*)/g)?.at(-1)?.trim();
        const question = result.question ?? pending?.question ?? await readAskQuestion?.(lookup) ?? terminalQuestion ?? null;
        if (question != null) {
          await options.onQuestion?.(question);
          return { ...result, question };
        }
      }
      return result;
    },
  });
}
