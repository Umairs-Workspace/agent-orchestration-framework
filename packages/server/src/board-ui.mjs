import path from "node:path";
import { isLoopbackHost, sendTaggedJson } from "./static-serve.mjs";

// Application services enter through explicit ports; constructing a transport binds no listener.
// 167/ADR-001 — `countRequest(route, clientHeader)` counts each `/api/work*` request on the
// process's cost meter; core supplies it, and its absence counts nothing.
// 172/ADR-001 §5 — `conversations` is the architect's headless session port (`deliver`, `subscribe`,
// `snapshot`); core composes it, and its absence answers the conversation route 503.
export function createBoardApi({ invoke, loadWorkspace, resolveCacheStalenessSeconds, countRequest = () => {}, watchDirectory = null, reportDegrade = () => {}, conversations = null }) {
// `/api/work*` — the work board's read-mostly HTTP API (milestone 03, story 01;
// re-homed onto the command core in milestone 08, story 02).
//
// This module owns the board's HTTP namespace (ADR-001): list / doc / tasks /
// validate / next / feedback, all under the frozen `/api/work` prefix. It is
// wired into the single `http.createServer` in `setup-ui.mjs` via one additive
// line; the terminal WebSocket (`/ws/terminal`) is a disjoint namespace on the
// same server.
//
// After the milestone-08 migration (ADR-003) this is a THIN FACE: each route is
// a `HTTP → invoke(id, input, { workspace }) → board-projection` adapter and
// carries ZERO operation logic of its own. The operations live in the command
// core (`./command-core.mjs` → `src/commands/*`); this module obtains the
// `workspace` and `invoke` it needs THROUGH that single registry door (ADR-004
// inv. 3 — its only operation-bearing import is `./command-core.mjs`). The board
// face's two jobs are TRANSPORT (read the JSON body, map the error/status
// envelope, own the unknown-route 404) and PATH DISPLAY (`displayPath`:
// relativise the command's basis-neutral raw paths to `projectRoot` + forward
// slashes — the milestone-03 wire, ADR-002).
// m43 / story 04 (ADR-006 + ADR-010/R4.1) — the staleness WINDOW is one number for the
// whole response, so it is an ENVELOPE concern and therefore a FACE concern: the board
// route states it once beside the rows, while `work:list`'s own result and `aof work list
// --json`'s flat array stay byte-identical. This is `validate.mjs`'s documented discipline
// ("Path display is a FACE adapter … the command result stays the richer envelope") applied
// in the other direction. The resolver is a pure config read — no operation logic follows
// it here, and the number itself has exactly one home (cache-provenance.mjs).
// 131/ADR-006 §3 — the one loopback predicate both faces' write admissions share.

// Returns true if the request was an `/api/work*` route (handled here), else
// false so the caller falls through to its own routing/404.
async function handleWorkApi(request, response, options = {}) {
  let requestUrl;
  try {
    requestUrl = new URL(request.url ?? "/", "http://127.0.0.1");
  } catch {
    return false;
  }

  const pathname = requestUrl.pathname;
  if (!pathname.startsWith("/api/work")) return false;
  countRequest(pathname, request.headers?.["x-aof-client"]);

  try {
    // Inside the try so a loadWorkspace throw lands in the catch below (mapping
    // error.status ?? 500 to a JSON error response) rather than escaping the
    // handler — the caller awaits this bare in the http.createServer callback.
    const workspace = await loadWorkspace(path.resolve(options.projectDir ?? process.cwd()));
    const ctx = { workspace };
    const params = requestUrl.searchParams;
    // Opt in without changing existing polling URLs or the default list wire shape.
    const delivery = request.headers?.["x-aof-delivery"] === "1" ? { includeDelivery: true } : {};
    if (pathname === "/api/work/list" || pathname === "/api/work/doc") {
      response.setHeader?.("vary", "X-AOF-Delivery");
    }

    if (request.method === "GET" && pathname === "/api/work/list") {
      // The list rows pass straight through — `dir` is already forward-slashed
      // by listStream, so no path projection is needed (ADR-002).
      // `mesh: true` — VERIFICATION (2026-07-25): the BOARD asks for the mesh-execution
      // overlay (is this item being executed by a worker, and where does that work live),
      // so a milestone a remote worker is building no longer reads `not-started` from this
      // node's own local frontmatter. Opt-in per call: the CLI's own `work:list` is
      // untouched. The overlay degrades to the local rows on any fault, so this cannot
      // fail the board.
      //
      // milestone 127 / ADR-006 §2 — `includeArchived`, the route's ONE new parameter, threads
      // `work:list`'s own `all` flag (the archive split is `listStream`'s, 127/ADR-002 §2). It
      // is a boolean flag read once: present as `1` or `true` it is ON, and any other value —
      // absent, `0`, empty, `yes` — is the absent state, because the board only ever sends `1`
      // or nothing and a face that refused `includeArchived=yes` would be inventing a
      // validation the command does not have. The face reads no row's flag and filters no
      // row: hidden-by-default is a property of the FETCH, decided by the command, never a
      // second predicate here. A route parameter is a FACE concern (43/ADR-010 R4.1), so
      // `aof work list --json` and `work:list`'s result stay byte-identical.
      const includeArchived = params.get("includeArchived");
      const all = includeArchived === "1" || includeArchived === "true";
      const rows = await invoke("work:list", { mesh: true, ...(all ? { all: true } : {}), ...delivery }, ctx);
      // m43 / story 04 — THE ENVELOPE. `{ items, stalenessSeconds, nodeId }`: the rows carry
      // the per-row FACTS (`reportedBy`, `syncedAt`), and the two things that are ONE fact
      // for the WHOLE response are stated once beside them.
      //
      //   `stalenessSeconds` — the window the reader applies to those facts. Per-row would
      //   let two rows in one response disagree about the same threshold, and a client-side
      //   default would be the "two predicates" defect in its most common form — so `ui/`
      //   carries neither.
      //
      //   `nodeId` — WHICH MACHINE IS SERVING THIS READ, so a row THIS node published can
      //   read `(this node)` (AC 11; DESIGN §1c "the control is simply one more writer into
      //   the cache"). It is the same shape of face change and for the same reason: a node
      //   identity is a property of the surface, not of a row, so per-row would be a second
      //   spelling of one fact — and `ui/` cannot derive it, because a row names its
      //   REPORTER, which is the fact being qualified rather than the qualifier.
      //
      // It is read the way the sibling FLEET face reads its own machine identity
      // (`mesh-ui-serve.mjs`'s `controlNodeId`): the raw optional-chain off the loaded
      // workspace, which is where `loadWorkspace` has already resolved the per-install
      // identity sidecar over the committed config. NOT `meshNodeIdOf` — that helper lives
      // in `src/commands/`, which no face and no lower module may import
      // (acd-work-ui-no-core-import, acd-command-layer-imports-downward). An unconfigured
      // machine states `null` and NO row is marked local: a board that does not know which
      // machine it is must not guess, and every row still names its reporter plainly.
      // 167/ADR-004 — the board polls this route, so it answers conditionally: an unchanged list is
      // a `304` with no body, never the whole list rebuilt, resent and re-rendered.
      sendTaggedJson(request, response, {
        items: rows,
        stalenessSeconds: resolveCacheStalenessSeconds(workspace.config),
        nodeId: workspace.config?.mesh?.nodeId ?? null,
      });
      return true;
    }

    if (request.method === "GET" && pathname === "/api/work/doc") {
      // milestone 133 (ADR-007 §2) — a dir-kind member (`TASKS`, `DIAGRAMS`) is forwarded, and ONLY
      // when the param is present and non-blank, so every request without one is byte-identical.
      const member = (params.get("member") ?? "").trim();
      const result = await invoke(
        "work:doc",
        { ref: (params.get("ref") ?? "").trim(), doc: (params.get("doc") ?? "").trim(), ...(member === "" ? {} : { member }), ...delivery },
        ctx
      );
      sendJson(response, 200, result);
      return true;
    }

    if (request.method === "GET" && pathname === "/api/work/tasks") {
      const result = await invoke("work:tasks", { ref: (params.get("ref") ?? "").trim() }, ctx);
      sendJson(response, 200, result);
      return true;
    }

    if (request.method === "GET" && pathname === "/api/work/run-status") {
      // The run read path (milestone 21, ADR-001): the thinnest route of the
      // family. `work:run-status` returns `{ ref, runs: RunRecord[] }` and the run
      // records carry REFS, not absolute paths (19/ADR-003) — so, unlike
      // validate/next/doctor, there is NO `displayPath` projection to perform. It
      // reads the query param, invokes the already-registered command through the
      // one registry door, and serialises the result UNCHANGED (zero operation
      // logic, no run-store import). Current-run state is the latest/in-flight
      // element of the SAME `runs[]` — the UI selects it; there is no second route.
      const result = await invoke("work:run-status", { ref: (params.get("ref") ?? "").trim() }, ctx);
      sendJson(response, 200, result);
      return true;
    }

    if (request.method === "GET" && pathname === "/api/work/validate") {
      const result = await invoke("work:validate", { scope: scopeParam(params) }, ctx);
      // Project each finding's raw-absolute path to projectRoot-relative +
      // forward-slashed — the milestone-03 board wire (ADR-002/003 face adapter).
      sendJson(response, 200, {
        findings: result.findings.map((finding) => ({
          path: displayPath(workspace.projectRoot, finding.path),
          problem: finding.problem,
        })),
      });
      return true;
    }

    if (request.method === "GET" && pathname === "/api/work/doctor") {
      // The health lane's board face (15/ADR-001/ADR-002): a thin pass-through —
      // invoke work:doctor through the registry, then project each finding's
      // raw-absolute path to projectRoot-relative + forward-slashed (the board
      // displayPath wire). The board NEVER gates: there is no --strict here (a
      // board cannot fail CI), so `?strict` is inert and the envelope carries no
      // exit/gate field — just the advisory finding set.
      const result = await invoke("work:doctor", { scope: scopeParam(params) }, ctx);
      sendJson(response, 200, {
        findings: result.findings.map((finding) => ({
          code: finding.code,
          severity: finding.severity,
          path: displayPath(workspace.projectRoot, finding.path),
          message: finding.message,
        })),
      });
      return true;
    }

    if (request.method === "GET" && pathname === "/api/work/next") {
      const result = await invoke("work:next", { scope: scopeParam(params) }, ctx);
      // Project the next item's raw-absolute path (when present) to
      // projectRoot-relative + forward-slashed — the milestone-03 board wire.
      const payload = { ...result };
      if (typeof payload.path === "string") {
        payload.path = displayPath(workspace.projectRoot, payload.path);
      }
      // m65 / story 01 — the ready set rides the SAME envelope and takes the SAME
      // projection, per member. The head's keys are untouched (this route's frozen
      // contract), so a board that reads `body.path` today reads it unchanged; a board
      // that later renders the whole set gets every member in one basis, not two.
      if (Array.isArray(payload.readySet)) {
        payload.readySet = payload.readySet.map((member) =>
          typeof member?.path === "string"
            ? { ...member, path: displayPath(workspace.projectRoot, member.path) }
            : member);
      }
      sendJson(response, 200, payload);
      return true;
    }

    // THE WRITE ROUTES match on PATHNAME first, so a non-POST to one answers 405 naming POST
    // (131/04, the fleet's posture), and every one passes `admitWriteRequest` before its body is
    // read.
    //
    // THE phase doors (build 2026-07-26; refine/verify m42 wave (b) — the
    // one-door completion): "do this act, optionally naming where". Each may mint
    // an assignment. ONE implementation (handlePhaseDoor below); the routes are spelled
    // explicitly so the registry-derived route-coverage gate can see each literal.
    // Each door is AWAITED where it returns: a bare `return` of its promise would let a body-reader
    // refusal escape the catch below as an unhandled rejection (131/04 found it on a non-object body).
    const handlePhaseDoor = async (phase) => {
      if (!admitWriteRequest(request, response)) return true;
      const body = await readJsonBody(request);
      // Only ref/node are lifted off the body — the command decides everything else.
      const result = await invoke(
        `work:${phase}`,
        { ref: body.ref, ...(body.node ? { node: body.node } : {}) },
        ctx
      );
      sendJson(response, 200, result);
      return true;
    };
    if (pathname === "/api/work/build") {
      return await handlePhaseDoor("build");
    }
    if (pathname === "/api/work/refine") {
      return await handlePhaseDoor("refine");
    }
    if (pathname === "/api/work/verify") {
      return await handlePhaseDoor("verify");
    }

    // m43 / story 04 (ADR-010/R4.2) — THE RESYNC DOOR. A POST rather than a GET because it
    // causes a node→node request to leave this machine, and it passes the SAME admission the
    // phase doors do for the same reason. It is not a board WRITE: the
    // face still writes no file and spawns nothing; the command writes one request row for
    // the control daemon's own tick to drain.
    //
    // The answer is a CODED OUTCOME DOCUMENT at 200, never an error envelope — the offline
    // owner is the LIKELY case here (the row is stale precisely because its owner stopped
    // reporting), so it is a designed state the surface renders, not a fault it reports. The
    // face therefore passes the command's document through verbatim: `{ ok, code, ref, node,
    // message }`, which is exactly what `mesh:recover-push` established.
    if (pathname === "/api/work/resync") {
      if (!admitWriteRequest(request, response)) return true;
      const body = await readJsonBody(request);
      const result = await invoke("work:resync", { ref: body.ref }, ctx);
      sendJson(response, 200, result);
      return true;
    }

    if (pathname === "/api/work/feedback") {
      // Behind admission since 131/04: it writes a record doc, so a cross-site page must not
      // reach it any more than the doors.
      if (!admitWriteRequest(request, response)) return true;
      // readJsonBody is the HTTP-body transport reader (its payload-too-large /
      // empty-json / malformed-json errors are HTTP-body concerns, not operation
      // logic — they stay in the face). The default actor "you" now lives in the
      // command, so the raw body.actor passes straight through.
      const body = await readJsonBody(request);
      const result = await invoke(
        "work:feedback",
        { ref: body.ref, note: body.note, actor: body.actor, refs: body.refs },
        ctx
      );
      sendJson(response, 200, result);
      return true;
    }

    // 131/04 (ADR-006 §3) — THE ANSWER. The board's answer is the same act as the CLI's: one
    // invoke of `work:answer`, whose document is sent verbatim and whose refusals keep their code
    // and status. Only `ref`, `text` and `actor` are lifted off the body; `via` is always
    // "board", so a forged `via`, `by` or `now` never reaches the verb.
    if (pathname === "/api/work/answer") {
      if (!admitWriteRequest(request, response)) return true;
      const body = await readJsonBody(request);
      const result = await invoke("work:answer", { ref: body.ref, text: body.text, as: body.actor, via: "board" }, ctx);
      sendJson(response, 200, result);
      return true;
    }
  } catch (error) {
    // The command (and the body reader) throw Errors carrying the same
    // `.code`/`.status` the board set inline before the migration, so the
    // `{ ok:false, error, code }` envelope + status mapping is preserved
    // byte-for-byte (ADR-003): invalid-doc/missing-ref/missing-note/
    // unsupported-target → 400, ref-not-found → 404, payload-too-large → 413,
    // empty-json/malformed-json → 400.
    sendApiError(response, error.status ?? 500, error.message, error.code ?? "work-api-failed");
    return true;
  }

  // An unknown `/api/work*` route: own the response with a 404 so the caller's
  // generic guard does not also try to respond. (A routing concern, not an
  // operation — it stays in the face, ADR-003.)
  sendApiError(response, 404, "Work API route not found.", "not-found");
  return true;
}

// `/api/diagram/file` — milestone 133 (133/VERIFICATION F-133-02). A committed diagram file of an
// item, served BY BYTES for the pasted block's `Source · PNG` links, which otherwise resolve against
// the board's own URL and 404. It sits OUTSIDE `/api/work` because that namespace is in bijection
// with the `work:*` commands (15/ADR-005); this one maps `/api/diagram/<verb>` onto `diagram:<verb>`
// the same way, and is wired into the one server by one additive line in `setup-ui.mjs`.
//
// The generator's HTML is not the operator's own record, so every answer carries
// `Content-Security-Policy: sandbox`: the page opens in an opaque origin with no script, and cannot
// reach this board's origin or its API. GET only; anything else falls through to the server's 404.
async function handleDiagramApi(request, response, options = {}) {
  let requestUrl;
  try {
    requestUrl = new URL(request.url ?? "/", "http://127.0.0.1");
  } catch {
    return false;
  }
  // The opt-out seam. A project with diagrams off answers `editor: false`; a build WITHOUT the
  // diagrams package has no `diagram:capability` at all, and that is the same answer with
  // `absent: true` — the board hides Edit draft either way and never loads the editor chunk.
  if (request.method === "GET" && requestUrl.pathname === "/api/diagram/capability") {
    response.setHeader("cache-control", "no-store");
    try {
      const workspace = await loadWorkspace(path.resolve(options.projectDir ?? process.cwd()));
      const result = await invoke("diagram:capability", {}, { workspace });
      sendJson(response, 200, result); return true;
    } catch (error) {
      if (/^Unknown command id "diagram:capability"/u.test(error?.message ?? "")) {
        sendJson(response, 200, { absent: true, enabled: false, editor: false, generator: "off" }); return true;
      }
      sendApiError(response, error.status ?? 500, error.message, error.code ?? "diagram-capability-api-failed"); return true;
    }
  }
  if (request.method === "GET" && requestUrl.pathname === "/api/diagram/events") return streamDiagramEvents(request, response, options, requestUrl.searchParams);
  if (requestUrl.pathname === "/api/diagram/conversation") return deliverConversation(request, response, options, requestUrl.searchParams);
  if (requestUrl.pathname === "/api/diagram/scene") {
    response.setHeader("cache-control", "no-store");
    try {
      const workspace = await loadWorkspace(path.resolve(options.projectDir ?? process.cwd()));
      const ctx = { workspace };
      const params = requestUrl.searchParams;
      if (request.method === "GET") {
        const result = await invoke("diagram:scene", { ref: (params.get("ref") ?? "").trim(), file: (params.get("file") ?? "").trim(), action: "read" }, ctx);
        sendJson(response, 200, result); return true;
      }
      if (!admitWriteRequest(request, response)) return true;
      const body = await readJsonBody(request, 16_000_000);
      const result = await invoke("diagram:scene", { ...body, ref: (params.get("ref") ?? body.ref ?? "").trim(), file: (params.get("file") ?? body.file ?? "").trim() }, ctx);
      sendJson(response, 200, result); return true;
    } catch (error) { sendApiError(response, error.status ?? 500, error.message, error.code ?? "diagram-scene-api-failed"); return true; }
  }
  if (request.method !== "GET" || requestUrl.pathname !== "/api/diagram/file") return false;
  try {
    const workspace = await loadWorkspace(path.resolve(options.projectDir ?? process.cwd()));
    const params = requestUrl.searchParams;
    const result = await invoke(
      "diagram:file",
      { ref: (params.get("ref") ?? "").trim(), file: (params.get("file") ?? "").trim() },
      { workspace }
    );
    if (!result.present) {
      const where = result.onThisNode ? "is not in this item" : `is not on this node${result.reportedBy ? ` — ${result.reportedBy} holds it` : ""}`;
      send(response, 404, "text/plain; charset=utf-8", `${result.file} ${where}.`);
      return true;
    }
    response.writeHead(200, {
      "content-type": result.contentType,
      "content-security-policy": "sandbox",
      "x-content-type-options": "nosniff",
      "cache-control": "no-store",
    });
    response.end(Buffer.from(result.body, "base64"));
  } catch (error) {
    sendApiError(response, error.status ?? 500, error.message, error.code ?? "diagram-api-failed");
  }
  return true;
}

// `/api/diagram/conversation` — milestone 172 / ADR-002 §1. The editor names a request id (or none, for
// the batch review); the face asks `diagram:scene --action session` what to type and which tools to
// allow — refusing a request id the diagram does not hold — and hands that, keyed by ref and file and
// run in the project root, to the `conversations` port. The browser never sends the invocation: the
// server derives it from a request it holds. No port answers 503 `architect-session-unavailable`.
const CONVERSATION_UNAVAILABLE = "architect-session-unavailable";
const conversationKey = (answer) => `${answer.ref}\n${answer.file}`;
async function deliverConversation(request, response, options, params) {
  response.setHeader("cache-control", "no-store");
  try {
    if (!admitWriteRequest(request, response)) return true;
    const body = await readJsonBody(request);
    if (!conversations) { sendApiError(response, 503, "This board was started without an architect session.", CONVERSATION_UNAVAILABLE); return true; }
    const workspace = await loadWorkspace(path.resolve(options.projectDir ?? process.cwd()));
    const target = { ref: (params.get("ref") ?? "").trim(), file: (params.get("file") ?? "").trim() };
    const session = await invoke("diagram:scene", { ...target, action: "session", ...(body.requestId !== undefined ? { requestId: body.requestId } : {}) }, { workspace });
    const cwd = workspace.projectRoot ?? path.resolve(options.projectDir ?? process.cwd());
    const { outcome } = await conversations.deliver(conversationKey(session), { cwd, text: session.invocation, requestId: session.requestId, tools: session.tools });
    sendJson(response, 200, { outcome, requestId: session.requestId });
  } catch (error) {
    sendApiError(response, error.status ?? (error.code === CONVERSATION_UNAVAILABLE ? 503 : 500), error.message, error.code ?? "diagram-conversation-api-failed");
  }
  return true;
}

// `/api/diagram/events` — milestone 171 / ADR-003. One "look now" stream per open diagram: an event
// says only WHAT moved (`review` or `scene`) with the stamp that moved, never a record, so the editor
// re-reads through `proposals` and `read` and the records keep one reader. The face names no diagram
// path: `diagram:scene --action stamp` answers the stamps and the directories to watch. It watches
// those (recursively), re-stamps 150 ms after the last change and every 30 s as a safety, ticks every
// 2 s instead when no watch can start (167/ADR-009's pattern), and keeps a quiet stream open with a
// comment line every 25 s. Everything it armed closes with the connection. The timers and the watch
// are the caller's to inject (`options.timers`, `options.watch`), so a suite drives them by hand; the
// production watcher and the degrade reporter arrive with the API (`watchDirectory`, `reportDegrade`) from
// core's binding, so this transport imports no filesystem of its own (ADR-004 inv.3). With no watcher it ticks.
// 172/ADR-002 §3 — the same stream carries the architect's live turn: while the editor is connected it
// subscribes the `conversations` port for its diagram and forwards each event as a `conversation`
// event, opening with the session's snapshot so an editor that connects mid-answer catches up.
const EVENTS_DEBOUNCE_MS = 150;
const EVENTS_SAFETY_MS = 30_000;
const EVENTS_TICK_MS = 2_000;
const EVENTS_KEEPALIVE_MS = 25_000;
async function streamDiagramEvents(request, response, options, params) {
  const timers = options.timers ?? { setTimeout, clearTimeout, setInterval, clearInterval };
  const watch = options.watch ?? watchDirectory;
  const degraded = (error) => reportDegrade("diagram-events", error);
  const target = { ref: (params.get("ref") ?? "").trim(), file: (params.get("file") ?? "").trim() };
  let ctx;
  let last;
  try {
    ctx = { workspace: await loadWorkspace(path.resolve(options.projectDir ?? process.cwd())) };
    last = await invoke("diagram:scene", { ...target, action: "stamp" }, ctx);
  } catch (error) {
    // A build without the diagrams package has no stream; the editor stays on its poll.
    if (/^Unknown command id "diagram:scene"/u.test(error?.message ?? "")) { sendApiError(response, 404, "Diagram events are not available.", "not-found"); return true; }
    sendApiError(response, error.status ?? 500, error.message, error.code ?? "diagram-events-api-failed"); return true;
  }
  let closed = false;
  let running = false;
  let again = false;
  let debounce = null;
  let tick = null;
  let safety = null;
  let keepalive = null;
  const watchers = [];
  let leave = null;
  // The response closes when the client goes (a request's own close can fire once its empty body is read).
  response.on("close", () => {
    closed = true;
    if (leave) { leave(); leave = null; }
    for (const handle of [safety, keepalive, tick]) if (handle) timers.clearInterval(handle);
    if (debounce) timers.clearTimeout(debounce);
    for (const watcher of watchers) { try { watcher.close(); } catch (error) { degraded(error); } }
  });
  response.writeHead(200, { "content-type": "text/event-stream; charset=utf-8", "cache-control": "no-store", connection: "keep-alive", "x-accel-buffering": "no" });
  const emit = (event, data) => { if (!closed) response.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`); };
  const revisionOf = async () => (await invoke("diagram:scene", { ...target, action: "read" }, ctx)).revision ?? null;
  emit("stamp", { review: last.review, scene: last.scene, revision: last.scene ? await revisionOf().catch(() => null) : null });
  if (closed) return true;
  if (conversations) {
    const key = conversationKey(last);
    emit("conversation", conversations.snapshot(key));
    leave = conversations.subscribe(key, (event) => emit("conversation", event));
  }
  const restamp = async () => {
    if (closed) return;
    if (running) { again = true; return; }
    running = true;
    try {
      const next = await invoke("diagram:scene", { ...target, action: "stamp" }, ctx);
      if (closed) return;
      if (next.review !== last.review) emit("review", { review: next.review });
      if (JSON.stringify(next.scene) !== JSON.stringify(last.scene)) emit("scene", { scene: next.scene, revision: next.scene ? await revisionOf() : null });
      last = next;
    } catch (error) { degraded(error); /* the next change, tick or safety re-stamp tries again */ }
    finally { running = false; if (again && !closed) { again = false; void restamp(); } }
  };
  const changed = () => { if (debounce) timers.clearTimeout(debounce); debounce = timers.setTimeout(() => { debounce = null; void restamp(); }, EVENTS_DEBOUNCE_MS); };
  const degrade = () => { if (!tick && !closed) tick = timers.setInterval(() => void restamp(), EVENTS_TICK_MS); };
  for (const directory of watch ? [...new Set(last.watch ?? [])] : []) {
    try {
      const watcher = watch(directory, changed);
      if (watcher) { watcher.on?.("error", degrade); watchers.push(watcher); }
    } catch (error) {
      // A folder that does not exist yet is covered by the watch on the folder holding it.
      if (error?.code !== "ENOENT") degrade();
    }
  }
  if (watchers.length === 0) degrade();
  safety = timers.setInterval(() => void restamp(), EVENTS_SAFETY_MS);
  keepalive = timers.setInterval(() => { if (!closed) response.write(": keepalive\n\n"); }, EVENTS_KEEPALIVE_MS);
  return true;
}

function scopeParam(params) {
  const scope = (params.get("scope") ?? "").trim();
  return scope === "" ? undefined : scope;
}

// Turn an absolute item path into a forward-slashed path relative to the project
// root for display on the wire (Windows host → forward slashes, ADR-002 style).
// This is the BOARD's path-display face adapter — it stays here (presentation,
// not operation): the command returns basis-neutral raw paths, the board
// projects them to the milestone-03 projectRoot-relative + slashed wire.
function displayPath(projectRoot, absolutePath) {
  const relative = path.relative(projectRoot, absolutePath);
  return relative.replaceAll("\\", "/");
}

// admitWriteRequest(request, response) — THE admission every board write passes before its body
// is read (131/04, hoisted from the phase doors' and resync's copies). Answers `true` when the
// request is admitted; otherwise the refusal has already been sent. In order: a method other than
// POST is 405 naming POST; an Origin other than exactly this server's own `http://<host>` (what a
// same-origin fetch sends) is `cross-origin-refused`; a Host that is not loopback is
// `non-loopback-host`, the rebinding page whose Origin matches its own Host; a content-type other
// than JSON is `invalid-content-type`. The fleet keeps its own copy (`src/mesh/ui-serve.mjs`);
// only the loopback predicate is shared. A refused body is drained unread, so the client sees the
// refusal rather than a reset.
function admitWriteRequest(request, response) {
  const refuse = (sendRefusal) => {
    request.resume();
    sendRefusal();
    return false;
  };
  if (request.method !== "POST") return refuse(() => sendMethodNotAllowed(response, "POST"));
  const originHeader = request.headers.origin;
  if (typeof originHeader !== "string" || originHeader !== `http://${request.headers.host}`) {
    return refuse(() => sendApiError(response, 403, "Cross-origin write refused.", "cross-origin-refused"));
  }
  if (!isLoopbackHost(request.headers.host)) {
    return refuse(() => sendApiError(response, 403, "Write refused: the page was not served from a loopback address.", "non-loopback-host"));
  }
  if (!/^application\/json\b/i.test(String(request.headers["content-type"] ?? ""))) {
    return refuse(() => sendApiError(response, 400, "Content-Type must be application/json.", "invalid-content-type"));
  }
  return true;
}

// --- local response helpers (mirrors setup-ui.mjs; not exported there) -------

function sendMethodNotAllowed(response, allowed) {
  response.writeHead(405, { "content-type": "application/json", allow: allowed });
  response.end(JSON.stringify({ ok: false, error: "Method not allowed.", code: "method-not-allowed" }));
}

function sendJson(response, status, payload) {
  send(response, status, "application/json", JSON.stringify(payload));
}

function sendApiError(response, status, message, code) {
  sendJson(response, status, { ok: false, error: message, code });
}

function send(response, status, contentTypeValue, body) {
  response.writeHead(status, { "content-type": contentTypeValue });
  response.end(body);
}

// The HTTP request-body reader for every board write (transport, not
// operation): caps the body size (413), rejects an empty (400) or malformed
// (400) JSON body, and one that is not a plain object (400 `invalid-body`, 131/04: a
// `null` body otherwise threw on `body.ref` to a 500). These are HTTP-body concerns and stay in the face; the
// resolved JSON object is handed to the command as its input.
// `maxBytes` is the route's own: every board write keeps the 1 MB default, and the diagram route
// alone raises it, because Publish carries the editor's SVG and, when owed, a base64 PNG.
// The body is gathered as bytes and decoded once: decoding each chunk alone turns a multi-byte
// character split across two chunks into U+FFFD, silently, in whatever the write stores.
function readJsonBody(request, maxBytes = 1_000_000) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let received = 0;
    let tooLarge = false;
    request.on("data", (chunk) => {
      if (tooLarge) return;
      const bytes = typeof chunk === "string" ? Buffer.from(chunk, "utf8") : chunk;
      received += bytes.length;
      if (received > maxBytes) { tooLarge = true; chunks.length = 0; return; }
      chunks.push(bytes);
    });
    request.on("end", () => {
      if (tooLarge) {
        reject(httpError("Request body is too large.", "payload-too-large", 413));
        return;
      }
      const body = Buffer.concat(chunks).toString("utf8");
      if (body.trim() === "") {
        reject(httpError("Request body must be JSON.", "empty-json", 400));
        return;
      }
      let parsed;
      try {
        parsed = JSON.parse(body);
      } catch (error) {
        reject(httpError(`Malformed JSON: ${error.message}`, "malformed-json", 400));
        return;
      }
      if (parsed == null || typeof parsed !== "object" || Array.isArray(parsed)) {
        reject(httpError("Request body must be a JSON object.", "invalid-body", 400));
        return;
      }
      resolve(parsed);
    });
    request.on("error", reject);
  });
}

function httpError(message, code, status) {
  const error = new Error(message);
  error.code = code;
  error.status = status;
  return error;
}

return { handleWorkApi, handleDiagramApi };
}
