import { existsSync } from "node:fs";
import { readFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { commandError } from "@aof/contracts/error";
import { INITIAL_PLAN_STAGE, validatePlan } from "@aof/contracts/work-plan";


import { assertAdrId, assertSlug, diagramPaths, diagramStem, hasAdrSection, PLAN_SUBJECT, planDiagramPaths, prototypeDiagramStem, RANGE_REF, readDiagramBrief, readPrototypeBrief, RETIRED_LOOP_SUBJECT } from "../layout.mjs";


export function createDiagramPlanCommand({ resolveWorkDiagrams, generatorFor, requireLocalCheckout, resolveItemExact, planLoopWaves, loopLaneBound, readPlanFile, planDirFor }) {

// diagram:plan — `aof diagram plan <ref> <ADR-NNN> --slug <slug>` (milestone 133, ADR-004 §2).
// The architect's prose never knows which tool draws or whether drawing is on: it asks this
// command and follows the answer. Three answers, all exit 0 —
//   off                → { enabled: false, reason }
//   generator missing  → { enabled: true, available: false, code, fix }
//   the plan           → { enabled: true, available: true, generator, item, adr, stem, paths, brief, instructions }
// — and a malformed request is a coded REFUSAL, because it is the caller's bug.
//
// THE CHECK ORDER IS THE CONTRACT (task 03, ruling 2): ref → off → ADR id → ADR heading → brief →
// slug → delivered → style → generator. Off answers before any ADR check, so a project with
// diagrams off never sees a refusal about an ADR it was not going to draw.
//
// AN ADR PLAN WRITES NOTHING — not even the `diagrams/` folder. Creating it is the drawing agent's
// first write, so an unused plan leaves the tree clean. The `plan` subject below writes nothing
// either: the plan it draws is the one `aof work assess` wrote (229/ADR-002 §5, FF-22902).






// Why diagrams are off, in the operator's terms: unset, switched off, or a config that does not
// validate (the resolver answers off for all three; only the reason differs).
function offReason(config) {
  const raw = config?.work?.diagrams;
  if (raw === undefined) return "work.diagrams is unset, so diagrams are off for this project.";
  if (raw?.generator === "off") return 'work.diagrams.generator is "off", so diagrams are off for this project.';
  return "work.diagrams does not validate (run `aof project validate`), so diagrams are off until it does.";
}

async function readArchitecture(itemDir) {
  try {
    return await readFile(path.join(itemDir, "ARCHITECTURE.md"), "utf8");
  } catch (error) {
    if (error.code === "ENOENT") return "";
    throw error;
  }
}

const toPosix = (value) => value.replace(/\\/g, "/");

// ───────────────────────────────────────── the plan subject (229/ADR-002 §5) ────
//
// `aof diagram plan <ref|range> plan` — an item's or a range's plan, drawn by the same engine as an
// ADR diagram. It replaces 145's `loop` subject: a milestone's build waves are drawn inside its
// `build` step. THE CHECK ORDER IS THE CONTRACT: ref → local checkout → the plan is assessed → off →
// generator → instructions. It writes nothing: the plan is `aof work assess`'s, and the drawing is
// the session's. An unavailable generator leaves the plan exactly as it was.

const HELD_BECAUSE = {
  "files-overlap": (held) => `its files: overlap ${held.overlaps.join(", ")}`,
  "write-set-unknown": () => "it declares no usable files:, so it can only run alone",
  "after-unknown": () => "a story with no usable files: runs alone in this wave",
};

// A milestone's build waves, read through the loop's own wave plan. A milestone with no stories yet
// has none to draw (an empty plan), and that is not a refusal: its plan is still drawn. Any other
// failure to read the stories is the caller's to see, never a drawing that silently lacks its waves.
async function buildWaves(item, ctx) {
  if (item.type !== "milestone") return null;
  const { projectRoot, workDir } = ctx.workspace;
  const plan = await planLoopWaves(workDir, item.ref, { projectRoot, bound: loopLaneBound(ctx.workspace), workspace: ctx.workspace });
  return plan == null || (plan.waves.length === 0 && plan.unplanned.length === 0) ? null : plan;
}

function stepLine(step, index) {
  const marks = [
    step.source ?? "default",
    ...(step.irreversible === true ? ["irreversible"] : []),
    ...(step.step === "approve" ? [`approves ${step.before ?? "verify"}`] : []),
    ...["model", "effort", "runtime"].filter((key) => step[key] != null).map((key) => `${key} ${step[key]}`),
  ];
  return `Step ${index + 1}: ${step.step} (${marks.join(", ")})${step.reason ? ` — ${step.reason}` : ""}`;
}

// The drawing brief of an item's plan: every step in order, each non-default step with its reason,
// and a milestone's build waves inside its build step.
function itemBrief(plan, waves) {
  const lines = [
    `The plan for ${plan.type} ${plan.item}: the steps it runs, in order (assessed at stage "${plan.assessed?.stage ?? INITIAL_PLAN_STAGE}").`,
    "Draw the steps left to right as one flow. Mark a step aof added from a signal or a model distinctly from a default step, and write its reason beside it. Draw an approve as a gate in front of the step it approves, and mark an irreversible step.",
    "",
  ];
  plan.steps.forEach((step, index) => {
    lines.push(stepLine(step, index));
    if (step.step !== "build" || waves == null) return;
    lines.push("  Draw the build waves inside the build step, one column per wave, each wave's stories stacked inside it:");
    for (const wave of waves.waves) {
      lines.push(`  Wave ${wave.wave}: ${wave.members.map((member) => `${member.ref} ${member.slug}${member.built ? ` [built — ${member.status}]` : ""}`).join(", ")}`);
      for (const held of wave.held) lines.push(`    held out of wave ${wave.wave}: ${held.ref} — ${(HELD_BECAUSE[held.reason] ?? (() => held.reason))(held)}`);
    }
    // A story the waves never reach (a depends cycle) is reported, never dropped (ready-wave.mjs).
    if (waves.unplanned.length > 0) lines.push(`  Never reached (a depends cycle): ${waves.unplanned.join(", ")}`);
  });
  return lines.join("\n");
}

// The drawing brief of a range's plan (ADR-005 §3): each node with its kind, its edges and its reason.
function rangeBrief(plan, range) {
  const lines = [
    `The plan for the range ${range}: its nodes and the edges that connect them.`,
    "Draw one box per node, shaped by its kind (item, decision, join, gate), and an arrow from each node named in a node's \"after\" to that node. Write each node's reason beside it.",
    "",
  ];
  for (const node of plan.nodes ?? []) {
    const after = (node.after ?? []).length === 0 ? "starts first" : `after ${node.after.join(", ")}`;
    lines.push(`Node ${node.id} (${node.kind}${node.ref ? `, ${node.ref}` : ""}) — ${after}${node.reason ? ` — ${node.reason}` : ""}`);
  }
  return lines.join("\n");
}

async function planPlan(ref, ctx) {
  const { projectRoot, config, workDir } = ctx.workspace;
  const range = RANGE_REF.test(ref);
  let item = null;
  if (!range) {
    item = await resolveItemExact(ctx, ref);
    if (!item) throw commandError(`No item resolves to ref "${ref}".`, "ref-not-found", 404);
    requireLocalCheckout(item, ref);
  }
  const subject = item?.ref ?? ref;
  const planDirRel = toPosix(path.relative(projectRoot, range ? planDirFor({ workDir, range: ref }) : planDirFor({ itemDir: item.dir })));
  const planPath = planDiagramPaths(planDirRel, null).plan;
  const read = await readPlanFile(path.resolve(projectRoot, planPath));
  if (read == null) {
    throw commandError(`${subject} has no plan yet. Run \`aof work assess ${subject}\` first, then draw it.`, "plan-not-assessed", 409);
  }
  if (read.plan == null) {
    throw commandError(`${read.path} is not a readable plan; \`aof work controls check\` names what is wrong.`, "plan-unreadable", 409);
  }
  // An item's plan is drawn only once it is one: a hand edit `aof work controls check` refuses is
  // refused here too, rather than drawn half-read. (A range plan's format is 229/04's.)
  const [invalid] = range ? [] : validatePlan(read.plan, { path: read.path });
  if (invalid) throw commandError(`${invalid.message} Run \`aof work controls check\` for the whole list.`, "plan-invalid", 409);

  const diagrams = resolveWorkDiagrams(config);
  if (!diagrams.enabled) return { enabled: false, reason: offReason(config), item: subject, plan: planPath };
  const generator = generatorFor(diagrams.generator);
  const styleAbs = diagrams.style == null ? null : path.resolve(projectRoot, diagrams.style);
  const located = generator.locate({ home: os.homedir() });
  if (!located.ok) return { enabled: true, available: false, code: located.code, fix: located.fix, item: subject, plan: planPath };

  const paths = planDiagramPaths(planDirRel, generator.sourceExt);
  const absolute = Object.fromEntries(Object.entries(paths).map(([key, value]) => [key, path.resolve(projectRoot, value)]));
  const brief = range ? rangeBrief(read.plan, ref) : itemBrief(read.plan, await buildWaves(item, ctx));
  return {
    enabled: true,
    available: true,
    generator: generator.id,
    item: subject,
    subject: PLAN_SUBJECT,
    paths,
    brief,
    instructions: generator.instructions({ brief, paths: absolute, style: styleAbs != null && existsSync(styleAbs) ? styleAbs : null, skill: located.skill }),
  };
}

// A PROTOTYPE'S DIAGRAM (168/ADR-006) — dispatched on the item's type before any ADR check. The
// subject is a diagram NAME, the brief is the prose under `### <name>` in PROTOTYPE.md's
// `## Diagrams`, and the stem is the name. `--slug` and `diagram-item-delivered` do not apply: a
// prototype's wants change, so a drawn diagram is planned again whatever its status (§3).
async function planPrototype(item, input, diagrams, ctx) {
  const { projectRoot } = ctx.workspace;
  if (input.slug !== undefined) {
    throw commandError(`${item.ref} is a prototype: its diagram's stem is its name, so --slug does not apply.`, "diagram-slug-not-applicable", 400);
  }
  const name = input.adr;
  const stem = prototypeDiagramStem(name);
  let record = "";
  try {
    record = await readFile(path.join(item.dir, "PROTOTYPE.md"), "utf8");
  } catch (error) {
    if (error.code !== "ENOENT") throw error;
  }
  const brief = readPrototypeBrief(record, name);
  if (brief == null) {
    throw commandError(`${item.ref} has no "### ${name}" heading under "## Diagrams" in its PROTOTYPE.md.`, "diagram-name-unknown", 404);
  }
  if (brief === "") {
    throw commandError(`"### ${name}" carries no brief. The brief is the prose under the heading that says what to draw — write it first.`, "diagram-brief-missing", 422);
  }
  const styleAbs = diagrams.style == null ? null : path.resolve(projectRoot, diagrams.style);
  if (styleAbs != null && !existsSync(styleAbs)) {
    throw commandError(`work.diagrams.style names ${diagrams.style}, which does not exist.`, "diagram-style-missing", 422);
  }
  const generator = generatorFor(diagrams.generator);
  const located = generator.locate({ home: os.homedir() });
  if (!located.ok) return { enabled: true, available: false, code: located.code, fix: located.fix };

  const paths = diagramPaths(toPosix(path.relative(projectRoot, item.dir)), stem, generator.sourceExt, diagrams.formats);
  const absolute = Object.fromEntries(Object.entries(paths).map(([key, value]) => [key, path.resolve(projectRoot, value)]));
  return {
    enabled: true,
    available: true,
    generator: generator.id,
    item: item.ref,
    name,
    stem,
    paths,
    brief,
    instructions: generator.instructions({ brief, paths: absolute, style: styleAbs, skill: located.skill }),
  };
}

const diagramPlanCommand = {
  id: "diagram:plan",
  input: {
    type: "object",
    properties: {
      ref: { type: "string" },
      adr: { type: "string" },
      slug: { type: "string" },
    },
    required: ["ref", "adr"],
    additionalProperties: false,
  },

  async run(input, ctx) {
    const { projectRoot, config } = ctx.workspace;
    const ref = typeof input.ref === "string" ? input.ref.trim() : "";
    if (input.adr === PLAN_SUBJECT) return await planPlan(ref, ctx);
    if (input.adr === RETIRED_LOOP_SUBJECT) {
      throw commandError(`"${RETIRED_LOOP_SUBJECT}" is no longer a diagram subject (229/ADR-002 §5). Draw an item's plan, its build waves inside it, with \`aof diagram plan ${ref} ${PLAN_SUBJECT}\`.`, "diagram-subject-retired", 404);
    }
    const item = await resolveItemExact(ctx, ref);
    if (!item) throw commandError(`No item resolves to ref "${ref}".`, "ref-not-found", 404);

    const diagrams = resolveWorkDiagrams(config);
    if (!diagrams.enabled) return { enabled: false, reason: offReason(config) };

    requireLocalCheckout(item, ref);
    if (item.type === "prototype") return await planPrototype(item, input, diagrams, ctx);
    assertAdrId(input.adr);
    const architecture = await readArchitecture(item.dir);
    if (!hasAdrSection(architecture, input.adr)) {
      throw commandError(`${item.ref} has no "## ${input.adr}" heading in its ARCHITECTURE.md.`, "diagram-adr-unknown", 404);
    }
    const brief = readDiagramBrief(architecture, input.adr);
    if (brief == null) {
      throw commandError(
        `${input.adr} carries no "### Diagram" brief. The brief is the ADR's own statement of what to draw — write it first.`,
        "diagram-brief-missing",
        422,
      );
    }
    assertSlug(input.slug);
    if (item.status === "done") {
      throw commandError(`${item.ref} is done, and a delivered ADR's diagram is immutable — a changed design is a new ADR.`, "diagram-item-delivered", 409);
    }
    const styleAbs = diagrams.style == null ? null : path.resolve(projectRoot, diagrams.style);
    if (styleAbs != null && !existsSync(styleAbs)) {
      throw commandError(`work.diagrams.style names ${diagrams.style}, which does not exist.`, "diagram-style-missing", 422);
    }

    const generator = generatorFor(diagrams.generator);
    const located = generator.locate({ home: os.homedir() });
    if (!located.ok) return { enabled: true, available: false, code: located.code, fix: located.fix };

    const stem = diagramStem(input.adr, input.slug);
    const paths = diagramPaths(toPosix(path.relative(projectRoot, item.dir)), stem, generator.sourceExt, diagrams.formats);
    const absolute = Object.fromEntries(Object.entries(paths).map(([key, value]) => [key, path.resolve(projectRoot, value)]));
    return {
      enabled: true,
      available: true,
      generator: generator.id,
      item: item.ref,
      adr: input.adr,
      stem,
      paths,
      brief,
      instructions: generator.instructions({ brief, paths: absolute, style: styleAbs, skill: located.skill }),
    };
  },

  cli: {
    route: ["diagram", "plan"],
    spec: {
      usage: "aof diagram plan <ref> <ADR-NNN> --slug <slug> [--json]\n       aof diagram plan <ref|range> plan [--json]\n       aof diagram plan <prototype ref> <name> [--json]",
      flags: {
        slug: { type: "string", description: "the diagram's slug — its stem is ADR-NNN-<slug>" },
      },
    },

    argv: (positionals, options = {}) => ({
      ref: positionals[0],
      adr: positionals[1],
      ...(typeof options.slug === "string" ? { slug: options.slug } : {}),
    }),

    render(result) {
      // The plan subject writes nothing: it names the plan it would draw, which stays as it is.
      const planned = result.plan ? [`plan: ${result.plan} (unchanged; nothing drawn)`] : [];
      if (!result.enabled) return [...planned, `diagrams off — ${result.reason}`].join("\n");
      if (!result.available) return [...planned, `diagram generator missing (${result.code}) — ${result.fix}`].join("\n");
      if (result.subject === PLAN_SUBJECT) {
        return [
          `${result.item} plan — draw the plan with ${result.generator}`,
          `  plan:   ${result.paths.plan}`,
          `  source: ${result.paths.source}`,
          `  png:    ${result.paths.png}`,
          "",
          result.instructions,
        ].join("\n");
      }
      return [
        `${result.item} ${result.adr ?? result.name} — draw ${result.stem} with ${result.generator}`,
        `  source: ${result.paths.source}`,
        `  svg:    ${result.paths.svg}`,
        ...(result.paths.png ? [`  png:    ${result.paths.png}`] : []),
        "",
        result.instructions,
      ].join("\n");
    },

    json: (result) => result,
  },
};

return { diagramPlanCommand };
}
