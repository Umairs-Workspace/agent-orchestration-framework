// `work:controls-check` — the control registry's ONE verdict (228/ADR-006 §1). It runs the
// validation, then reports the groundedness, over ONE load of the registry, and returns both as two
// keys of one result.
//
// 229/ADR-008 — A THIRD REPORT, THE PLANS. Every `execution/plan.json` under `work.dir` is read and
// judged by `validatePlan` from `@aof/contracts`, and its findings sit under a key of their own.
//
// ONLY THE VALIDATION AND THE PLANS CAN FAIL IT. Groundedness is advisory today and stays advisory:
// an unanchored loop, a stale authority or a self-referential component is reported and never moves the exit.
// The exit rule is the validation's own — any `error` finding exits 1 — and a plan's error is judged
// by the same rule, under its own key.
//
// The two halves are the pre-rename `work:loops-validate` and `work:loops-groundedness`, merged
// with their bodies unchanged: `validateControls` is the validation's run over a loaded model and
// `groundControls` is the groundedness report's. Both stay exported so a caller that wants one half
// (the document writer, a test) asks for it without re-deriving it.
import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import { PLAN_DIR, PLAN_FILE, validatePlan } from "@aof/contracts/work-plan";

import {
  buildGroundednessReport,
  CHECK_IDS,
  checkActuatorArbitration,
  checkAnchorGrounding,
  checkGrounding,
  checkPairing,
  checkReferenceOwnership,
  checkTimescale,
} from "../checks.mjs";
import { moduleDeclares } from "../module-declares.mjs";

function compareCodeUnits(left, right) {
  return left < right ? -1 : left > right ? 1 : 0;
}

function displayPath(value) {
  return path.relative(process.cwd(), value) || ".";
}

// ---------------------------------------------------------------- validation ----

const CHECKS = Object.freeze({
  grounding: checkGrounding,
  "anchor-grounding": checkAnchorGrounding,
  pairing: checkPairing,
  "reference-ownership": checkReferenceOwnership,
  "actuator-arbitration": checkActuatorArbitration,
  timescale: checkTimescale,
});

// The validation of a loaded registry model: the loader's own findings, then every check in
// `CHECK_IDS` order.
export function validateControls(model) {
  const findings = [...model.findings];
  const checks = {};
  for (const id of CHECK_IDS) {
    const ownFindings = model.present ? CHECKS[id](model) : [];
    checks[id] = { ran: model.present, findings: ownFindings.length };
    findings.push(...ownFindings);
  }
  return {
    source: model.source,
    present: model.present,
    findings,
    summary: {
      error: findings.filter((item) => item.severity === "error").length,
      warn: findings.filter((item) => item.severity === "warn").length,
      checks,
    },
  };
}

// ------------------------------------------------------------- groundedness ----

function configDeclares(config, dottedPath) {
  if (typeof dottedPath !== "string" || dottedPath.length === 0) return false;
  let current = config;
  for (const segment of dottedPath.split(".")) {
    if (current == null || typeof current !== "object" || !Object.hasOwn(current, segment)) return false;
    current = current[segment];
  }
  return true;
}

function within(root, relative) {
  const target = path.resolve(root, relative);
  const rel = path.relative(root, target);
  return rel !== "" && !rel.startsWith("..") && !path.isAbsolute(rel) ? target : null;
}

async function moduleResolves(pointer, root, readText, resolveFrameworkModule) {
  // A framework record's pointer is resolved exactly as the loader resolves it: through the
  // composition binding the installed core derives from current source, when one is supplied.
  const target = resolveFrameworkModule ? await resolveFrameworkModule(pointer.operand, root) : within(root, pointer.operand);
  if (target == null) return false;
  const source = await readText(target, "utf8").catch(() => null);
  return moduleDeclares(source, pointer.symbol);
}

export async function resolveAnchorAuthorities(model, workspace, {
  hasCommand = () => false,
  readText = readFile,
  getFrameworkRoot,
  resolveFrameworkModule,
} = {}) {
  const resolutions = {};
  const anchors = model.nodes.filter((node) => node.kind === "anchor").sort((left, right) => compareCodeUnits(left.id, right.id));
  for (const node of anchors) {
    const entry = node.fields?.observes;
    const pointer = entry?.pointer;
    let resolved = false;
    if (entry?.kind === "pointer" && pointer != null) {
      if (pointer.scheme === "command") resolved = Boolean(hasCommand(pointer.operand));
      if (pointer.scheme === "config") resolved = configDeclares(workspace?.config, pointer.operand);
      if (pointer.scheme === "module") {
        const record = await readText(node.path, "utf8").catch(() => "");
        const framework = /^# aof-generated: true\b/mu.test(record);
        const root = framework ? getFrameworkRoot() : workspace?.projectRoot;
        resolved = typeof root === "string" && await moduleResolves(pointer, root, readText, framework ? resolveFrameworkModule : undefined);
      }
    }
    resolutions[node.id] = Object.freeze({ pointer: entry?.raw ?? null, resolved });
  }
  return Object.freeze(resolutions);
}

function groundedSummary(components, unanchoredLoops) {
  const result = {
    components: components.length,
    anchored: 0,
    exogenousOnly: 0,
    selfReferential: 0,
    stale: 0,
    unanchoredLoops: unanchoredLoops.length,
  };
  for (const component of components) {
    if (component.verdict === "anchored") result.anchored += 1;
    if (component.verdict === "exogenous-only") result.exogenousOnly += 1;
    if (component.verdict === "self-referential") result.selfReferential += 1;
    if (component.verdict === "stale") result.stale += 1;
  }
  return result;
}

function emptyGroundedness(source, state, error = null) {
  return {
    source,
    present: state === "absent" ? false : null,
    state,
    components: [],
    unanchoredLoops: [],
    authorities: [],
    findings: [],
    summary: groundedSummary([], []),
    error,
  };
}

// The groundedness report of a loaded registry model. A registry that is not there is `absent`, which
// is a state of the report and not a failure of it.
export async function groundControls(model, workspace, options = {}) {
  if (!model.present) return emptyGroundedness(model.source, "absent");

  const resolutions = await resolveAnchorAuthorities(model, workspace, options);
  const report = buildGroundednessReport(model, resolutions);
  const authorities = Object.entries(resolutions)
    .map(([anchor, value]) => ({ anchor, ...value }))
    .sort((left, right) => compareCodeUnits(left.anchor, right.anchor));
  return {
    source: model.source,
    present: true,
    state: "reported",
    components: report.components,
    unanchoredLoops: report.unanchoredLoops,
    authorities,
    findings: [...model.findings, ...report.findings],
    summary: groundedSummary(report.components, report.unanchoredLoops),
    error: null,
  };
}

// ------------------------------------------------------------------- plans ----

// Every plan under the work tree, item and range plans alike (229/ADR-008 §1): an item's at
// `<item folder>/execution/plan.json`, a range's at `<work.dir>/execution/<first>-<last>/plan.json`
// (ADR-001 §1). A plan that is not JSON is reported as `plan-unreadable`, never skipped: a check that
// cannot read a plan has not passed it.
//
// THE WALK IS THE TREE, NOT `listItems` (127/ADR-001's one enumerator), deliberately: a plan file the
// enumerator would not reach — under a folder the item grammar rejects — is still a plan someone
// wrote, and a check that skips it has passed what it never read.
export async function checkPlans(workspace, { readText = readFile, listDir = readdir } = {}) {
  const root = workspace?.workDir ?? null;
  if (root == null) return { root, plans: 0, findings: [], summary: { error: 0 } };
  const suffix = `${path.sep}${PLAN_DIR}${path.sep}${PLAN_FILE}`;
  const entries = await listDir(root, { recursive: true }).catch((error) => {
    if (error?.code === "ENOENT") return [];
    throw error;
  });
  const isRangePlan = (file) => path.basename(file) === PLAN_FILE && path.dirname(path.dirname(file)) === path.join(root, PLAN_DIR);
  const files = entries.map((entry) => path.join(root, String(entry))).filter((file) => file.endsWith(suffix) || isRangePlan(file)).sort(compareCodeUnits);
  const findings = [];
  for (const file of files) {
    let plan;
    try {
      plan = JSON.parse(await readText(file, "utf8"));
    } catch (error) {
      findings.push({ code: "plan-unreadable", severity: "error", path: file, step: null, message: `${displayPath(file)} is not a readable JSON plan: ${error?.message ?? String(error)}` });
      continue;
    }
    findings.push(...validatePlan(plan, { path: file }).map((item) => ({ ...item, message: item.message.replaceAll(file, displayPath(file)) })));
  }
  return { root, plans: files.length, findings, summary: { error: findings.filter((item) => item.severity === "error").length } };
}

function renderPlans(result) {
  const lines = [`Plans: ${result.plans} plan(s), ${result.summary.error} error(s).`];
  for (const item of result.findings) lines.push(`${item.severity} · ${item.code} · ${displayPath(item.path)}${item.step ? ` · ${item.step}` : ""} · ${item.message}`);
  return lines;
}

// ------------------------------------------------------------------ the verb ----

function renderValidation(result) {
  const lines = [`Control registry findings: ${result.summary.error} error(s), ${result.summary.warn} warning(s).`];
  for (const item of result.findings) {
    lines.push(`${item.severity} · ${item.code} · ${displayPath(item.path)} · ${item.message}`);
  }
  return lines;
}

function renderGroundedness(result) {
  const lines = [
    `Groundedness: ${result.summary.components} component(s), ${result.summary.unanchoredLoops} unanchored loop(s).`,
  ];
  for (const component of result.components) {
    const ground = component.groundClasses.length > 0 ? ` · ground ${component.groundClasses.join(", ")}` : "";
    const stale = component.staleAuthorities.length > 0 ? ` · stale ${component.staleAuthorities.join(", ")}` : "";
    lines.push(`${component.verdict} · [${component.members.join(", ")}]${ground}${stale}`);
  }
  for (const id of result.unanchoredLoops) lines.push(`unanchored · ${id}`);
  return lines;
}

function renderRegistry(result) {
  const { validation, groundedness } = result;
  const source = displayPath(validation.source);
  if (validation.present === false && validation.findings.length === 0) return `No control registry is declared at ${source}.`;
  if (validation.present === false) return renderValidation(validation).join("\n");
  if (groundedness.state === "unreadable") {
    return [...renderValidation(validation), "", `Control registry unreadable at ${source}: ${groundedness.error.message}`].join("\n");
  }
  return [...renderValidation(validation), "", ...renderGroundedness(groundedness)].join("\n");
}

export function createControlsCheckCommand({
  loadLoops,
  hasCommand = () => false,
  readText = readFile,
  getFrameworkRoot,
  resolveFrameworkModule,
} = {}) {
  return {
    id: "work:controls-check",
    input: { type: "object", properties: {}, additionalProperties: false },

    async run(_input, ctx) {
      const plans = await checkPlans(ctx.workspace, { readText });
      // ONE load, shared by both halves.
      let model;
      try {
        model = await loadLoops(ctx.workspace);
      } catch (error) {
        // A registry that cannot be read is reported rather than thrown: the validation carries it as its
        // one error (so the verb exits 1) and the groundedness report is `unreadable`, as the standalone
        // groundedness verb always answered. A caller that must tell "unreadable" from "invalid" reads
        // `groundedness.state` (`work:doctor`'s loop-ready lane does, and keeps it a registry fault).
        const source = path.resolve(ctx.workspace?.aofDir ?? ctx.workspace?.projectRoot ?? ".", "controls");
        const failure = { code: "registry-unreadable", message: error?.message ?? String(error) };
        return {
          validation: {
            source,
            present: null,
            findings: [{ code: failure.code, severity: "error", path: source, message: failure.message }],
            summary: { error: 1, warn: 0, checks: {} },
          },
          groundedness: emptyGroundedness(source, "unreadable", failure),
          plans,
        };
      }
      const validation = validateControls(model);
      const groundedness = await groundControls(model, ctx.workspace, { hasCommand, readText, getFrameworkRoot, resolveFrameworkModule });
      return { validation, groundedness, plans };
    },

    cli: {
      route: ["work", "controls", "check"],
      spec: { usage: "aof work controls check [--json]", flags: {} },
      argv: () => ({}),
      render(result) {
        const registry = renderRegistry(result);
        return result.plans.plans === 0 && result.plans.findings.length === 0 ? registry : [registry, "", ...renderPlans(result.plans)].join("\n");
      },
      json: (result) => ({
        validation: {
          ...result.validation,
          source: displayPath(result.validation.source),
          findings: result.validation.findings.map((item) => ({ ...item, path: displayPath(item.path) })),
        },
        groundedness: {
          ...result.groundedness,
          source: displayPath(result.groundedness.source),
          findings: result.groundedness.findings.map((item) => ({ ...item, path: displayPath(item.path) })),
        },
        plans: {
          ...result.plans,
          root: result.plans.root == null ? null : displayPath(result.plans.root),
          findings: result.plans.findings.map((item) => ({ ...item, path: displayPath(item.path) })),
        },
      }),
      // The validation and the plans decide the exit: groundedness is advisory (228/ADR-006 §1,
      // 229/ADR-008 §2).
      exit: (result) => (result.validation.summary.error > 0 || result.plans.summary.error > 0 ? 1 : 0),
    },
  };

}
