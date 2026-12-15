// The board's read model + its `/api/work*` client. The wire shapes mirror the
// LOCKED contract (ADR-002) and the server endpoints in src/board-ui.mjs.

// The frozen `work list --json` contract element (ADR-002): a flat array, each
// element exactly these seven fields; `parent` is the only tree edge.
export type WorkItem = {
  ref: string;
  // milestone 37/ADR-003: `spike`/`chore` are additive top-level driver types
  // (ADR-001, uat-shaped). The board's minimal default is a type badge + the
  // existing driver placement — no new lane/column, no per-type doc tabs.
  // milestone 168/ADR-007: a `prototype` is a top-level item that is never a driver; the board shows
  // it beside spike and chore, in the lane its own status word maps to (model.ts `laneFor`).
  type: "milestone" | "story" | "task" | "uat" | "spike" | "chore" | "prototype";
  slug: string;
  status: WorkStatus | PrototypeStatus | null;
  title: string | null;
  parent: string | null;
  dir: string;
  // The board requests the recorded method. Null means the record was unavailable.
  delivery?: "spec" | "acceptance-criteria" | null;
  // The MESH-EXECUTION overlay (VERIFICATION 2026-07-25, src/board-mesh-execution.mjs).
  // Present ONLY for an item the mesh has dispatched to a worker node; absent for every
  // local-only item (and for every non-mesh workspace), which is what keeps the board's
  // default the plain local view. `active` distinguishes a LIVE run from a finished one —
  // a finished run still reports, because its work lives on `branch`, which this node's
  // checkout does not have, and that is precisely what the local `not-started` hides.
  execution?: {
    assignmentId: string;
    active: boolean;
    state: string;
    nodeId: string;
    sessionId: string | null;
    // The status-refinement code the worker last reported (m42 interactive worker
    // terminals): "needs-input" = the session is waiting on a human — the terminal
    // affordance is where the answer is typed.
    code?: string | null;
    updatedAt: string | null;
    branch: string | null;
  };
  // Set by the server's worker-row merge (src/cache-read.mjs): this row came
  // from a WORKER's own view of the item, streamed over the fabric — so this machine's
  // checkout may not have the item at all. The drill-downs (doc bodies, run records)
  // are NOT bridged, so a row carrying these needs a "lives on <node>" answer rather
  // than a local resolution error (TECH_DEBT item 6).
  fromWorker?: boolean;
  // The CACHE-PROVENANCE pair (milestone 43 / ADR-006): who last reported this row
  // and when, mapped from the store's `node_id`/`updated_at` by the ONE row mapper
  // on the other side of the wire. Both keys are EXPLICITLY PRESENT (null when the
  // fact is unknown) for a cache-published row, and ABSENT for a workspace that is
  // not mesh-enabled — presence, not value, is what tells the board whether this
  // is a copy of something another machine said. `unknown` is a designed state:
  // a missing `syncedAt` is never rendered as `stale`.
  reportedBy?: string | null;
  syncedAt?: string | null;
  // milestone 127 / ADR-006 (the three roots, as the wire states them). A BACKLOG row —
  // an un-numbered driver under `<work.dir>/backlog/` — carries `number: null` and `backlog`,
  // its group path relative to the backlog root (`""` at the top); its `ref` is its slug. An
  // ARCHIVED row — an accepted item moved under `archive/`, number and ref untouched — carries
  // `archived: true`. All three are ABSENT on a live row, so a component reads a fact the
  // wire carries rather than one it guesses from `ref`'s shape (`number` is never parsed).
  number?: null;
  backlog?: string;
  archived?: true;
  // 131/ADR-006 §2 — a question waiting on the operator (`work:list`'s ask fact, board only).
  // ABSENT on every row with no ask, so the panel with no ask is today's.
  ask?: AskFact;
};

// The ask fact (131/05 task 00): thirteen keys, in this order. A LOCAL ask is the ask file's own
// record in whatever state it holds (the answered receipt stands until the owner clears it); a
// WORKER's ask has no question, because the question never reaches the control.
export type AskFact = {
  runId: string | null;
  state: "waiting" | "parked" | "answered";
  question: string | null;
  phase: string | null;
  askedAt: string | null;
  parkedAt: string | null;
  answeredAt: string | null;
  by: AnswerBy | null;
  answer: string | null;
  node: string | null;
  local: boolean;
  sessionId: string | null;
  scope: string | null;
};

export type AnswerBy = { actor: string | null; via: string; node: string | null };

// `work:answer`'s eight-key document (131/04), sent verbatim by `POST /api/work/answer`.
export type AnswerDocument = {
  ok: true;
  ref: string;
  runId: string | null;
  delivery: "waiting" | "parked" | "mesh";
  state: "answered" | "resumed" | "dispatched";
  by: AnswerBy;
  answeredAt: string;
  resume: string | null;
};

export type WorkStatus = "not-started" | "in-progress" | "in-review" | "blocked" | "done";

// A prototype's own four words (168/ADR-003) — on the wire only: the board maps each to a lane.
export type PrototypeStatus = "active" | "paused" | "done" | "abandoned";

// The `/api/work/list` envelope (milestone 43 / ADR-010 R4.1, as corrected by
// ADR-015/F7 — the envelope is three keys). The HTTP FACE — not the command —
// carries the configured staleness window beside the rows, so `work:list`'s
// result and `aof work list --json`'s flat array stay byte-identical.
//
// The window's WIRE NAME is deliberately NOT spelled here: `freshness.mjs`'s
// `readStalenessWindow` is the ONE reader of it in `ui/`, which is what stops a
// second copy (or a default) of the threshold appearing on this side of the
// wire. `nodeId` rides the envelope for the same reason the window does — which
// machine "here" is, is ONE fact for the whole response, not a per-row one — and
// it is what lets a row this node published read `(this node)` (AC 11).
export type WorkListEnvelope = { items: WorkItem[]; nodeId?: string | null };

export type DecisionSummary = { count: number; activeIds: string[]; assumptionIds: string[] };

export type DocName = "SPEC" | "DECISIONS" | "STORY" | "ARCHITECTURE" | "VERIFICATION" | "RETROSPECTIVE" | "PROTOTYPE" | "STATE";

// The ARTIFACT's own provenance (milestone 43 / ADR-006) travels under the SAME
// two wire names the row carries, because it is the same fact about a different
// subject — and a doc can legitimately be older than the row that names it, so
// its instant is never inferred from the row's. Absent for a doc this checkout
// answered from its own disk (there is no cached copy to attribute).
export type DocResponse = {
  ref: string;
  doc: DocName | "DIAGRAMS";
  // Only the selected SPEC carries this projection. No decision prose travels on the list.
  decisionSummary?: DecisionSummary | null;
  present: boolean;
  body: string;
  fromWorker?: boolean;
  reportedBy?: string | null;
  syncedAt?: string | null;
};

// The `/api/work/resync` answer (43/ADR-010 R4.2) — a CODED OUTCOME DOCUMENT at
// 200, never an error envelope, because the offline owner is the LIKELY case
// here (the row is stale precisely because its owner stopped reporting) and is a
// DESIGNED state rather than a fault. `ok` reports the CALL and never the DATA:
// only a fresher `syncedAt` on the next list response proves a copy landed.
export type ResyncResponse = {
  ok: boolean;
  code: string | null;
  ref: string;
  node: string | null;
  message: string;
};

export type Finding = { path: string; problem: string };
export type ValidateResponse = { findings: Finding[] };

export type NextResponse = {
  state: "ready" | "blocked" | "done";
  ref?: string;
  type?: string;
  slug?: string;
  status?: WorkStatus | null;
  path?: string;
  waitingOn?: string[];
};

export type FeedbackResponse = { ok: true; bullet: string };

// The /api/work/build envelope. `where` is the server's answer to the only question
// this endpoint exists to settle: does this continue run HERE, on a worker node — or is
// it ALREADY running ("running": the ref or its milestone scope has an active
// assignment; nothing was spawned or minted, the caller watches it instead)?
// `command` is the slash command a LOCAL continue types into its own session.
// `scopeRef` is the top-level item the execution actually rides on (a story's continue
// routes at its milestone — one branch, one worktree per top-level item).
export type ContinueResponse = {
  ok: true;
  ref: string;
  where: "local" | "remote" | "running";
  node: string | null;
  resolvedBy: "requested" | "last-node" | "no-prior-run" | "active-run" | null;
  scopeRef?: string;
  state?: string | null;
  sessionId?: string | null;
  command?: string;
  assignmentId?: string;
};

// A story's tasks are its `<dir>/tasks/*.feature` files, parsed server-side
// (the browser can't read disk). Mirrors the /api/work/tasks wire shape.
export type TaskLane = "executable" | "manual" | "uat";

// `rule` is the title of the `Rule:` the scenario sits under, or null (135/ADR-005). A cached payload
// from an older node carries no `rule` key; the panel reads `undefined` as null where it groups.
export type TaskScenario = { name: string; lane: TaskLane | null; outline: boolean; rule: string | null };

export type TaskFeature = {
  file: string;
  feature: string | null;
  scenarios: TaskScenario[];
  counts: { executable: number; manual: number; uat: number };
};

export type TasksResponse = { ref: string; tasks: TaskFeature[] };

// A run record (milestone 19/ADR-003, extended to the 13-key schema by 20/ADR-001).
// The board renders these fields and WRITES none of them; `brief` is OPAQUE (never
// read), and `runId`/`itemRef`/`updatedAt` are available but unshown (DESIGN
// surface 1; ARCHITECTURE 21/ADR-001). The wire shape mirrors src/run-store.mjs.
export type RunState = "queued" | "running" | "done" | "failed" | "cancelled";

export type RunRecord = {
  runId: string;
  itemRef: string;
  state: RunState;
  attempt: number;
  outcome: RunState | null;
  sessionId: string | null;
  brief: unknown;
  createdAt: string;
  updatedAt: string;
  failureReason: string | null;
  heartbeatAt: string | null;
  retryOf: string | null;
  reclaimedAt: string | null;
};

// The /api/work/run-status wire shape: the registered work:run-status command's
// `{ ref, runs[] }` envelope, unchanged (ARCHITECTURE 21/ADR-001 — no path
// projection; the records carry refs). An item with no runs reports `runs: []`.
export type RunStatusResponse = { ref: string; runs: RunRecord[] };

// 167/ADR-001 — every board read names its client, so the daemon counts it by client and knows a
// board view is open.
const CLIENT_HEADERS = { "X-AOF-Client": "board" };

// 167/ADR-004 — the conditional GET. A route that tags its answer (`ETag`) is asked again with that
// tag; a `304` answers the SAME object it answered last time, so a surface that sets it as state
// does not re-render and its poll reads the answer as unchanged.
const tagged = new Map<string, { etag: string; body: unknown }>();

const DELIVERY_HEADERS = { ...CLIENT_HEADERS, "X-AOF-Delivery": "1" };

async function getJson<T>(route: string, headers = CLIENT_HEADERS): Promise<T> {
  const last = tagged.get(route);
  const response = await fetch(route, { headers: last ? { ...headers, "If-None-Match": last.etag } : headers });
  if (response.status === 304 && last) return last.body as T;
  if (!response.ok) {
    const message = await safeError(response);
    throw new Error(message);
  }
  const body = (await response.json()) as T;
  const etag = response.headers?.get?.("etag");
  if (etag) tagged.set(route, { etag, body });
  else tagged.delete(route);
  return body;
}

// A refusal that keeps its CODE. The board's error bodies are `{ ok:false, error,
// code }` (src/board-ui.mjs's sendApiError), and a caller that shapes its own copy
// from the code — rather than printing the server's sentence — needs the code to
// survive the throw. The message stays the server's, for the `title`.
async function codedError(response: Response): Promise<Error & { code?: string }> {
  let code: string | undefined;
  let message = `Request failed (${response.status})`;
  try {
    const body = (await response.json()) as { error?: string; code?: string };
    if (typeof body.error === "string") message = body.error;
    if (typeof body.code === "string") code = body.code;
  } catch {
    /* a non-JSON body keeps the status-shaped message */
  }
  return Object.assign(new Error(message), code ? { code } : {});
}

async function safeError(response: Response): Promise<string> {
  try {
    const body = (await response.json()) as { error?: string };
    return body.error ?? `Request failed (${response.status})`;
  } catch {
    return `Request failed (${response.status})`;
  }
}

// milestone 46 / story 02 (ADR-004) — the FLEET ORIGIN, as a SERVED FACT. The board runs on an
// ephemeral per-workspace port and the fleet's address is whatever its launcher bound, so the
// board must be TOLD where the fleet is rather than composing `hostname + ":4181"` — which is
// the defect this milestone deletes (`FLEET_PORT` is retired, not relocated).
//
// THE PAYLOAD NAMES ITS OWN PROVENANCE, and all three values are real cases:
//   `launcher` — a fleet launched this board and handed down its own bound origin;
//   `default`  — `aof work ui` started a board standalone and the COMMAND layer resolved the
//                default fleet origin (never this face, and never the fleet server);
//   `none`     — nobody handed one over, and `fleetOrigin` is an EXPLICIT null. A reader that
//                fabricated `4181` here would build a socket URL to a server nobody started.
export type FleetOriginResponse = {
  fleetOrigin: string | null;
  source: "launcher" | "default" | "none";
};

// The opt-out seam's answer (`/api/diagram/capability` → `diagram:capability`): whether this project
// offers the draft editor. `absent` is the board face's own answer for a build without the
// diagrams package; the board treats every falsy `editor` the same way — no Edit draft, no fetch.
export type DiagramCapability = { absent: boolean; enabled: boolean; editor: boolean; generator: string };

export const workApi = {
  async diagramCapability(): Promise<DiagramCapability> {
    return getJson<DiagramCapability>("/api/diagram/capability");
  },
  // milestone 127 / ADR-006 §2 — archived rows are hidden by default and revealed by ONE
  // parameter that flips the request. Hidden is a property of the FETCH, never a filter the
  // board applies: OFF requests the list with no query string at all (a testable absence), ON
  // requests `?includeArchived=1` — the one spelling the face reads, and the board is its only
  // sender.
  list({ includeArchived = false }: { includeArchived?: boolean } = {}): Promise<WorkListEnvelope> {
    return getJson<WorkListEnvelope>(includeArchived ? "/api/work/list?includeArchived=1" : "/api/work/list", DELIVERY_HEADERS);
  },
  // The route lives on `serveSetupUi`'s own router beside `/api/config` and `/api/capabilities`
  // (ADR-004's amendment), NOT on the work-API face: the origin is not a command-core operation
  // and has no workspace.
  fleetOrigin(): Promise<FleetOriginResponse> {
    return getJson<FleetOriginResponse>("/api/fleet-origin");
  },
  // A `DIAGRAMS` request names its member (milestone 133, ADR-007 §2) — the one fetch of a diagram.
  doc(ref: string, doc: DocName | "DIAGRAMS", member?: string): Promise<DocResponse> {
    const query = member ? `&member=${encodeURIComponent(member)}` : "";
    return getJson<DocResponse>(`/api/work/doc?ref=${encodeURIComponent(ref)}&doc=${encodeURIComponent(doc)}${query}`, doc === "SPEC" ? DELIVERY_HEADERS : CLIENT_HEADERS);
  },
  tasks(ref: string): Promise<TasksResponse> {
    return getJson<TasksResponse>(`/api/work/tasks?ref=${encodeURIComponent(ref)}`);
  },
  // The run read path (ARCHITECTURE 21/ADR-001): one read serves both history and
  // current-run state — the UI selects the current run from the same runs[].
  runStatus(ref: string): Promise<RunStatusResponse> {
    return getJson<RunStatusResponse>(`/api/work/run-status?ref=${encodeURIComponent(ref)}`);
  },
  validate(scope?: string): Promise<ValidateResponse> {
    const query = scope ? `?scope=${encodeURIComponent(scope)}` : "";
    return getJson<ValidateResponse>(`/api/work/validate${query}`);
  },
  next(scope?: string): Promise<NextResponse> {
    const query = scope ? `?scope=${encodeURIComponent(scope)}` : "";
    return getJson<NextResponse>(`/api/work/next${query}`);
  },
  // THE single continue door (2026-07-26). The SERVER decides where a continue runs —
  // the node that last worked on the item, or here when nothing ever has. The button
  // must not make that decision itself: that is how clicking Continue on a milestone a
  // worker owns used to start a rival local run on the control node.
  async continueWork(input: { ref: string; node?: string }): Promise<ContinueResponse> {
    return this.dispatchPhase("build", input);
  },
  // m42 wave (b) — one door per act: refine and verify are the SAME envelope with
  // their own phase. The server decides WHERE (running/local/remote); the button
  // never chooses a machine.
  async dispatchPhase(phase: "build" | "refine" | "verify", input: { ref: string; node?: string }): Promise<ContinueResponse> {
    const response = await fetch(`/api/work/${phase}`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(input),
    });
    if (!response.ok) throw new Error(await safeError(response));
    return (await response.json()) as ContinueResponse;
  },
  // THE RESYNC DOOR (milestone 43 / ADR-010 R4.2) — "ask the node that reported this
  // cached row to push a fresh copy". A POST, because it causes a node→node request to
  // leave this machine; the route answers a CODED OUTCOME DOCUMENT at 200 whatever the
  // owner said, so an unreachable owner arrives here as DATA to render rather than as a
  // thrown fault. Only a genuine transport/admission failure rejects, and it carries the
  // route's own `code` so the affordance can shape its message from the coded envelope
  // rather than printing a raw sentence.
  async resync(ref: string): Promise<ResyncResponse> {
    const response = await fetch("/api/work/resync", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ ref }),
    });
    if (!response.ok) throw await codedError(response);
    return (await response.json()) as ResyncResponse;
  },
  // THE ANSWER (131/ADR-006 §4) — the operator's words onto `work:answer`, the CLI's same act. A
  // refusal keeps its `code` so the ask card names what happened from it.
  async answer({ ref, text, actor }: { ref: string; text: string; actor: string }): Promise<AnswerDocument> {
    const response = await fetch("/api/work/answer", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ ref, text, actor }),
    });
    if (!response.ok) throw await codedError(response);
    return (await response.json()) as AnswerDocument;
  },
  async feedback(input: { ref: string; note: string; actor: string; refs?: string }): Promise<FeedbackResponse> {
    const response = await fetch("/api/work/feedback", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(input),
    });
    if (!response.ok) throw new Error(await safeError(response));
    return (await response.json()) as FeedbackResponse;
  },
};

// The doc that leads the switcher per item type (DESIGN §2): milestone→SPEC,
// story→STORY. The remaining tabs (VERIFICATION, RETROSPECTIVE, Findings) follow.
export function firstDocTab(type: WorkItem["type"]): DocName {
  return type === "story" ? "STORY" : type === "prototype" ? "PROTOTYPE" : "SPEC";
}
