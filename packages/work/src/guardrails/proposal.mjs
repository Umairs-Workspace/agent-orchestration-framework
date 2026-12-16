import { createHash } from "node:crypto";
import { commandError } from "@aof/contracts/error";
import { fitnessDeclarations } from "../audit/controls.mjs";
import { qualifiedRefsIn } from "../declared-id.mjs";
import { readText } from "./project.mjs";

export function requireThat(condition, message, code = "guardrail-invalid") {
  if (!condition) throw commandError(message, code, 400);
}

// Object key order and indentation in a scratch file are not new decisions.
export function digest(value) {
  const data = JSON.stringify(value, (_, entry) => entry && typeof entry === "object" && !Array.isArray(entry)
    ? Object.fromEntries(Object.keys(entry).sort().map(key => [key, entry[key]])) : entry);
  return createHash("sha256").update(data).digest("hex");
}
const filled = value => typeof value === "string" && value.trim() !== "";

export function qualified(value, kind) {
  const [ref] = qualifiedRefsIn(value);
  requireThat(ref && ref.ref === value && ref.id.startsWith(kind) && !value.startsWith("m"),
    `Expected a qualified ${kind} reference.`);
  return ref;
}

export async function controlsFor(root, items) {
  const rows = await Promise.all(items.map(async item => {
    const text = await readText(root, item.dir + "/ARCHITECTURE.md");
    return fitnessDeclarations(text).filter(row => row.id.startsWith("FF"))
      .map(row => ({ ...row, control: item.ref + "/" + row.id }));
  }));
  return rows.flat();
}

// Whitelist the review format. Neither feedback nor a draft supplies a command,
// a permission, a decision, or its own result.
function fields(object, names) {
  requireThat(object && typeof object === "object" && !Array.isArray(object)
    && Object.keys(object).every(key => names.includes(key))
    && names.every(key => Object.hasOwn(object, key)), `Expected exactly ${names.join(", ")}.`);
}

export function validateProposal(p, source) {
  const common = ["source", "wording", "cause", "scope", "approach", "rationale"];
  fields(p, p?.approach === "guidance" ? common :
    [...common, "control", "fitness", "check", "registration", "examples"]);
  requireThat(p.source === source && common.every(key => filled(p[key])),
    "Link the lesson and give the original wording, cause, scope, approach and rationale.");
  if (p.approach === "guidance") return;
  requireThat(["new", "repair"].includes(p.approach), "Choose new, repair or guidance.");
  const { id } = qualified(p.control, "FF");
  for (const file of [p.check, p.registration]) {
    fields(file, ["path", "content"]);
    requireThat(filled(file.path) && filled(file.content) && !/^\.(?:git|aof)(?:\/|$)/iu.test(file.path),
      "Provide project files with their exact proposed contents.");
  }
  requireThat(p.check.path !== p.registration.path &&
    p.registration.content.includes(p.check.path.split("/").at(-1)), "Registration must name the check.");
  fields(p.examples, ["reject", "allow"]);
  requireThat(filled(p.examples.reject) && filled(p.examples.allow) && p.examples.reject !== p.examples.allow,
    "Provide two distinct case names for the rejected and allowed examples.");
  requireThat(filled(p.fitness) && !/[\r\n]/u.test(p.fitness), "Provide one fitness row.");
  const [row] = fitnessDeclarations("## Fitness functions\n| ID | Invariant | Enforced by |\n| --- | --- | --- |\n" + p.fitness);
  requireThat(row?.id === id && row.entry.trim() === p.fitness.trim() && !row.pending && row.controls.includes(p.check.path),
    "The proposed fitness row must declare this control and cite the check.");
}

export async function snapshot(root, p, controls) {
  const rows = controls.filter(row => row.control === p.control);
  requireThat(rows.length <= 1, "Ambiguous fitness identity.");
  const [check, registration] = await Promise.all([p.check, p.registration].map(file => readText(root, file.path)));
  return { check: digest(check), registration: digest(registration), fitness: rows[0]?.entry ?? null };
}

export function checkChoice(p, controls, before) {
  if (p.approach === "repair") {
    requireThat(before.fitness, "Identify the existing control and explain why it missed the incident.");
  } else {
    const existing = controls.find(row => row.control === p.control || row.controls.includes(p.check.path));
    requireThat(!existing, `Review and repair existing control ${existing?.control} first.`);
  }
}

export function landed(p, current) {
  return current.check === digest(p.check.content) && current.registration === digest(p.registration.content)
    && current.fitness?.trim() === p.fitness.trim();
}

export function passed(out, p) {
  if (!out.launched || out.exit !== 0 || out.runner?.outcome !== "exited" || out.runner.exitCode !== 0 ||
      !out.report?.ok || out.report.contradiction || out.report.failures.length ||
      !out.selected.includes(p.check.path)) return false;
  return Object.values(p.examples).every(name => {
    const matches = out.report.cases.filter(row => row.name === name);
    return matches.length === 1 && matches[0].status === "passed";
  });
}
