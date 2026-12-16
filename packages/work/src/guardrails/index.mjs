import path from "node:path";
import { listItems } from "../discovery.mjs";
import { readLesson, readText, saveText, withLock } from "./project.mjs";
import {
  checkChoice, controlsFor, digest, landed, passed, qualified, requireThat, snapshot, validateProposal,
} from "./proposal.mjs";

const actions = ["inspect", "propose", "approve", "defer", "decline", "verify", "revert"];
const approved = new Set(["approved", "verified", "failed"]);
const pending = new Set(["proposed", "deferred", "open"]);

function parse(text) {
  requireThat(text !== null, "Missing guardrail JSON file.");
  try { return JSON.parse(text); }
  catch { requireThat(false, "Invalid guardrail JSON."); }
}

// Reconstruct the decision from the events so that a missing approval, an
// orphaned pass or an edited proposal cannot silently become protection.
function readHistory(original, source) {
  const history = original === null ? [] : parse(original);
  requireThat(Array.isArray(history), "Invalid guardrail history.");
  let draft;
  let status = "unreviewed";
  for (const event of history) {
    requireThat(event?.revision, "Missing guardrail revision.");
    if (event.proposal) {
      const { proposal, before, toolchain, evidence } = event;
      validateProposal(proposal, source);
      requireThat(!approved.has(status) && event.status === (proposal.approach === "guidance" ? "open" : "proposed")
        && digest({ proposal, before, toolchain, evidence }) === event.revision, "Invalid guardrail revision.");
      draft = event;
    } else {
      const allowed = approved.has(status) ? ["verified", "failed", "reverted"] : ["deferred", "declined", "approved"];
      requireThat(draft && draft.revision === event.revision && status !== "declined" && status !== "reverted"
        && allowed.includes(event.status) && !(event.status === "approved" && draft.proposal.approach === "guidance"),
        "Invalid guardrail decision history.");
    }
    status = event.status;
  }
  return { history, status, draft };
}

async function guardrail(input, ctx, testCommand) {
  const { action, source } = input;
  const { projectRoot: root, workDir, config } = ctx.workspace;
  const ref = qualified(source, "R");
  const file = ".aof/guardrails/" + source.replaceAll("/", "-") + ".json";
  requireThat(actions.includes(action), "Unknown guardrail action.");
  requireThat(!input.run || action === "verify", "Only verify accepts --run.");
  if (!["inspect", "propose"].includes(action)) {
    const env = ctx.env ?? process.env;
    requireThat(!ctx.loopDrive && !env.AOF_LOOP_RUN_ID && !env.AOF_LOOP_RESULT_FILE && !env.AOF_RUN_ID,
      "Guardrail decisions require a direct operator action.");
  }
  const items = (await listItems(workDir)).filter(item => item.number != null)
    .map(item => ({ ...item, dir: path.relative(root, item.dir).split(path.sep).join("/") }));
  const owners = items.filter(item => item.ref === ref.item);
  requireThat(owners.length === 1 && ["story", "milestone"].includes(owners[0].type),
    "Expected one local lesson owner.");
  const lessonPath = owners[0].dir + "/RETROSPECTIVE.md";
  const registers = items.filter(item => item.type === "milestone");

  async function perform() {
    const original = await readText(root, file);
    let { history, status, draft } = readHistory(original, source);
    const lesson = await readLesson(root, lessonPath, ref.id);
    let controls = await controlsFor(root, registers);
    const runner = digest(config.work?.test ?? null);
    const evidence = digest(lesson.evidence);
    const unchanged = () => runner === draft.toolchain && evidence === draft.evidence;

    const current = () => snapshot(root, draft.proposal, controls);
    const promotion = () => "control:" + draft.proposal.control;
    function result(protectedNow = false, exit = 0) {
      return { source, status, revision: draft?.revision ?? null, proposal: draft?.proposal ?? null,
        protected: protectedNow, controls, history, exit };
    }
    async function inspect() {
      return result(status === "verified" && unchanged() &&
        lesson.promotion === promotion() && landed(draft.proposal, await current()));
    }

    async function record(next, details = {}, pointer = lesson.promotion) {
      status = next;
      history.push({ status, revision: draft.revision, at: new Date().toISOString(), ...details });
      const updated = JSON.stringify(history, null, 2) + "\n";
      const changed = pointer !== lesson.promotion;
      const text = changed ? lesson.replace(pointer) : lesson.text;
      requireThat(await readText(root, lessonPath) === lesson.text, "Lesson changed during review.");
      if (changed) await saveText(root, lessonPath, text, lesson.text);
      try { await saveText(root, file, updated, original); }
      catch (error) {
        if (changed) await saveText(root, lessonPath, lesson.text, text);
        throw error;
      }
      return result(status === "verified", status === "failed" ? 1 : 0);
    }

    if (action === "inspect") return inspect();
    if (action === "propose") {
      const proposal = parse(await readText(root, input.input));
      validateProposal(proposal, source);
      if (draft && digest(proposal) === digest(draft.proposal) && unchanged()) return inspect();
      requireThat(!approved.has(status) && lesson.promotion === "none",
        "Revert the current approval before replacing it.");
      const guidance = proposal.approach === "guidance";
      let before = null;
      if (!guidance) {
        const owner = qualified(proposal.control, "FF").item;
        requireThat(registers.filter(item => item.ref === owner).length === 1, "Unknown fitness register owner.");
        before = await snapshot(root, proposal, controls);
        checkChoice(proposal, controls, before);
      }
      const review = { proposal, before, toolchain: runner, evidence };
      draft = { ...review, revision: digest(review) };
      return record(guidance ? "open" : "proposed", review);
    }

    requireThat(draft && input.revision === draft.revision, "Inspect and specify the current --revision.");
    const p = draft.proposal;
    if (["defer", "decline", "revert"].includes(action)) {
      requireThat(input.reason?.trim(), "Give a --reason for this decision.");
      if (action !== "revert") {
        requireThat(pending.has(status), "Only pending proposals may be deferred or declined.");
        return record(action === "defer" ? "deferred" : "declined", { reason: input.reason });
      }
      requireThat(approved.has(status) && ["none", promotion()].includes(lesson.promotion),
        "Only this lesson's approved change can be reverted.");
      requireThat(digest(await current()) === digest(draft.before),
        "Restore the prior check, registration and fitness entry through project review first.");
      return record("reverted", { reason: input.reason }, "none");
    }

    requireThat(p.approach !== "guidance", "A judgement call stays open for guidance.");
    requireThat(unchanged(), "The lesson or test configuration changed. Review a new revision.");
    if (action === "approve") {
      requireThat(pending.has(status) && lesson.promotion === "none", "Expected an unpromoted proposal.");
      requireThat(digest(await current()) === digest(draft.before), "Project changed since proposal.");
      return record("approved");
    }

    requireThat(approved.has(status) && input.run === true, "Verification needs approval and explicit --run.");
    requireThat(["none", promotion()].includes(lesson.promotion), "Lesson already promotes another control.");
    if (!landed(p, await current())) return record("failed", { reason: "Approved change is missing or differs." }, "none");

    // Use the normal test door including its whole-tree restrictions, never a
    // command or test module supplied by a proposal. A cached pass cannot count.
    const out = await testCommand.run({ all: true, fresh: true }, { ...ctx, guardrailProof: true });
    controls = await controlsFor(root, registers);
    const ok = passed(out, p) && landed(p, await current());
    const proof = { run: out.recorded?.id ?? null, exit: out.exit, cases: p.examples };
    if (!ok) proof.reason = out.refusal?.message ?? "Expected the approved change and a fresh pass for each named case.";
    return record(ok ? "verified" : "failed", proof, ok ? promotion() : "none");
  }
  const lock = ".aof/guardrails/" + ref.item.replaceAll("/", "-") + ".lock";
  return action === "inspect" ? perform() : withLock(root, lock, perform);
}

export function createGuardrailCommand(testCommand) {
  const string = { type: "string" };
  return {
    id: "guardrail",
    input: {
      type: "object", additionalProperties: false, required: ["action", "source"],
      properties: { action: { enum: actions }, source: string, revision: string, input: string, reason: string, run: { type: "boolean" } },
    },
    run: (input, ctx) => guardrail(input, ctx, testCommand),
    cli: {
      route: ["guardrail"],
      spec: {
        usage: "aof guardrail <inspect|propose|approve|defer|decline|verify|revert> <item/Rn> [--input file] [--revision hash] [--reason text] [--run] [--json]",
        flags: {
          input: { type: "string", description: "project-relative proposal JSON" },
          revision: { type: "string", description: "reviewed revision from inspect" },
          reason: { type: "string", description: "reason for deferral, decline or reversion" },
          run: { type: "boolean", description: "permit verification through the configured project test runner" },
        },
      },
      argv: ([action, source], { input, revision, reason, run }) => ({ action, source, input, revision, reason, run }),
      render: out => JSON.stringify(out, null, 2),
      json: out => out,
      exit: out => out.exit,
    },
  };
}
