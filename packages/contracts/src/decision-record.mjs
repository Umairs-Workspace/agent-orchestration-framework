// The optional register shared by a milestone's stories (213/ADR-002).
export const DECISIONS_DOC = "DECISIONS.md";
export const DECISION_ID = String.raw`D[1-9]\d*`;
const heading = new RegExp(`^## (${DECISION_ID}) · (.+)$`);
const field = /^- \*\*(Settles|Decision|Evidence|Why|Taken|Stage):\*\*(.*)$/u;
const required = ["settles", "decision", "evidence", "why", "taken"];

function evidencePointers(value) {
  return value.split(";").map(part => part.trim()).filter(part =>
    part !== "" && !/^(?:none|no evidence)[.!]?$/iu.test(part) && !/\bnothing\b.*\b(?:bore|bears|bearing)\b/iu.test(part));
}

export function readDecisions(text) {
  const entries = [];
  const malformed = [];
  const counts = new Map();
  const seenFields = new Set();
  const conflicting = new Set();
  let current = null;
  // Preserve line numbers for diagnostics while ignoring even an unfinished comment.
  const visible = String(text ?? "").replace(/<!--[\s\S]*?(?:-->|$)/gu, comment => comment.replace(/[^\n]/gu, ""));
  for (const [index, line] of visible.split(/\r?\n/u).entries()) {
    const decisionHeading = /^ {0,3}#{1,6}\s+[Dd]\d/u.test(line);
    if (decisionHeading || /^#{1,2}(?:\s|$)/u.test(line)) {
      const match = heading.exec(line);
      current = null;
      seenFields.clear();
      if ((!match || !match[2].trim()) && (decisionHeading || /^##\s+(?:D(?:\b|[-?])|\S+ · )/u.test(line))) malformed.push(index + 1);
      if (match && match[2].trim()) {
        const id = match[1];
        current = { id, line: index + 1, question: match[2].trim(), settles: "", decision: "", evidence: [], why: "", taken: "" };
        entries.push(current);
        counts.set(id, (counts.get(id) ?? 0) + 1);
      }
    } else if (current) {
      const match = field.exec(line);
      if (match) {
        const key = match[1].toLowerCase();
        if (seenFields.has(key)) {
          malformed.push(index + 1);
          conflicting.add(current);
        }
        seenFields.add(key);
        current[key] = key === "evidence" ? evidencePointers(match[2]) : match[2].trim();
      }
    }
  }
  for (const entry of entries) {
    entry.missing = required.filter(key => entry[key].length === 0);
    if (entry.stage !== undefined && !["refine", "build", "verify"].includes(entry.stage)) entry.missing.push("stage");
    entry.complete = entry.missing.length === 0 && !conflicting.has(entry);
  }
  const duplicates = [...counts.keys()].filter(id => counts.get(id) > 1);
  return { entries, duplicates, ...(malformed.length ? { malformed } : {}) };
}

// A duplicated heading never anchors a claim, even if one copy is complete.
export function decisionNamed(register, id) {
  if (!register || register.duplicates.includes(id)) return null;
  return register.entries.find(entry => entry.id === id) ?? null;
}
