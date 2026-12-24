import { stat } from "node:fs/promises";
import path from "node:path";
import { decodeJson, encodeJson, encodeQuestion, encodeResult } from "@aof/agent-gateway-client/contract";

const named = (value) => typeof value === "string" && value.length > 0;
const present = (value) => value != null && !Number.isNaN(value);

export function refusal(code, message) {
  return Object.assign(new Error(message), { code });
}

// The deadline fields a client left out stay out: the adapter's own defaults apply, not zero.
const deadlinesOf = (message) => {
  if (message == null) return undefined;
  const fields = ["startToCloseMs", "startupGraceMs", "heartbeatMs", "scheduleToCloseMs", "spentMs"].filter((key) => present(message[key]));
  return Object.fromEntries(fields.map((key) => [key, message[key]]));
};

async function admit(start, runtimes) {
  if (!Object.hasOwn(runtimes, start.runtime)) throw refusal("unsupported_runtime", `This gateway cannot start "${start.runtime}" (${Object.keys(runtimes).join(", ")})`);
  const directory = path.isAbsolute(start.cwd) && await stat(start.cwd).then((entry) => entry.isDirectory(), () => false);
  if (!directory) throw refusal("invalid_worktree", `The working directory ${JSON.stringify(start.cwd)} is not a directory on this machine`);
  try {
    return decodeJson(start.runtimeOptionsJson) ?? {};
  } catch (error) {
    throw refusal("invalid_request", `runtime_options_json is not JSON: ${error.message}`);
  }
}

// openSession(call, { createRuntimes, log, fail }) runs one session over one call; `fail(error)` ends the
// call with a refusal. The session never
// outlives its call: whatever ends the call stops the session, and `done` settles once it has gone.
export function openSession(call, { createRuntimes, log, fail }) {
  const controller = new AbortController();
  const waiting = new Map();
  let sequence = 0, open = true, terminate = null, write = null, started = false, label = "";

  const send = (event, value, ackRequired = false) => {
    if (!open) return null;
    sequence += 1;
    call.write({ sequence, ackRequired, [event]: value });
    return sequence;
  };
  // Resolves with the client's answer, and rejects when it could not record the event or has gone.
  const ask = (event, value) => new Promise((resolve, reject) => {
    const id = send(event, value, true);
    if (id == null) reject(refusal("client_gone", "the client has gone"));
    else waiting.set(id, { resolve, reject });
  });
  const reportDegrade = (code, error, context) => {
    const message = String(error?.message ?? error);
    log({ level: "warn", code, label, message });
    let contextJson = "";
    try { contextJson = encodeJson(context); } catch (unsendable) {
      log({ level: "warn", code, label, message: `its context could not be sent: ${unsendable.message}` });
    }
    send("diagnostic", { code: String(code), message, contextJson });
  };
  const close = () => {
    open = false;
    for (const { reject } of waiting.values()) reject(refusal("client_gone", "the client has gone"));
    waiting.clear();
    controller.abort();
  };

  const optionsFor = (start, extra) => ({
    ...extra,
    env: start.env,
    ...(named(start.model) || named(start.effort) ? { session: { ...(named(start.model) ? { model: start.model } : {}), ...(named(start.effort) ? { effort: start.effort } : {}) } } : {}),
    // Codex takes its model and effort as a phase choice when the caller resolved no plan of its own.
    ...(start.runtime === "codex" && extra.execution === undefined && extra.choices === undefined && (named(start.model) || named(start.effort))
      ? { choices: { build: { ...(named(start.model) ? { model: start.model } : {}), ...(named(start.effort) ? { effort: start.effort } : {}) } } } : {}),
    ...(named(start.advisorModel) ? { advisor: { model: start.advisorModel } } : {}),
    ...(named(start.resumeSessionId) ? { resumeSessionId: start.resumeSessionId } : {}),
    autonomous: start.autonomous,
    ...(present(start.commandDelayMs) ? { commandDelayMs: start.commandDelayMs } : {}),
    ...(start.deadlines == null ? {} : { deadlinePolicy: deadlinesOf(start.deadlines) }),
    ...(start.reportsLiveness ? { readHeartbeatAt: async () => await ask("livenessQuery", {}) ?? null } : {}),
    signal: controller.signal,
    onIdentity: (sessionId) => ask("identified", { sessionId }),
    onQuestion: (question) => ask("question", encodeQuestion(question)),
    onTurnStarted: (value) => ask("turnStarted", { nativeJson: encodeJson(value) }),
    onUsage: (value) => ask("usage", { nativeJson: encodeJson(value) }),
    // Claude's activity is its output, which the client already sees as `output`.
    onActivity: (value) => value?.type === "output" ? undefined : ask("activity", { nativeJson: encodeJson(value) }),
    onOutputChunk: (chunk, sessionId) => { send("output", { data: Buffer.from(String(chunk), "utf8"), ...(named(sessionId) ? { sessionId } : {}) }); },
    onNeedsInputPending: (pending) => { send("waitingForInput", { pending }); },
    onSessionStop: ({ phase, ...detail }) => { send("lifecycle", { phase: String(phase), detailJson: encodeJson(detail) }); },
    onSessionEnd: (sessionId) => { send("outputEnded", named(sessionId) ? { sessionId } : {}); },
    onPtyLive: (kill, input) => { terminate = kill; write = input; send("started", { acceptsInput: true }); },
    onProcessLive: (child) => {
      terminate = () => controller.abort();
      send("started", { acceptsInput: false, ...(Number.isSafeInteger(child?.pid) ? { pid: child.pid } : {}) });
    },
  });

  let finished;
  const done = new Promise((resolve) => { finished = resolve; });
  async function run(start) {
    label = start.label;
    try {
      const runtimes = createRuntimes({ reportDegrade });
      const { brief = {}, options = {} } = await admit(start, runtimes);
      log({ level: "info", code: "session-start", label, message: `${start.runtime} in ${start.cwd}` });
      const result = await runtimes[start.runtime].drive(
        { ...brief, itemRef: brief.itemRef ?? label, worktreeCwd: start.cwd, command: start.prompt ?? null },
        optionsFor(start, options));
      log({ level: "info", code: "session-end", label, message: [result.outcome, result.failureReason].filter(Boolean).join(" ") });
      send("result", encodeResult(result));
      if (open) call.end();
    } catch (error) {
      const code = named(error?.code) ? error.code : "agent_error";
      log({ level: "error", code, label, message: String(error?.message ?? error) });
      if (open) fail(refusal(code, String(error?.message ?? error)));
    } finally {
      open = false;
      finished();
    }
  }

  call.on("data", ({ message, ...body }) => {
    if (message === "start") {
      if (started) return;
      started = true;
      run(body.start);
    } else if (message === "ack") {
      const entry = waiting.get(body.ack.sequence);
      waiting.delete(body.ack.sequence);
      if (body.ack.error != null) entry?.reject(refusal("client_rejected", body.ack.error));
      else entry?.resolve(body.ack.value ?? null);
    } else if (message === "input") write?.(Buffer.from(body.input.data).toString("utf8"));
    else if (message === "cancel") controller.abort();
    else if (message === "terminate") terminate?.();
  });
  for (const event of ["end", "cancelled", "close", "error"]) call.on(event, () => {
    close();
    if (!started) finished();
  });
  return { stop: () => controller.abort(), done };
}
