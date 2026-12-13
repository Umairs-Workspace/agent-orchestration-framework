// The range plan's nodes (229/ADR-005 §3, 229/04): which of a range's members wait for which, and why.
// PURE — the members, their `depends` and declared files, and a graph-impact answer go in; the nodes
// come out. It reads no file, asks no graph and imports nothing, so every edge is testable by value.
// The assessment (`commands/assess.mjs`) reads the stream, asks the injected graph port, and hands
// the answers here; the plan store writes what this builds.
//
// THE EDGES. `depends` between members draws the edges. A pair `depends` leaves unordered is checked
// for coupling: graph impact over each member's declared files. Coupled, or coupling unknown, the
// pair is drawn sequential, lower-numbered first, with the reason; only a pair the graph finds
// uncoupled is left as parallel branches. Unknown is never parallel (a member with no declared
// files, a file the graph does not cover, a graph that is unavailable).

export const RANGE_REF_RE = /^(\d+)-(\d+)$/;

// `<first>-<last>` → the numbers it bounds, or null when the ref is not a range.
export function parseRangeRef(ref) {
  const match = RANGE_REF_RE.exec(String(ref ?? "").trim());
  if (match === null) return null;
  return { lo: Number.parseInt(match[1], 10), hi: Number.parseInt(match[2], 10) };
}

const numberOf = (value) => Number.parseInt(String(value), 10);
const norm = (file) => String(file).replaceAll("\\", "/");
const sameFile = (left, right) => left === right || left.endsWith(`/${right}`) || right.endsWith(`/${left}`);

// Whether `from` waits on `to`, directly or through other nodes, over `edges` (ref → [{ on }]).
function reaches(edges, from, to) {
  const seen = new Set();
  const queue = [from];
  while (queue.length > 0) {
    const current = queue.shift();
    for (const { on } of edges.get(current) ?? []) {
      if (on === to) return true;
      if (!seen.has(on)) {
        seen.add(on);
        queue.push(on);
      }
    }
  }
  return false;
}

// The `depends` edges between members: `edges.get(ref)` lists what `ref` waits on. A dependency
// outside the range, or on itself, draws nothing.
function dependsEdges(members) {
  const edges = new Map(members.map((member) => [member.ref, []]));
  for (const member of members) {
    for (const entry of member.depends ?? []) {
      const target = members.find((other) => other.ref !== member.ref && /^\d+$/.test(String(entry)) && numberOf(other.number) === numberOf(entry));
      if (target === undefined || edges.get(member.ref).some((edge) => edge.on === target.ref)) continue;
      edges.get(member.ref).push({ on: target.ref, via: "depends", reason: `${member.ref} depends on ${target.ref}` });
    }
  }
  return edges;
}

const ordered = (edges, left, right) => reaches(edges, left, right) || reaches(edges, right, left);

// Every pair `depends` leaves unordered whose members both declare files: the pairs that need the
// graph. The assessment asks the port only when this is not empty, and only for these members' files.
export function pairsNeedingGraph(members) {
  const edges = dependsEdges(members);
  const pairs = [];
  for (const [index, lo] of members.entries()) {
    for (const hi of members.slice(index + 1)) {
      if (!ordered(edges, lo.ref, hi.ref) && (lo.files ?? []).length > 0 && (hi.files ?? []).length > 0) pairs.push([lo, hi]);
    }
  }
  return pairs;
}

// The coupling of `earlier` and `later` under `impact`: `{ coupled, reason }`, `{ unknown, reason }` or
// null (uncoupled). `impact` is `{ unavailable: "<why>" }`, or `{ files: Map<declared path, { present,
// dependencies, dependents }> }`; anything else is read as unavailable.
function couplingOf(earlier, later, impact) {
  if (impact?.unavailable !== undefined || !(impact?.files instanceof Map)) {
    return { unknown: true, reason: `coupling unknown: the code graph is unavailable (${impact?.unavailable ?? "no graph port"})` };
  }
  const answers = (member) => member.files.map((file) => ({ file: norm(file), answer: impact.files.get(norm(file)) }));
  const early = answers(earlier);
  const late = answers(later);
  const touches = (answer, file) => [...(answer?.dependents ?? []), ...(answer?.dependencies ?? [])].some((other) => sameFile(norm(other), file));
  for (const left of early) {
    for (const right of late) {
      if (sameFile(left.file, right.file) || (left.answer?.present === true && touches(left.answer, right.file)) || (right.answer?.present === true && touches(right.answer, left.file))) {
        return { coupled: true, reason: `${later.ref} is coupled to ${earlier.ref}: ${left.file} and ${right.file}` };
      }
    }
  }
  const uncovered = [...early, ...late].find((each) => each.answer?.present !== true);
  return uncovered === undefined ? null : { unknown: true, reason: `coupling unknown: ${uncovered.file} is not covered by the code graph` };
}

const gateIdFor = (index) => (index === 0 ? "gate" : `gate-${index + 1}`);

// The range's nodes, in member order: each member's item node, a decision node after a spike that a
// member depends on, then the gates, then a join when more than one node ends the range.
//   members  [{ ref, number, type, depends: [text], files: [path] }], in number order
//   impact   what `couplingOf` reads
//   gates    [{ members: [ref], reason, source }] — the operator's and a model's joint gates
export function buildRangeNodes({ members, impact = null, gates = [] }) {
  const edges = dependsEdges(members);

  // A spike that a member depends on settles, through a decision node, whether that member is built.
  const decided = new Set(members.filter((member) => member.type === "spike" && members.some((other) => edges.get(other.ref).some((edge) => edge.on === member.ref))).map((member) => member.ref));

  for (const [index, lo] of members.entries()) {
    for (const hi of members.slice(index + 1)) {
      if (ordered(edges, lo.ref, hi.ref)) continue;
      const lacking = (lo.files ?? []).length === 0 ? lo : (hi.files ?? []).length === 0 ? hi : null;
      const found = lacking !== null ? { unknown: true, reason: `coupling unknown: ${lacking.ref} has no declared files` } : couplingOf(lo, hi, impact);
      if (found !== null) edges.get(hi.ref).push({ on: lo.ref, via: "coupling", reason: found.reason });
    }
  }

  const order = new Map(members.map((member, index) => [member.ref, index]));
  const nodes = [];
  for (const member of members) {
    const waits = [...edges.get(member.ref)].sort((left, right) => order.get(left.on) - order.get(right.on));
    const after = [...new Set(waits.map((edge) => (edge.via === "depends" && decided.has(edge.on) ? `decision-${edge.on}` : edge.on)))];
    nodes.push({
      id: member.ref,
      kind: "item",
      ref: member.ref,
      after,
      source: "assessment",
      reason: waits.length === 0 ? null : waits.map((edge) => edge.reason).join("; "),
    });
    if (decided.has(member.ref)) {
      const dependents = members.filter((other) => edges.get(other.ref).some((edge) => edge.on === member.ref && edge.via === "depends"));
      nodes.push({
        id: `decision-${member.ref}`,
        kind: "decision",
        ref: member.ref,
        after: [member.ref],
        source: "assessment",
        reason: dependents.map((other) => `${other.ref} depends on spike ${member.ref}`).join("; "),
      });
    }
  }

  for (const [index, gate] of gates.entries()) {
    const gated = members.filter((member) => gate.members.includes(member.ref)).map((member) => member.ref);
    nodes.push({ id: gateIdFor(index), kind: "gate", members: gated, after: gated, source: gate.source, reason: gate.reason });
  }

  const waitedOn = new Set(nodes.flatMap((node) => node.after));
  const ends = nodes.filter((node) => !waitedOn.has(node.id)).map((node) => node.id);
  if (ends.length > 1) nodes.push({ id: "join", kind: "join", after: ends, source: "assessment", reason: "the range ends when every branch has" });
  return nodes;
}
