import { EventEmitter } from "node:events";
import { openGateway, refusal } from "./client.mjs";
import { decodeJson, decodeQuestion, decodeResult, encodeJson } from "./contract.mjs";

// Presents the gateway as a runtime adapter: the same `drive`, `canResume` and `inspectCapabilities`
// that `@aof/agent-gateway`'s in-process adapters have, so a caller changes mode without changing
// code. Functions a caller passes in stay on this side; what they learn or answer crosses as data.
const DEADLINES = ["startToCloseMs", "startupGraceMs", "heartbeatMs", "scheduleToCloseMs", "spentMs"];
// Sent as they are, for the runtime's own adapter.
const RUNTIME_OPTIONS = ["heartbeat", "attribution", "execution", "codexBin", "choices", "timeoutMs", "requestTimeoutMs", "interruptMs", "closeMs", "livenessIntervalMs", "submitDelayMs", "readyCapMs", "acceptTimeoutMs", "resubmitAfterMs", "killConfirmationMs"];
const HANDLED = new Set([...RUNTIME_OPTIONS,
  "runtime", "driver", "env", "session", "advisor", "resumeSessionId", "autonomous", "commandDelayMs", "deadlinePolicy", "signal", "trustWorktree", "readHeartbeatAt",
  "onIdentity", "onSessionIdCaptured", "onActivity", "onQuestion", "onTurnStarted", "onUsage", "onOutputChunk", "onSessionEnd", "onSessionStop", "onNeedsInputPending", "onPtyLive", "onProcessLive",
  // A caller's own admission probe; the driver never reads it.
  "resumeSessionAvailable"]);
const STOP_GRACE_MS = 30_000;

const named = (value) => typeof value === "string" && value.length > 0;
const defined = (value) => Object.fromEntries(Object.entries(value).filter(([, entry]) => entry !== undefined && entry !== null));
const pick = (value, keys) => Object.fromEntries(keys.filter((key) => value?.[key] !== undefined).map((key) => [key, value[key]]));
const environment = (env) => Object.fromEntries(Object.entries(env ?? process.env).filter(([, value]) => value !== undefined).map(([key, value]) => [key, String(value)]));

// An option that cannot cross is refused, never dropped: a session must not run without something its
// caller asked for. A resume knows its own session id, so an id watch beside it says nothing new.
function unsupported(options) {
  return Object.keys(options).filter((key) => options[key] !== undefined && !HANDLED.has(key)
    && !(key === "watchTranscriptSessionId" && named(options.resumeSessionId)));
}

function startMessage(runtime, brief, options, prompt) {
  const { worktreeCwd, command, context, ...rest } = brief;
  return defined({
    runtime,
    cwd: worktreeCwd,
    prompt: prompt === "" ? null : prompt,
    env: environment(options.env),
    model: options.session?.model,
    effort: options.session?.effort,
    advisorModel: options.advisor?.model,
    resumeSessionId: named(options.resumeSessionId) ? options.resumeSessionId : null,
    autonomous: options.autonomous === true,
    commandDelayMs: options.commandDelayMs,
    deadlines: options.deadlinePolicy == null ? null : defined(pick(options.deadlinePolicy, DEADLINES)),
    reportsLiveness: typeof options.readHeartbeatAt === "function",
    label: brief.itemRef == null ? "" : String(brief.itemRef),
    runtimeOptionsJson: encodeJson({ brief: rest, options: pick(options, RUNTIME_OPTIONS) }),
  });
}

// createGatewayRuntimes({ connection, composePrompt, reportDegrade }) → { claude, codex }.
// `composePrompt(command, context)` is the caller's: the gateway receives finished text.
export function createGatewayRuntimes({ connection, composePrompt = (command) => command ?? "", reportDegrade = () => {}, gateway = openGateway(connection) }) {
  function adapter(runtime) {
    async function drive(brief, options = {}) {
      const stoppedReason = runtime === "codex" ? "abort" : "cancelled";
      const notStarted = (failureReason) => ({ outcome: "failed", failureReason, sessionId: null, processStarted: false });
      const refused = unsupported(options);
      if (refused.length > 0) {
        reportDegrade("agent-gateway", new Error(`the gateway cannot carry ${refused.join(", ")}; nothing was started`));
        return notStarted("gateway_unsupported_option");
      }
      if (runtime === "claude" && typeof options.trustWorktree === "function") {
        try { await options.trustWorktree(brief.worktreeCwd); } catch (error) { reportDegrade("agent-gateway", error); }
      }
      let call;
      try {
        call = await gateway.session();
      } catch (error) {
        reportDegrade("agent-gateway", error);
        return notStarted(error.code ?? "gateway_unavailable");
      }
      if (options.signal?.aborted) { call.cancel(); return notStarted(stoppedReason); }
      return follow(call, brief, options, { notStarted, stoppedReason });
    }

    function follow(call, brief, options, { notStarted, stoppedReason }) {
      return new Promise((resolve) => {
        let settled = false, sessionId = null, child = null, stopTimer = null;
        const send = (message) => { if (!settled) call.write(message); };
        // An observer's fault is its own: it never stops the session or another observer.
        const tell = (callback, ...args) => {
          try {
            const answer = callback?.(...args);
            if (typeof answer?.catch === "function") answer.catch((error) => reportDegrade("agent-gateway", error));
          } catch (error) { reportDegrade("agent-gateway", error); }
        };
        const answer = async (event, work) => {
          try {
            const value = await work();
            send({ ack: { sequence: event.sequence, ...(typeof value === "string" ? { value } : {}) } });
          } catch (error) {
            send({ ack: { sequence: event.sequence, error: String(error?.message ?? error) } });
          }
        };
        const settle = (result) => {
          if (settled) return;
          settled = true;
          clearTimeout(stopTimer);
          options.signal?.removeEventListener("abort", stop);
          child?.emit("close");
          resolve(result);
        };
        const stop = () => {
          if (stopTimer != null) return;
          send({ cancel: {} });
          // The gateway bounds its own stop. This only covers a gateway that no longer answers.
          stopTimer = setTimeout(() => { settle({ outcome: "failed", failureReason: stoppedReason, sessionId }); call.cancel(); }, STOP_GRACE_MS);
        };

        const handlers = {
          started({ pid = null, acceptsInput }) {
            const kill = () => send({ terminate: {} });
            if (acceptsInput) {
              tell(options.onPtyLive, kill, (bytes) => { send({ input: { data: Buffer.from(String(bytes), "utf8") } }); return { pid }; });
            } else {
              child = Object.assign(new EventEmitter(), { pid, kill });
              tell(options.onProcessLive, child);
            }
          },
          identified(value, event) {
            sessionId = value.sessionId;
            return answer(event, async () => { await options.onIdentity?.(sessionId); await options.onSessionIdCaptured?.(sessionId); });
          },
          output(value) {
            tell(options.onActivity, { type: "output", sessionId: value.sessionId ?? null });
            tell(options.onOutputChunk, Buffer.from(value.data).toString("utf8"), value.sessionId ?? null);
          },
          question: (value, event) => answer(event, () => options.onQuestion?.(decodeQuestion(value))),
          turnStarted: (value, event) => answer(event, () => options.onTurnStarted?.(decodeJson(value.nativeJson))),
          activity: (value, event) => answer(event, () => options.onActivity?.(decodeJson(value.nativeJson))),
          usage: (value, event) => answer(event, () => options.onUsage?.(decodeJson(value.nativeJson))),
          waitingForInput: (value) => tell(options.onNeedsInputPending, value.pending),
          livenessQuery: (_value, event) => answer(event, () => options.readHeartbeatAt?.()),
          lifecycle: (value) => tell(options.onSessionStop, { phase: value.phase, ...decodeJson(value.detailJson) }),
          diagnostic: (value) => reportDegrade(value.code, new Error(value.message), decodeJson(value.contextJson)),
          outputEnded: (value) => tell(options.onSessionEnd, value.sessionId ?? null),
          result(value) { settle(decodeResult(value)); call.end(); },
        };
        call.on("data", (event) => {
          const handler = handlers[event.event];
          if (handler) handler(event[event.event], event);
          // A newer gateway may send an event this program does not know. It must still be released.
          else if (event.ackRequired) send({ ack: { sequence: event.sequence } });
        });
        const lost = (error) => {
          if (settled) return;
          const cause = refusal(error, gateway.endpoint);
          reportDegrade("agent-gateway", cause);
          // The gateway's own refusal came before anything ran. A lost connection is reported as a
          // runtime that went away: the gateway stops a session whose call ends, so a retry is safe.
          settle(cause.code === "gateway_lost" ? { outcome: "failed", failureReason: "runtime_offline", sessionId, processStarted: true } : notStarted(cause.code));
        };
        call.on("error", lost);
        call.on("end", () => lost(new Error("the call ended without a result")));
        options.signal?.addEventListener("abort", stop, { once: true });
        send({ start: startMessage(runtime, brief, options, composePrompt(brief.command ?? (runtime === "codex" ? brief.procedure : null) ?? "", brief.context)) });
      });
    }

    const lookup = (options) => ({ runtime, cwd: options.cwd ?? "", env: environment(options.env), runtimeOptionsJson: encodeJson(pick(options, RUNTIME_OPTIONS)) });
    return Object.freeze({
      capabilities: Object.freeze({ transport: "agent-gateway" }),
      drive,
      inspectCapabilities: (options = {}) => gateway.inspectRuntime(lookup(options)),
      canResume: async (sessionId, options = {}) => named(sessionId) && await gateway.canResume({ ...lookup(options), sessionId }),
    });
  }
  return Object.freeze({ claude: adapter("claude"), codex: adapter("codex"), close: () => gateway.close() });
}
