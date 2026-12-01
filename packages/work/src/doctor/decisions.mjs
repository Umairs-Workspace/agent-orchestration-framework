import path from "node:path";
import { DECISIONS_DOC, readDecisions } from "@aof/contracts/decision-record";

export function decisionsLane(snapshot) {
  const findings = [];
  for (const item of snapshot.items) {
    const text = item.docTexts?.[DECISIONS_DOC];
    if (!text) continue;
    const file = path.join(item.dir, DECISIONS_DOC);
    const register = readDecisions(text);
    for (const entry of register.entries) {
      if (!entry.complete) findings.push({ code: "decision-incomplete", severity: "error", path: file,
        message: `${item.ref} ${entry.id} (line ${entry.line}) is missing ${entry.missing.join(", ")}` });
    }
    for (const id of register.duplicates) {
      findings.push({ code: "decision-duplicate", severity: "error", path: file,
        message: `${item.ref} uses decision id ${id} more than once` });
    }
  }
  return findings;
}
