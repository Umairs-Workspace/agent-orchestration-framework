// A RANGE PLAN, RUN (229/ADR-005 §3, §4; 229/04 Q1, Q2). `aof work start <first>-<last>` hands this module
// the range plan the assessment wrote and walks its nodes until every one is settled:
//
//   item     — the member's own loop, run as an ordinary `aof work loop <ref>` that reads the member's
//              plan. Ready item nodes run together, never more at once than the dispatch bound, each
//              in a lane of its own (the runner's `runItem` seam). A member already `done` is skipped,
//              not re-run, and counts as complete. A member of a joint gate runs to built-and-reviewed
//              (`holdVerify`) and is verified only once the gate is approved.
//   decision — after a spike: Go runs the members that wait on it, No-go leaves them unstarted, moves
//              no status and records why. The operator decides through the loop's ask (`aof work
//              answer`); under --autonomous a fresh session decides from the spike's Finding and records
//              the decision in the dependent's DECISIONS.md, which the range then follows.
//   join     — settles once every node it waits on has.
//   gate     — the operator's one approval of the set (never a model's): Approve releases every member
//              to verify, Reject halts `approval-refused` and accepts nothing.
//
// The range's own record (`execution/<range>/record.json`) holds what the walk settled — decisions,
// approvals, the asks it posted and the flags it ran with — so a second `aof work start` (or the
// lifecycle's resume, 229/05) carries on where the first stopped. The accept gate reads its approvals.
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { RANGE_ANSWERS, RANGE_RECORD_FILE } from "@aof/contracts/work-plan";

export const RANGE_RECORD_SCHEMA = 1;
const SETTLED = new Set(["done", "skipped", "no-go"]);
const { go: GO, noGo: NO_GO, approve: APPROVE, reject: REJECT } = RANGE_ANSWERS;

const plainAnswer = (text) => (typeof text === "string" ? text.trim().toLowerCase().replace(/[\s_]+/gu, "-") : "");
const decisionAnswer = (text) => ({ go: GO, "no-go": NO_GO, nogo: NO_GO }[plainAnswer(text)] ?? null);
const gateAnswer = (text) => ({ approve: APPROVE, approved: APPROVE, reject: REJECT, rejected: REJECT }[plainAnswer(text)] ?? null);
// An ask's key under the loop's asks: one filename segment per range node.
const askKeyOf = (range, id) => `range-${range}-${id}`.replace(/[^a-z0-9-_.]/giu, "-");

// A member's record doc, by type, and a ref as a number, so `depends: [04]` and the member `4` are one item.
const numbered = (ref) => String(ref).replace(/^0+(?=\d)/u, "");

// The question a decision or a gate asks, spelled once.
export const decisionQuestion = (spike, dependents) => `Build ${dependents.join(" and ")} after spike ${spike}?`;
export const gateQuestion = (members) => `Approve ${members.join(" and ")} together?`;

// The section a spike's Finding lives in, or null when it is absent, empty or still the template's stub.
export function spikeFinding(text) {
  const match = /^## Finding[ \t]*\r?\n([\s\S]*?)(?=^## |(?![\s\S]))/mu.exec(typeof text === "string" ? text : "");
  const body = match?.[1]?.replace(/<!--[\s\S]*?-->/gu, "").trim() ?? "";
  return body.length === 0 || /^(?:tbd|todo|_?pending_?)\.?$/iu.test(body) || /^<[^>]*>$/u.test(body) ? null : body;
}

// The newest Go/No-go a deciding session recorded for `dependent` after `spike` in a DECISIONS.md: an entry
// whose heading asks the decision's question and whose **Decision:** line starts Go or No-go.
export function recordedDecision(text, { spike, dependent }) {
  const entries = (typeof text === "string" ? text : "").split(/^(?=## )/mu).filter((entry) => entry.startsWith("## "));
  const asked = entries.filter((entry) => entry.split(/\r?\n/u, 1)[0].includes(`Build ${dependent}`) && entry.split(/\r?\n/u, 1)[0].includes(`after spike ${spike}`));
  const line = /^- \*\*Decision:\*\*\s*(No-go|Go)\b/imu.exec(asked.at(-1) ?? "")?.[1];
  return line == null ? null : decisionAnswer(line);
}

// readyNodes(plan, record, { dependsOf }) → { ready, skipped, finished }: the nodes whose every `after` is done,
// given what the record has settled. A No-go leaves unstarted only what DEPENDS on the spike (ADR-005 §3): a node
// waiting on a No-go decision, or on a skipped member it `depends` on, is itself skipped, and `skipped` names each
// with the reason. An ordering edge drawn only for coupling is satisfied by a member that was not run.
// `dependsOf(ref)` answers a member's `depends`; absent, every edge is read as a dependency.
export function readyNodes(plan, record, { dependsOf = null } = {}) {
  const nodes = Array.isArray(plan?.nodes) ? plan.nodes : [];
  const byId = new Map(nodes.map((node) => [node.id, node]));
  const state = new Map(nodes.map((node) => [node.id, record.nodes?.[node.id]?.state ?? "pending"]));
  const notRun = (id) => state.get(id) === "no-go" || state.get(id) === "skipped";
  const dependency = (node, id) => byId.get(id)?.kind !== "item" || dependsOf == null || node.kind !== "item" || dependsOf(node.ref).has(byId.get(id).ref);
  const skipped = [];
  let changed = true;
  while (changed) {
    changed = false;
    for (const node of nodes) {
      if (state.get(node.id) !== "pending" || node.kind === "join") continue;
      const blocker = node.after.find((id) => notRun(id) && dependency(node, id));
      if (blocker == null) continue;
      state.set(node.id, "skipped");
      skipped.push({ id: node.id, ref: node.ref ?? null, because: blocker });
      changed = true;
    }
  }
  const met = (node, id) => (node.kind === "join" ? SETTLED.has(state.get(id)) : state.get(id) === "done" || (notRun(id) && !dependency(node, id)));
  const ready = nodes.filter((node) => state.get(node.id) === "pending" && node.after.every((id) => met(node, id)));
  return { ready, skipped, finished: nodes.every((node) => SETTLED.has(state.get(node.id))) };
}

// Application services are supplied once; construction performs no I/O.
// `recordDoc(item)` is the work package's one type → record-doc rule (168/ADR-002), handed in by core (FF-16801).
export function createRangeRunner({ rangeDir, resolveItemExact, readDocument, recordDoc, askFiles, workspaceIdOf = () => null, now: clock = () => new Date().toISOString() }) {
  const recordPath = (workspace, range) => path.join(rangeDir(workspace, range), RANGE_RECORD_FILE);

  async function readRecord(workspace, range) {
    try {
      const record = JSON.parse(await readFile(recordPath(workspace, range), "utf8"));
      return record != null && typeof record === "object" && !Array.isArray(record) ? record : null;
    } catch (error) {
      if (error?.code === "ENOENT") return null;
      throw error;
    }
  }

  // A stop mark written by `aof work stop` while the range runs is kept by every write the runner makes; only a resume
  // (`clearStop`) removes it.
  async function writeRecord(workspace, record, { keepStop = true } = {}) {
    const file = recordPath(workspace, record.range);
    const stop = keepStop && record.stop == null ? (await readRecord(workspace, record.range))?.stop : undefined;
    await mkdir(path.dirname(file), { recursive: true });
    await writeFile(file, `${JSON.stringify({ ...record, ...(stop == null ? {} : { stop }), updatedAt: clock() }, null, 2)}\n`, "utf8");
  }

  // 229/05 (ADR-006 §1) — a stop on a range drains it: the mark is read at the top of every pass, so the members in
  // flight run to their ends and no further member starts. `aof work resume <range>` clears it.
  async function requestStop(workspace, range) {
    const record = (await readRecord(workspace, range)) ?? { schema: RANGE_RECORD_SCHEMA, range, startedAt: clock(), flags: {}, nodes: {}, decisions: {}, gates: {}, posted: {} };
    await writeRecord(workspace, { ...record, stop: { at: clock() } });
  }
  async function clearStop(workspace, range) {
    const record = await readRecord(workspace, range);
    if (record?.stop == null) return;
    const { stop, ...rest } = record;
    await writeRecord(workspace, rest, { keepStop: false });
  }

  const settle = (record, id, state, extra = {}) => {
    record.nodes = { ...record.nodes, [id]: { state, at: clock(), ...extra } };
  };

  // The item's record doc, or the named file beside it.
  async function docOf(ctx, ref, name = null) {
    const item = await resolveItemExact(ctx, ref);
    if (item?.dir == null) return null;
    return await readDocument(path.join(item.dir, name ?? recordDoc(item)));
  }

  // The asked question's answer, read from the ask the range posted; null while it is unanswered.
  async function postedAnswer(ctx, record, id) {
    const asked = record.posted?.[id];
    if (asked == null) return null;
    const ask = await askFiles.readAsk(askFiles.loopAsksDir(askFiles.askEnvFor(ctx)), asked.key);
    return ask?.state === askFiles.ASK_STATES.answered ? { text: ask.answer, by: ask.by ?? null, at: ask.answeredAt ?? null } : null;
  }

  // One ask per node, posted once. An answer outside the ask's choices is not a decision, and the operator cannot
  // answer an answered ask again, so it is re-posted under a fresh key that names the choices.
  async function postAsk(ctx, record, node, question, ref, choices, { again = false } = {}) {
    if (record.posted?.[node.id] != null && !again) return record.posted[node.id];
    const attempt = (record.posted?.[node.id]?.attempt ?? 0) + 1;
    const key = askKeyOf(record.range, attempt === 1 ? node.id : `${node.id}-${attempt}`);
    await askFiles.openAsk(askFiles.loopAsksDir(askFiles.askEnvFor(ctx)), {
      runId: key, ref, workspaceId: workspaceIdOf(ctx.workspace), scope: record.range, phase: node.kind, question, choices,
    });
    record.posted = { ...record.posted, [node.id]: { key, ref, question, choices, attempt, askedAt: clock() } };
    return record.posted[node.id];
  }

  // runRange({ plan, input, ctx, runItem, decide, bound, narrate }) → the range's account:
  //   { state: "done" | "halted" | "waiting", range, nodes, decisions, gates, notBuilt, halt?, waitingOn? }
  // `runItem(ref, { holdVerify }) → { status }` runs one member's loop in its lane; `decide({ spike,
  // dependents, finding }) → void` is the --autonomous decision session.
  // `builtAndReviewed(ref)` answers whether a held member has nothing left to build: a milestone's stories are all in
  // review, which its own status never says.
  async function runRange({ plan, input = {}, ctx, runItem, decide, bound = 1, narrate = async () => {}, builtAndReviewed = async () => false, directMembers = new Set() }) {
    const range = plan.item;
    const record = (await readRecord(ctx.workspace, range)) ?? {
      schema: RANGE_RECORD_SCHEMA, range, startedAt: clock(), flags: {}, nodes: {}, decisions: {}, gates: {}, posted: {},
    };
    record.flags = { ...record.flags, ...(input.autonomous === true ? { autonomous: true } : {}), ...(input.level == null ? {} : { level: input.level }) };
    const gatedBy = new Map(plan.nodes.filter((node) => node.kind === "gate").flatMap((node) => node.members.map((ref) => [ref, node.id])));
    const statusOf = async (ref) => (await resolveItemExact(ctx, ref))?.status ?? null;
    // A member's `depends`, read off its record doc's frontmatter (a resolved row carries none), as numbers.
    const depends = new Map();
    for (const node of plan.nodes.filter((entry) => entry.kind === "item")) {
      const text = await docOf(ctx, node.ref);
      const listed = /^depends:\s*\[([^\]]*)\]/mu.exec(text ?? "")?.[1] ?? "";
      depends.set(node.ref, new Set(listed.split(",").map((dep) => dep.trim().replace(/^["']|["']$/gu, "")).filter(Boolean).map(numbered)));
    }
    const dependsOf = (ref) => new Set([...(depends.get(ref) ?? new Set())].flatMap((dep) => plan.nodes.filter((node) => node.kind === "item" && numbered(node.ref) === dep).map((node) => node.ref)));
    const account = (state, extra = {}) => ({
      state,
      range,
      nodes: record.nodes,
      decisions: record.decisions,
      gates: record.gates,
      notBuilt: Object.entries(record.nodes).filter(([, value]) => value.state === "skipped").map(([id, value]) => ({ id, ref: plan.nodes.find((node) => node.id === id)?.ref ?? null, because: value.because })),
      ...extra,
    });
    const halt = async (stop, details) => {
      await writeRecord(ctx.workspace, record);
      await narrate(`Range ${range} — halted on ${stop}${details.ref ? ` at ${details.ref}` : ""}.`);
      return account("halted", { halt: { stop, ...details } });
    };

    // The record exists from the moment the range runs, so a stop that lands during its first batch finds it.
    await writeRecord(ctx.workspace, record);
    // A stop mark met by a fresh start (not a resume) is one the operator has started past: cleared, and said so.
    if (input.resume !== true && (await readRecord(ctx.workspace, range))?.stop != null) {
      await clearStop(ctx.workspace, range);
      delete record.stop;
      await narrate(`Range ${range} — a stop left from an earlier run was cleared: this is a fresh start.`);
    }

    for (;;) {
      const marked = await readRecord(ctx.workspace, range);
      if (marked?.stop != null) {
        record.stop = marked.stop;
        return await halt("operator-interrupt", { ref: range, stoppedAt: marked.stop.at });
      }
      const { ready, skipped, finished } = readyNodes(plan, record, { dependsOf });
      for (const entry of skipped) {
        const why = record.nodes[entry.because]?.state === "no-go" ? `the decision on ${plan.nodes.find((node) => node.id === entry.because)?.ref} was No-go` : `${entry.because} was not run`;
        settle(record, entry.id, "skipped", { because: why });
        if (entry.ref != null) await narrate(`Range ${range} — ${entry.ref} not built: ${why}.`);
      }
      if (finished) {
        await writeRecord(ctx.workspace, record);
        return account("done");
      }
      const settledBefore = Object.values(record.nodes).filter((value) => SETTLED.has(value.state)).length;
      const waiting = async () => {
        await writeRecord(ctx.workspace, record);
        const waitingOn = Object.entries(record.posted ?? {}).filter(([id]) => !SETTLED.has(record.nodes[id]?.state)).map(([id, ask]) => ({ id, ref: ask.ref, question: ask.question, answer: `aof work answer ${ask.ref} "…"` }));
        return account("waiting", { waitingOn });
      };
      if (ready.length === 0) return await waiting();

      // Items first, together within the bound; then each decision, gate and join in turn.
      const items = ready.filter((node) => node.kind === "item");
      for (let at = 0; at < items.length; at += Math.max(1, bound)) {
        // A stop drains between batches too: the batch in flight ends, and the next never starts.
        if (at > 0 && (await readRecord(ctx.workspace, range))?.stop != null) break;
        const batch = items.slice(at, at + Math.max(1, bound));
        const results = await Promise.all(batch.map(async (node) => {
          const before = await statusOf(node.ref);
          if (before === "done") return { node, status: "done", skippedRun: true };
          const holdVerify = gatedBy.has(node.ref);
          const answer = await runItem(node.ref, { holdVerify, resume: input.resume === true });
          return { node, status: answer?.status ?? (await statusOf(node.ref)), holdVerify, answer };
        }));
        // Every member that finished is recorded before a sibling's halt is answered, so a re-run never repeats it.
        const unfinished = [];
        for (const { node, status, holdVerify, answer } of results) {
          const reached = status === "done" || (holdVerify === true && (directMembers.has(node.ref)
            ? answer?.heldAtVerify === true
            : status === "in-review" || await builtAndReviewed(node.ref)));
          if (reached) settle(record, node.id, "done", { status });
          else unfinished.push({ node, status, answer });
        }
        if (unfinished.length > 0) {
          const [{ node, status, answer }] = unfinished;
          return await halt("item-not-finished", { ref: node.ref, status, ...(answer?.halt ? { loop: answer.halt } : {}) });
        }
      }

      for (const node of ready.filter((candidate) => candidate.kind !== "item")) {
        // A decision or a gate may start sessions of its own, so a stop that landed during the batch halts here first.
        if (node.kind !== "join" && (await readRecord(ctx.workspace, range))?.stop != null) return await halt("operator-interrupt", { ref: range });
        if (node.kind === "join") {
          settle(record, node.id, "done");
          continue;
        }
        if (node.kind === "decision") {
          const dependents = plan.nodes.filter((other) => other.kind === "item" && other.after.includes(node.id)).map((other) => other.ref);
          let decided = record.decisions[node.id] ?? null;
          if (decided == null) {
            const finding = spikeFinding(await docOf(ctx, node.ref));
            if (finding == null) return await halt("decision-without-finding", { ref: node.ref });
            if (input.autonomous === true) {
              await decide({ spike: node.ref, dependents, finding });
              const answers = await Promise.all(dependents.map(async (ref) => recordedDecision(await docOf(ctx, ref, "DECISIONS.md"), { spike: node.ref, dependent: ref })));
              if (answers.some((answer) => answer == null) || new Set(answers).size !== 1) return await halt("decision-not-recorded", { ref: node.ref, dependents });
              decided = { answer: answers[0], by: "autonomous", at: clock(), evidence: `${node.ref} SPIKE.md#finding` };
            } else {
              const posted = await postedAnswer(ctx, record, node.id);
              const answer = posted == null ? null : decisionAnswer(posted.text);
              if (answer == null) {
                // `aof work answer <ref>` answers the newest ask on a ref, so a second decision about the same item
                // waits until the first is answered.
                const askRef = dependents[0] ?? node.ref;
                if (record.posted?.[node.id] == null && Object.entries(record.posted ?? {}).some(([id, ask]) => id !== node.id && ask.ref === askRef && !SETTLED.has(record.nodes[id]?.state) && record.decisions[id] == null)) continue;
                const fresh = record.posted?.[node.id] == null || posted != null;
                await postAsk(ctx, record, node, `${posted == null ? "" : `"${posted.text}" is not Go or No-go. `}${decisionQuestion(node.ref, dependents)}\n\n${node.ref}'s Finding:\n${finding}`, askRef, ["Go", "No-go"], { again: posted != null });
                if (fresh) await narrate(`Range ${range} — asked: ${decisionQuestion(node.ref, dependents)} Answer with \`aof work answer ${dependents[0] ?? node.ref} "Go"\` or "No-go".`);
                continue;
              }
              decided = { answer, by: posted.by, at: posted.at };
            }
            record.decisions = { ...record.decisions, [node.id]: { spike: node.ref, dependents, ...decided } };
          }
          settle(record, node.id, decided.answer === GO ? "done" : "no-go");
          await narrate(`Range ${range} — decision on ${node.ref}: ${decided.answer === GO ? "Go" : "No-go"}.`);
          continue;
        }
        if (node.kind === "gate") {
          // A joint gate is the operator's, under --autonomous too: no session ever settles it.
          let decided = record.gates[node.id] ?? null;
          if (decided == null) {
            const posted = await postedAnswer(ctx, record, node.id);
            const answer = posted == null ? null : gateAnswer(posted.text);
            if (answer == null) {
              const fresh = record.posted?.[node.id] == null || posted != null;
              await postAsk(ctx, record, node, `${posted == null ? "" : `"${posted.text}" is not Approve or Reject. `}${gateQuestion(node.members)}`, node.members[0], ["Approve", "Reject"], { again: posted != null });
              if (fresh) await narrate(`Range ${range} — asked: ${gateQuestion(node.members)} Answer with \`aof work answer ${node.members[0]} "Approve"\` or "Reject".`);
              continue;
            }
            decided = { members: node.members, answer, by: posted.by, at: posted.at };
            record.gates = { ...record.gates, [node.id]: decided };
            // On disk before any member is verified: the accept gate reads the approval from the range's record.
            await writeRecord(ctx.workspace, record);
          }
          if (decided.answer === REJECT) return await halt("approval-refused", { ref: node.members.join(", "), members: node.members });
          for (const ref of node.members) {
            if ((await statusOf(ref)) === "done") continue;
            const answer = await runItem(ref, { holdVerify: false, ...(directMembers.has(ref) ? { resume: true } : {}) });
            const status = answer?.status ?? (await statusOf(ref));
            if (status !== "done") return await halt("item-not-finished", { ref, status, ...(answer?.halt ? { loop: answer.halt } : {}) });
          }
          settle(record, node.id, "done");
        }
      }
      // A pass that settled nothing is waiting on an answer: it parks rather than asking again.
      if (Object.values(record.nodes).filter((value) => SETTLED.has(value.state)).length === settledBefore) return await waiting();
      await writeRecord(ctx.workspace, record);
    }
  }

  return Object.freeze({ clearStop, readRecord, requestStop, runRange });
}
