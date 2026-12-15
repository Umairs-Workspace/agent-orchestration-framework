import path from "node:path";
import { DECISIONS_DOC, readDecisions } from "@aof/contracts/decision-record";

export function decisionsLane(snapshot) {
  const findings = [];
  for (const item of snapshot.items) {
    const text = item.docTexts?.[DECISIONS_DOC];
    if (!text) continue;
    const file = path.join(item.dir, DECISIONS_DOC);
    const register = readDecisions(text);
    for (const line of register.malformed ?? []) {
      findings.push({ code: "decision-malformed", severity: "error", path: file, message: `${item.ref} malformed decision at line ${line}` });
    }
    for (const entry of register.entries) {
      if (entry.missing.includes("stage")) findings.push({ code: "decision-invalid-stage", severity: "error", path: file,
        message: `${item.ref} ${entry.id} (line ${entry.line}) Stage must be refine, build or verify` });
      const missing = entry.missing.filter(key => key !== "stage");
      const labels = missing.map(key => key === "taken" ? "taken (attribution)" : key);
      if (missing.length) findings.push({ code: "decision-incomplete", severity: "error", path: file,
        message: `${item.ref} ${entry.id} (line ${entry.line}) is missing ${labels.join(", ")}` });
    }
    for (const id of register.duplicates) {
      findings.push({ code: "decision-duplicate", severity: "error", path: file,
        message: `${item.ref} uses decision id ${id} more than once, so it has no unique anchor` });
    }
  }
  return findings;
}
