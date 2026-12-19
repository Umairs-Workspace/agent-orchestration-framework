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

export function validateProposal(p, source, guidance = false) {
  const common = ["source", "wording", "cause", "scope", "approach", "rationale"];
  fields(p, guidance ? [...common, "guidance"] : p?.approach === "guidance" ? common :
    [...common, "control", "fitness", "check", "registration", "examples"]);
  requireThat(p.source === source && common.every(key => filled(p[key])),
    "Link the lesson and give the original wording, cause, scope, approach and rationale.");
  if (guidance) {
    requireThat(p.approach === "guidance", "Use the guidance approach with --guidance.");
    return validateGuidance(p.guidance);
  }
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

// Only reviewed text crosses a checkout boundary. Keep the JSON digest,
// approval history and optimistic file writes byte-sensitive.
export const checkoutText = text => text === null || /\r(?!\n)/u.test(text) ? text : text.replaceAll("\r\n", "\n");
export function matchesText(text, expected) {
  const lf = checkoutText(text);
  return digest(lf) === expected || (lf !== null && !lf.includes("\r") && digest(lf.replaceAll("\n", "\r\n")) === expected)
    || digest(text) === expected;
}

export function portableProposal(p) {
  if (!p.check) return p;
  const file = value => ({ ...value, content: checkoutText(value.content) });
  return { ...p, check: file(p.check), registration: file(p.registration) };
}

export async function snapshot(root, p, controls, before) {
  const rows = controls.filter(row => row.control === p.control);
  requireThat(rows.length <= 1, "Ambiguous fitness identity.");
  const [check, registration] = await Promise.all([p.check, p.registration].map(file => readText(root, file.path)));
  const hash = (text, key) => before && matchesText(text, before[key]) ? before[key] : digest(checkoutText(text));
  return { check: hash(check, "check"), registration: hash(registration, "registration"), fitness: rows[0]?.entry ?? null };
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
  return current.check === digest(checkoutText(p.check.content)) && current.registration === digest(checkoutText(p.registration.content))
    && current.fitness?.trim() === p.fitness.trim();
}

// Verification and replay must attribute the same runner output to the same
// example. Flat TAP adds workspace, suite and timing information.
export function exampleName(row, { check, examples }) {
  if (row.file && row.file !== check.path) return null;
  const names = Object.values(examples);
  if (names.includes(row.name)) return row.name;
  if (row.file !== check.path || typeof row.name !== "string") return null;
  const title = row.name.replace(/ # time=[\d.]+ms$/u, "");
  const matches = names.filter(name => title.endsWith(" > " + name));
  return matches.length === 1 ? matches[0] : null;
}

export function passed(out, p) {
  if (!out.launched || out.exit !== 0 || out.runner?.outcome !== "exited" || out.runner.exitCode !== 0 ||
      !out.report?.ok || out.report.contradiction || out.report.failures.length ||
      out.selected.length !== 1 || out.selected[0] !== p.check.path || out.gate) return false;
  const examples = Object.values(p.examples).map(name => {
    const matches = out.report.cases.filter(row => exampleName(row, p) === name);
    return matches.length === 1 && matches[0].status === "passed" ? matches[0] : null;
  });
  return examples.every(Boolean) && new Set(examples).size === examples.length;
}

// Only these reviewed fields enter runtime instructions. The operator's
// original correction and inferred cause stay in the review history.
function validateGuidance(g) {
  const outputs = ["rule", "question", "claim"].filter(k => g && Object.hasOwn(g, k));
  fields(g, ["decisions", "paths", "phases", "mechanical", "judgement", ...outputs]);
  const safe = s => filled(s) && s === s.trim() && s.length <= 500 &&
    !/[\x00-\x1f\x7f]|\{\{|<!--|-->|\u2028|\u2029/u.test(s);
  requireThat(outputs.length && [...outputs, "mechanical", "judgement"].every(k => safe(g[k])),
    "Supply a rule, question or evidence claim and separate mechanical coverage from judgement. Use literal single lines.");
  for (const key of ["decisions", "paths", "phases"]) {
    const values = g[key];
    requireThat(Array.isArray(values) && values.length > 0 && values.length <= 16 &&
      new Set(values).size === values.length && values.every(safe), "Expected distinct " + key + ".");
  }
  requireThat(g.phases.every(phase => ["refine", "build", "review", "verify"].includes(phase)),
    "Expected refine, build, review or verify.");
  requireThat(g.decisions.every(s => /[\p{L}\p{N}]/u.test(s)), "Name the decisions this guidance covers.");
  // A literal directory, optionally followed by a filename pattern or a recursive glob.
  // Never accept absolute paths, traversal, shell expansions or a catch-all at the root.
  for (const selector of g.paths) {
    const parts = selector.split("/");
    requireThat(parts.every((part, i) => /^[A-Za-z0-9_*-][A-Za-z0-9_.*-]*$/u.test(part) &&
      !part.endsWith(".") && (!part.includes("*") || (i > 0 && (i === parts.length - 1 ||
        (part === "**" && i === parts.length - 2))))), "Expected a project directory or anchored file pattern.");
  }
}
