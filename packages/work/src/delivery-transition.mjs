import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { readDecisions } from "@aof/contracts/decision-record";
import { deliveryRequirement, normalizeDelivery, recordedDelivery } from "@aof/contracts/delivery";
import { commandError } from "@aof/contracts/error";
import { writeText } from "@aof/foundation/fs";
import { parseFrontmatter, recordDoc } from "./records.mjs";

const optional = file => readFile(file, "utf8").catch(error => {
  if (error.code !== "ENOENT") throw error;
  return "";
});
const digest = parts => createHash("sha256").update(JSON.stringify(parts)).digest("hex");
const conflict = message => { throw commandError(message, "delivery-conflict", 409); };

function changeMethod(text, method, reason) {
  const lines = text.split(/\r?\n/u);
  const end = lines.indexOf("---", 1);
  if (lines[0] !== "---" || end < 1) conflict("Repair the milestone frontmatter before changing delivery.");
  const header = lines.slice(1, end).filter(line => !/^delivery(?:Reason)?:/u.test(line));
  header.push("delivery: " + method);
  if (reason) header.push("deliveryReason: " + reason);
  return ["---", ...header, ...lines.slice(end)].join(text.includes("\r\n") ? "\r\n" : "\n");
}

export async function deliveryStatus(item) {
  if (item.type !== "milestone" || !item.dir) return {};
  const text = await optional(path.join(item.dir, recordDoc(item)));
  const meta = parseFrontmatter(text);
  const delivery = recordedDelivery(meta, text);
  return meta.delivery === undefined ? {} : { delivery, deliveryReason: meta.deliveryReason ?? null };
}

// Compute the entire candidate first, including its post-transition revision. Only
// assessment commits it, after validating the plan. The old pin stays in force
// until the last write, so incomplete transitions cannot admit the old evidence.
export async function planDelivery(item, prior, { config, requested, readRuns, at, accepting = false }) {
  if (item.type !== "milestone") {
    if (requested !== undefined) conflict("Choose delivery on a milestone.");
    return null;
  }
  const file = name => path.join(item.dir, name);
  const doc = recordDoc(item);
  const source = await optional(file(doc));
  // Without a pin or a readable record there is no delivery assertion.
  // Keep the ordinary audit, plan checks and record writer authoritative.
  if (!source && accepting && !prior?.assessed?.delivery) return null;
  if (!source) conflict("Restore " + doc + " before continuing " + item.ref + ".");
  const meta = parseFrontmatter(source);
  const current = recordedDelivery(meta, source);
  const pin = prior?.assessed?.delivery;
  const project = config?.work?.deliveryRequirement;
  if (meta.delivery === undefined && !pin && requested === undefined && meta.deliveryRequirement === undefined && project === undefined) return null;
  const header = source.match(/^---\r?\n([\s\S]*?)\r?\n---/u)?.[1];
  if ((header?.match(/^deliveryRequirement:/gmu) ?? []).length > 1) {
    conflict("Record one unambiguous deliveryRequirement on " + item.ref + ".");
  }
  const desired = requested === undefined ? current : normalizeDelivery(requested);
  const policy = [...new Set([deliveryRequirement(project), deliveryRequirement(meta.deliveryRequirement)].filter(Boolean))].join(". ");
  const delivery = policy ? "acceptance-criteria" : desired;
  const previous = pin ?? (prior ? "acceptance-criteria" : current);
  const accepted = [item.status, meta.status].includes("done");
  if (accepted && (desired !== current || delivery !== previous || current !== previous)) conflict(item.ref + " is already accepted. Its delivery is fixed.");
  const downgrade = previous !== "spec" && (desired === "spec" || current === "spec");
  if (downgrade && (meta.status !== "not-started" || (await readRuns(item)).length > 0)) {
    conflict(item.ref + " has started. Restore acceptance-criteria and its required checks.");
  }
  const escalation = (previous === "spec" || current === "spec") && delivery !== "spec";
  const reason = policy || (escalation ? meta.deliveryReason || "Scenario delivery requested during assessment" : delivery === current ? meta.deliveryReason : null);
  const updated = current !== delivery || (escalation && !meta.deliveryReason) || (requested && !meta.delivery) || (!accepted && policy && policy !== meta.deliveryReason)
    ? changeMethod(source, delivery, reason) : source;
  const register = await optional(file("DECISIONS.md"));
  let decisions = register;
  const changes = [];
  if (escalation) {
    const state = await optional(file("STATE.md"));
    const key = "Delivery checkpoint " + digest([item.ref, prior?.assessed?.revision, reason]).slice(0, 16);
    const steps = (prior?.steps ?? []).filter(step => step.required).map(step => step.step);
    if (!state.includes(key)) changes.push(["STATE.md", state, state.trimEnd() + "\n\n## " + key +
      "\n\n" + at + " · " + item.ref + " paused for acceptance-criteria refinement. " + reason +
      ". Retain existing evidence and checks" + (steps.length ? " (" + steps.join(", ") + ")" : "") + ".\n"]);
    if (!register.includes(key)) {
      const entries = readDecisions(register).entries;
      const id = 1 + Math.max(0, ...entries.map(entry => Number(entry.id.slice(1))));
      decisions = (register.trimEnd() || "---\ndoc: decisions\n---\n# Decisions") +
        "\n\n## D" + id + " · Which delivery method is required for " + item.ref + "?\n\n" +
        "- **Settles:** " + item.ref + " delivery\n- **Decision:** Refine the existing milestone under acceptance-criteria.\n" +
        "- **Evidence:** STATE.md (" + key + ")\n- **Why:** " + reason + "\n- **Taken:** aof work assess " + item.ref + " at " + at + "\n";
      changes.push(["DECISIONS.md", register, decisions]);
    }
  }
  if (updated !== source) {
    // The old plan is the durable recovery marker for an active spec. Publish
    // the method first so even a one-off --delivery survives a crash.
    if (pin === "spec") changes.unshift([doc, source, updated]);
    else changes.push([doc, source, updated]);
  }
  const contract = updated.replace(/^---\r?\n[\s\S]*?\r?\n---/u, header => header.replace(/^(?:status|updated):.*\r?\n/gmu, ""));
  const revision = digest([item.ref, contract, decisions, await optional(file("ARCHITECTURE.md")), await optional(file("SECURITY.md")), policy]);
  return {
    source: updated,
    record: { delivery, deliveryReason: reason ?? null, revision },
    async commit() {
      for (const [name, before, after] of changes) {
        if (await optional(file(name)) !== before) conflict(name + " changed during assessment. Reassess " + item.ref + ".");
        await writeText(file(name), after);
      }
    },
  };
}
