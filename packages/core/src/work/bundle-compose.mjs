// Composition of a member's texts from slots and practice fragments (milestone 192 / story 00).
//
// ADR-001 §6 — the ONE home of the slot grammar, the decision of what is on, the selection of a
// slot's fragments and the composition of one text. It is pure: it imports nothing and reads no
// file, no environment and no home directory (FF-19207). The loader (`bundle.mjs`) reads every
// text through the asset seam and hands this module strings.
//
// ADR-001 §1 — a slot is the line `<!-- slot:<name> -->`, alone on its line (leading spaces are
// allowed and mean nothing). A name is lower-case words joined by dots and hyphens. Any other line,
// however close to that shape, is ordinary text.
// ADR-001 §3 — a BLOCK slot (blank line above it, or first line) joins its fragments by one blank
// line and, with nothing on, takes the blank line above it with it; an INLINE slot (text above it)
// joins them by a newline and, with nothing on, removes only its own line.
// ADR-002 §3 — a fragment file may hold several bodies, each under `<!-- fragment:<slot> -->`; only
// blank lines at either end of a body are dropped, never a line's indentation.
// ADR-002 §4, §5 — order is declared position; a fragment may replace one of its own contributor's
// fragments in the same target and slot.
// ADR-003 §1, §3 — a practice is on when every key it names holds the boolean `true` in the
// config handed in; `practiceStates` is the one resolver. 221/ADR-004 — a runtime-scoped fragment
// may name no practice, and is then always on for the runtimes it names.
// ADR-004 — a template variant stands in for one file of a template while its practice is on; two
// on for one file are a conflict, and a variant of a file no template holds is a load fault.

const SLOT_LINE = /^ *<!-- slot:([a-z][a-z0-9]*(?:[.-][a-z][a-z0-9]*)*) -->$/u;
const FRAGMENT_LINE = /^<!-- fragment:([^\s>]+) -->$/u;

// The runtime key a member's common source is filed under, beside the runtimes of its authored
// variants. It is not a runtime name, so it can never collide with one.
export const COMMON = "common";

const stripCr = (line) => line.replace(/\r$/u, "");

// The slot named on one line, or null when the line is not a well-formed marker.
export function slotOnLine(line) {
  return SLOT_LINE.exec(stripCr(line))?.[1] ?? null;
}

// Every slot a text carries, in order of appearance (a repeat is listed twice).
export function slotsOf(text) {
  const source = String(text);
  if (!source.includes("<!-- slot:")) return [];
  return source.split("\n").map(slotOnLine).filter(Boolean);
}

// The names a text carries more than once (ADR-002 §6: refused at load).
export function repeatedSlots(text) {
  const seen = new Set();
  const repeated = new Set();
  for (const name of slotsOf(text)) (seen.has(name) ? repeated : seen).add(name);
  return [...repeated];
}

// Compose one text: each marker line is replaced by `bodiesFor(name)` (an array of strings), in
// the shape the line above it decides. Nothing else in the text changes.
export function composeText(text, bodiesFor = () => []) {
  const source = String(text);
  if (!source.includes("<!-- slot:")) return source;
  const lines = source.split("\n");
  const out = [];
  lines.forEach((line, index) => {
    const name = slotOnLine(line);
    if (name == null) {
      out.push(line);
      return;
    }
    const block = index === 0 || stripCr(lines[index - 1]).trim() === "";
    const bodies = (bodiesFor(name) ?? []).filter((body) => body !== "");
    if (bodies.length === 0) {
      if (block && index > 0) out.pop();
      return;
    }
    out.push(...bodies.join(block ? "\n\n" : "\n").split("\n"));
  });
  return out.join("\n");
}

// Drop blank lines at either end of a body; keep every other character, indentation included.
function trimBlankLines(lines) {
  let start = 0;
  let end = lines.length;
  while (start < end && stripCr(lines[start]).trim() === "") start += 1;
  while (end > start && stripCr(lines[end - 1]).trim() === "") end -= 1;
  return lines.slice(start, end).join("\n");
}

// The body a fragment file holds for one section. A file with no `<!-- fragment:… -->` line is one
// body; a file with them holds one body per line, and a missing section answers null.
export function fragmentSection(text, section) {
  const lines = String(text).split("\n");
  const heads = lines.map((line, index) => [FRAGMENT_LINE.exec(stripCr(line))?.[1], index]).filter(([name]) => name);
  if (heads.length === 0) return trimBlankLines(lines);
  const found = heads.findIndex(([name]) => name === section);
  if (found === -1) return null;
  const from = heads[found][1] + 1;
  const to = found + 1 < heads.length ? heads[found + 1][1] : lines.length;
  return trimBlankLines(lines.slice(from, to));
}

function valueAt(config, dotted) {
  let value = config;
  for (const key of String(dotted).split(".")) {
    if (value == null || typeof value !== "object" || !Object.hasOwn(value, key)) return undefined;
    value = value[key];
  }
  return value;
}

// ADR-003 §1, §3 — `Map<practiceId, boolean>`: on when every key holds the boolean true.
export function practiceStates(practices, config) {
  return new Map((practices ?? []).map((practice) => [
    practice.id,
    Array.isArray(practice.keys) && practice.keys.length > 0 && practice.keys.every((key) => valueAt(config ?? {}, key) === true),
  ]));
}

// 198/ADR-001 §1 — a fragment that declares `runtimes` is for those runtimes alone; one that does
// not is for every runtime, as before.
export const isScoped = (fragment) => fragment?.runtimes !== undefined;
const isFor = (fragment, runtime) => !isScoped(fragment) || (runtime != null && fragment.runtimes.includes(runtime));

// 225/ADR-001 §1 — a fragment that declares `promptVersions` is for those prompt versions alone; one
// that does not is for every version, as before.
export const isForVersion = (fragment, promptVersion) => fragment?.promptVersions === undefined || (Array.isArray(fragment.promptVersions) && fragment.promptVersions.includes(promptVersion));
// A fragment no version 1 render can select: its prose reaches a version 2 session alone.
export const isVersionTwoOnly = (fragment) => fragment?.promptVersions !== undefined && !isForVersion(fragment, 1) && isForVersion(fragment, 2);

// The fragments that fill one slot of one target for one runtime, in declared order, with every
// replaced fragment dropped while its replacer is on (ADR-002 §4, §5). `fragments` is already in
// declared order. 198/ADR-001 §3 — a fragment not for `runtime` is dropped BEFORE the replacements
// are worked out, so a scoped replacer replaces only in its own runtimes. A null `runtime` selects
// the unscoped fragments alone: the body no runtime's own prose is in. 225/ADR-001 §2 — so is a
// fragment not for `promptVersion`, so a version-scoped replacer replaces only at its own versions.
export function selectFragments(fragments, states, { target, slot, runtime = null, promptVersion = 1 }) {
  const on = fragments.filter((fragment) => fragment.target === target && fragment.slot === slot && (fragment.practice == null || states.get(fragment.practice) === true) && isFor(fragment, runtime) && isForVersion(fragment, promptVersion));
  const replaced = new Set(on.map((fragment) => fragment.replaces).filter(Boolean));
  return on.filter((fragment) => !replaced.has(fragment.id));
}

// 225/ADR-001 §1 — the faults in a `promptVersions` list itself, checked on every fragment at every
// version: a list, not empty, each entry one of the known versions (`promptVersionNames`, handed in
// by the loader), and none named twice.
function promptVersionsListFaults(label, promptVersions, promptVersionNames) {
  const known = promptVersionNames.join(", ");
  const fix = `name the prompt versions it is for, as [2], or leave the field out for every version (${known})`;
  if (!Array.isArray(promptVersions)) return [`${label} declares "promptVersions" as ${JSON.stringify(promptVersions)}, which is not a list: ${fix}.`];
  if (promptVersions.length === 0) return [`${label} declares an empty "promptVersions", which names no prompt version: ${fix}.`];
  const faults = promptVersions.filter((version) => !promptVersionNames.includes(version))
    .map((version) => `${label} names ${JSON.stringify(version)} in its "promptVersions": ${JSON.stringify(version)} is not a known prompt version (${known}).`);
  const repeated = [...new Set(promptVersions.filter((version, index) => promptVersions.indexOf(version) !== index))];
  for (const version of repeated) faults.push(`${label} names ${JSON.stringify(version)} more than once in its "promptVersions": name each prompt version once.`);
  return faults;
}

// 198/ADR-001 §1 — the faults in a `runtimes` list itself, checked before any body: a list, not
// empty, and every name one the capability matrix holds (`runtimeNames`, handed in by the loader).
function runtimesListFaults(label, runtimes, runtimeNames) {
  const fix = "name the runtimes it is for, as [\"claude\"], or leave the field out for every runtime";
  if (!Array.isArray(runtimes)) return [`${label} declares "runtimes" as ${JSON.stringify(runtimes)}, which is not a list: ${fix}.`];
  if (runtimes.length === 0) return [`${label} declares an empty "runtimes", which names no runtime: ${fix}.`];
  const unknown = runtimes.filter((runtime) => !runtimeNames.includes(runtime));
  if (unknown.length === 0) return [];
  const names = unknown.map((runtime) => JSON.stringify(runtime)).join(", ");
  return [`${label} names the runtime${unknown.length > 1 ? "s" : ""} ${names} in its "runtimes", which the capability matrix does not hold: its runtimes are ${runtimeNames.map((runtime) => JSON.stringify(runtime)).join(", ")}.`];
}

// ADR-002 §6 — an unscoped fragment has a body for every runtime key whose texts carry its slot,
// and none for a key whose texts do not.
function unscopedBodyFaults(label, fragment, carriers) {
  const faults = [];
  for (const runtime of carriers) {
    if (!fragment.bodies.has(runtime)) faults.push(`${label} has no ${runtime} body for the slot "${fragment.slot}", which the ${runtime} text of ${fragment.target} carries.`);
  }
  for (const [runtime, body] of fragment.bodies) {
    if (!carriers.includes(runtime)) {
      faults.push(`${label} has a ${runtime} body for the slot "${fragment.slot}", which no ${runtime} text of ${fragment.target} carries.`);
    } else if (body == null) {
      faults.push(`${label}: ${fragment.problems?.get(runtime) ?? `its ${runtime} body cannot be read`}.`);
    }
  }
  return faults;
}

// 198/ADR-001 §2 — the body rule for a scoped fragment. A runtime it names renders the member from
// its own authored text when it has one, and from the common source otherwise; the rule of
// ADR-002 §6 runs over those keys alone, and a body under any other key is a contradiction.
function scopedBodyFaults(label, fragment, member) {
  const named = fragment.runtimes;
  const keys = new Set(named.map((runtime) => (member.texts.has(runtime) ? runtime : COMMON)));
  const carriers = runtimesCarrying(member, fragment.slot).filter((key) => keys.has(key));
  const slot = `the slot "${fragment.slot}"`;
  if (carriers.length === 0) {
    return [`${label} is for ${joinAnd(named)}, but no text ${joinAnd(named)} ${named.length > 1 ? "render" : "renders"} of ${fragment.target} carries ${slot}.`];
  }
  const faults = [];
  for (const key of carriers) {
    if (!fragment.bodies.has(key)) faults.push(`${label} has no ${key} body for ${slot}, which the ${key} text of ${fragment.target} carries.`);
  }
  for (const [key, body] of fragment.bodies) {
    if (key !== COMMON && !named.includes(key)) {
      faults.push(`${label} has a ${key} body for ${slot}, but it does not name "${key}" in its runtimes (${JSON.stringify(named)}): a runtime it does not name needs no body. Remove the body, or add "${key}" to its runtimes.`);
    } else if (key === COMMON && !keys.has(COMMON)) {
      faults.push(`${label} has a common body for ${slot}, which no runtime it names renders: ${joinAnd(named)} ${named.length > 1 ? "render" : "renders"} ${fragment.target} from ${named.length > 1 ? "their" : "its"} own text. Remove the common body.`);
    } else if (!carriers.includes(key)) {
      faults.push(`${label} has a ${key} body for ${slot}, which no ${key} text of ${fragment.target} carries.`);
    } else if (body == null) {
      faults.push(`${label}: ${fragment.problems?.get(key) ?? `its ${key} body cannot be read`}.`);
    }
  }
  return faults;
}

// The faults that stop a load (ADR-002 §6, §7). `practices` carry their `contributor`;
// `members` map `<kind>:<id>` to `{ contributor, texts: Map<runtimeKey, string[]> }`; `fragments`
// carry `contributor` and `bodies: Map<runtimeKey, string | null>` (null: the file or section is
// missing, with `problems` saying which). Every fault names what failed and the package it came from.
// `runtimeNames` are the capability matrix's runtimes, which a fragment's `runtimes` must name
// (198/ADR-001 §1); the loader hands them in, so this module imports nothing. 225/ADR-001 §1 —
// likewise `promptVersionNames`, the versions a `promptVersions` may name. A fragment that is not
// for `promptVersion` is judged on its lists alone: its target, slot and bodies are those of
// another version's texts, which this load does not hold.
export function contributionFaults({ practices = [], members = new Map(), fragments = [], runtimeNames = [], promptVersion = 1, promptVersionNames = [] }) {
  const faults = [];
  const practiceIds = new Set();
  for (const practice of practices) {
    if (!Array.isArray(practice.keys) || practice.keys.length === 0) {
      faults.push(`Practice "${practice.id}" contributed by ${practice.contributor} declares no keys.`);
    }
    practiceIds.add(practice.id);
  }
  for (const [target, member] of members) {
    for (const [runtime, texts] of member.texts) {
      for (const text of texts) {
        for (const slot of repeatedSlots(text)) {
          faults.push(`Bundle member "${target}" contributed by ${member.contributor} carries the slot "${slot}" more than once in its ${runtime} text.`);
        }
      }
    }
    faults.push(...memberSlotGaps(target, member));
  }
  const byId = new Map(fragments.map((fragment) => [fragment.id, fragment]));
  for (const fragment of fragments) {
    const label = `Fragment "${fragment.id}" contributed by ${fragment.contributor}`;
    // 221/ADR-004 — a fragment that names no practice is always on, so it may reach only the runtimes it names.
    if (fragment.practice == null) {
      if (!isScoped(fragment)) faults.push(`${label} names no practice and no runtimes: a fragment that is always on must name the runtimes it is for.`);
    } else if (!practiceIds.has(fragment.practice)) faults.push(`${label} names the practice "${fragment.practice}", which no bundle declares.`);
    if (fragment.promptVersions !== undefined) {
      const versionFaults = promptVersionsListFaults(label, fragment.promptVersions, promptVersionNames);
      if (versionFaults.length > 0) {
        faults.push(...versionFaults);
        continue;
      }
    }
    if (!isForVersion(fragment, promptVersion)) continue;
    const member = members.get(fragment.target);
    if (!member) {
      faults.push(`${label} names the target "${fragment.target}", which no bundle declares.`);
      continue;
    }
    const carriers = runtimesCarrying(member, fragment.slot);
    if (carriers.length === 0) {
      faults.push(`${label} names the slot "${fragment.slot}", which no text of ${fragment.target} carries.`);
      continue;
    }
    if (isScoped(fragment)) {
      const listFaults = runtimesListFaults(label, fragment.runtimes, runtimeNames);
      faults.push(...(listFaults.length > 0 ? listFaults : scopedBodyFaults(label, fragment, member)));
    } else {
      faults.push(...unscopedBodyFaults(label, fragment, carriers));
    }
    if (fragment.replaces != null) {
      const other = byId.get(fragment.replaces);
      if (!other) faults.push(`${label} replaces "${fragment.replaces}", which is not a declared fragment.`);
      else if (other.contributor !== fragment.contributor) faults.push(`${label} replaces "${other.id}", contributed by ${other.contributor}: a fragment may replace only its own package's.`);
      else if (other.target !== fragment.target || other.slot !== fragment.slot) faults.push(`${label} replaces "${other.id}", which fills ${other.target} slot "${other.slot}", not ${fragment.target} slot "${fragment.slot}".`);
    }
  }
  return faults;
}

// 192/ADR-004 §1, §3 — the faults that stop a load for a template variant. `templates` map a template
// id to the file names it holds; `variants` carry `contributor` and `text` (null: their own file
// cannot be read). Every fault names the variant and the package it came from.
export function templateVariantFaults({ practices = [], templates = new Map(), variants = [] }) {
  const practiceIds = new Set(practices.map((practice) => practice.id));
  const faults = [];
  for (const variant of variants) {
    const label = `Template variant "${variant.id}" contributed by ${variant.contributor}`;
    if (!practiceIds.has(variant.practice)) faults.push(`${label} names the practice "${variant.practice}", which no bundle declares.`);
    const name = String(variant.name ?? "");
    if (name === "" || /[\\/]/u.test(name)) {
      faults.push(`${label} names the file "${name}", which is not a single file name: a variant stands in for one file of its template, named without a path.`);
    } else if (!templates.has(variant.template)) {
      faults.push(`${label} names the template "${variant.template}", which no bundle declares.`);
    } else if (!templates.get(variant.template).includes(name)) {
      faults.push(`${label} stands in for "${name}", which the template "${variant.template}" does not hold.`);
    }
    if (variant.text == null) faults.push(`${label}: its own file "${variant.file}" is missing.`);
  }
  return faults;
}

// 192/ADR-004 §2, §3 — the variants whose practice is on, by `<template>/<name>`, and every file
// that more than one of them stands in for (refused at render by the loader, naming them all).
export function templateVariantsOn(variants, states) {
  const byFile = new Map();
  for (const variant of variants) {
    if (states.get(variant.practice) !== true) continue;
    const key = `${variant.template}/${variant.name}`;
    byFile.set(key, [...(byFile.get(key) ?? []), variant]);
  }
  const chosen = new Map();
  const conflicts = [];
  for (const [key, on] of byFile) {
    if (on.length === 1) chosen.set(key, on[0]);
    else conflicts.push(on);
  }
  return { chosen, conflicts };
}

// The runtime keys whose texts carry a slot.
export function runtimesCarrying(member, slot) {
  return [...member.texts].filter(([, texts]) => texts.some((text) => slotsOf(text).includes(slot))).map(([runtime]) => runtime);
}

// ADR-002 §7 — every slot of a member's common source is in each authored variant's texts.
export function memberSlotGaps(target, member) {
  const common = member.texts.get(COMMON) ?? [];
  const slots = new Set(common.flatMap(slotsOf));
  const gaps = [];
  for (const [runtime, texts] of member.texts) {
    if (runtime === COMMON) continue;
    const carried = new Set(texts.flatMap(slotsOf));
    for (const slot of slots) {
      if (!carried.has(slot)) gaps.push(`Bundle member "${target}" contributed by ${member.contributor} carries the slot "${slot}" in its common source but not in its ${runtime} text.`);
    }
  }
  return gaps;
}

// ── what a render was built with, and what it is now (192/03, ADR-006, ADR-007) ─────────────────
// Each of these takes the answer `practiceStates` gave, so the list, the record and the doctor's
// comparison can never decide "on" a second way (ADR-003 §3).

// ADR-007 §1 — the declared practices, in declared order, each with whether it is on. 198/ADR-001 §5
// — a practice `runtimes` names (see `practiceRuntimes`) carries them; any other carries no field.
export function practiceList(practices, states, runtimes = new Map()) {
  return (practices ?? []).map(({ id, title, summary, keys }) => ({
    id, title: title ?? id, summary: summary ?? "", keys: [...(keys ?? [])], on: states.get(id) === true,
    ...(runtimes.has(id) ? { runtimes: [...runtimes.get(id)] } : {}),
  }));
}

// 198/ADR-001 §5 — the runtimes each scoped practice reaches: a practice with at least one fragment,
// whose every fragment declares `runtimes` and which ships no template variant (a template reaches
// every runtime). The union of its fragments' runtimes, in `order` (the capability matrix's).
export function practiceRuntimes(members, order = []) {
  const byPractice = new Map();
  for (const member of members ?? []) {
    if (member.practice == null || (member.kind !== "fragment" && member.kind !== "template-variant")) continue;
    const entry = byPractice.get(member.practice) ?? { scoped: true, runtimes: new Set(), fragments: 0 };
    if (member.kind === "template-variant" || !Array.isArray(member.runtimes)) entry.scoped = false;
    else {
      entry.fragments += 1;
      for (const runtime of member.runtimes) entry.runtimes.add(runtime);
    }
    byPractice.set(member.practice, entry);
  }
  const rank = (runtime) => (order.includes(runtime) ? order.indexOf(runtime) : order.length);
  return new Map([...byPractice]
    .filter(([, entry]) => entry.scoped && entry.fragments > 0)
    .map(([id, entry]) => [id, [...entry.runtimes].sort((a, b) => rank(a) - rank(b))]));
}

// ADR-006 §1 — the record a render writes into the lock's `work` section: one boolean per id.
export function practiceRecord(practices, states) {
  return Object.fromEntries((practices ?? []).map(({ id }) => [id, states.get(id) === true]));
}

// The members each practice's prose lands in, as `<kind>:<id>` in declared order: the target of each
// of its fragments, and `template:<template>/<file>` for each of its template variants.
export function practiceTargets(members) {
  const targets = new Map();
  for (const member of members ?? []) {
    let target = null;
    if (member.kind === "fragment") target = member.target;
    else if (member.kind === "template-variant") target = `template:${member.template}/${member.name}`;
    if (target == null || member.practice == null) continue;
    const list = targets.get(member.practice) ?? [];
    if (!list.includes(target)) list.push(target);
    targets.set(member.practice, list);
  }
  return targets;
}

export const PRACTICE_RENDER_STALE = "practice-render-stale";
export const PRACTICE_RENDER_UNRECORDED = "practice-render-unrecorded";
export const PRACTICE_NO_EFFECT = "practice-no-effect";
export const PRACTICE_BRIEF_ONLY = "practice-brief-only";
const RUN_UPDATE = "Run `aof work update`.";

// 225/ADR-001 §3 — the runtimes whose session reads version 2 text at prompt version 2. Codex's
// version 2 bodies are codex-prompt-v2's, so a Codex session still reads the version 1 skill.
export const PROMPT_V2_SESSION_RUNTIMES = Object.freeze(["claude", "opencode"]);

// 225/ADR-001 §5 — each practice's brief fragments (those a version 2 load selects for an agent
// brief) and its version-2-only fragments, as `{ target, runtimes? }`, the facts `practice-brief-only`
// is judged on. No field pairs a brief with its twin, so the two lists are kept apart.
export function practiceBriefs(members) {
  const byPractice = new Map();
  for (const member of members ?? []) {
    if (member.kind !== "fragment" || member.practice == null) continue;
    const entry = byPractice.get(member.practice) ?? { briefs: [], twins: [] };
    const fact = { target: member.target, ...(Array.isArray(member.runtimes) ? { runtimes: [...member.runtimes] } : {}) };
    if (isVersionTwoOnly(member)) entry.twins.push(fact);
    else if (String(member.target).startsWith("agent:") && isForVersion(member, 2)) entry.briefs.push(fact);
    byPractice.set(member.practice, entry);
  }
  return byPractice;
}

// "a", "a and b", "a, b and c".
function joinAnd(items) {
  return items.length <= 1 ? items.join("") : `${items.slice(0, -1).join(", ")} and ${items.at(-1)}`;
}

const TARGET_NOUN = Object.freeze({ command: ["command", "commands"], agent: ["brief", "briefs"], skill: ["skill", "skills"] });

// "the refine command and the aof-product-owner, aof-architect and aof-qa briefs": the targets grouped
// by kind, in the order each kind first appears.
export function targetPhrase(targets) {
  const groups = new Map();
  for (const target of targets ?? []) {
    const at = String(target).indexOf(":");
    const kind = at === -1 ? "member" : String(target).slice(0, at);
    const id = at === -1 ? String(target) : String(target).slice(at + 1);
    groups.set(kind, [...(groups.get(kind) ?? []), id]);
  }
  const phrases = [...groups].map(([kind, ids]) => {
    if (kind === "template") return joinAnd(ids.map((id) => `the template file ${id}`));
    const [one, many] = TARGET_NOUN[kind] ?? [kind, `${kind}s`];
    return `the ${joinAnd(ids)} ${ids.length === 1 ? one : many}`;
  });
  return phrases.length === 0 ? "the rendered commands" : joinAnd(phrases);
}

// 198/ADR-001 §5 — a practice that is on, whose prose is for runtimes none of which this project
// renders (`runtimes`: the ones its lock records), has no effect here. One warning per practice.
function noEffectFindings(facts, anchor) {
  const project = Array.isArray(facts.runtimes) ? facts.runtimes : [];
  return (facts.practices ?? [])
    .filter((practice) => practice.on === true && Array.isArray(practice.runtimes) && practice.runtimes.length > 0)
    .filter((practice) => !practice.runtimes.some((runtime) => project.includes(runtime)))
    .map((practice) => ({
      code: PRACTICE_NO_EFFECT,
      severity: "warn",
      path: anchor,
      message: `practice "${practice.id}" is on, but its prose is for ${joinAnd(practice.runtimes)} alone, and this project renders ${joinAnd(project)}: it reaches none of the runtimes this project renders, so it has no effect here. Turn it off, or install this project for ${practice.runtimes.length > 1 ? "one of them" : practice.runtimes[0]} as well.`,
    }));
}

// 225/ADR-001 §5 — at prompt version 2 a session reads no brief. A practice that is on, with a brief
// fragment for a runtime this project renders a version 2 session on, and no version-2-only fragment
// for that runtime, reaches no session there. One warning per practice and runtime.
const reachesRuntime = (fact, runtime) => !Array.isArray(fact.runtimes) || fact.runtimes.includes(runtime);
function briefOnlyFindings(facts, anchor) {
  if (facts.promptVersion !== 2) return [];
  const project = Array.isArray(facts.runtimes) ? facts.runtimes : [];
  const named = (runtime) => facts.runtimeNames?.[runtime] ?? runtime;
  const findings = [];
  for (const practice of (facts.practices ?? []).filter((entry) => entry.on === true)) {
    for (const runtime of PROMPT_V2_SESSION_RUNTIMES.filter((entry) => project.includes(entry))) {
      const briefs = (practice.briefs ?? []).filter((brief) => reachesRuntime(brief, runtime));
      if (briefs.length === 0 || (practice.twins ?? []).some((twin) => reachesRuntime(twin, runtime))) continue;
      findings.push({
        code: PRACTICE_BRIEF_ONLY,
        severity: "warn",
        path: anchor,
        message: `practice "${practice.id}" is on, but on ${named(runtime)} its role prose lands only in ${targetPhrase(briefs.map((brief) => brief.target))}, and a version 2 session reads no brief: this project is at prompt version 2, so that prose reaches no session there. The practice's package needs a fragment with "promptVersions": [2] in a version 2 command for ${named(runtime)}; until it ships one, set "version" to "1" in .aof/aof.config.json to keep what the practice does.`,
      });
    }
  }
  return findings;
}

// ADR-006 §2, §3 — the lane's judgement, a pure function of the facts core read at the doctor's edge:
//   { installed, recorded, runtimes, promptVersion?, runtimeNames?,
//     practices: [{ id, keys, on, targets, runtimes?, briefs?, twins? }] }
// `installed` false (no `work` section) is no install to judge; `recorded` null is an install that
// predates the record, told once; otherwise each DECLARED practice is compared with the record, a
// practice the record does not name counting as rendered off. Every finding is anchored at `anchor`
// (the work directory), so a scoped doctor run reports it once. 198/ADR-001 §5 — an on practice that
// reaches none of the project's runtimes is told too, whether or not the install has a record, and
// so, at prompt version 2, is one whose role prose lands only in briefs (225/ADR-001 §5).
export function practiceRenderFindings(facts, anchor) {
  if (facts == null || facts.installed !== true) return [];
  const findings = [];
  if (facts.recorded == null || typeof facts.recorded !== "object" || Array.isArray(facts.recorded)) {
    findings.push({
      code: PRACTICE_RENDER_UNRECORDED,
      severity: "warn",
      path: anchor,
      message: "this install does not record which practices its commands were rendered with (it was rendered before aof recorded them), so the doctor cannot tell whether a practice key has changed since. " + RUN_UPDATE,
    });
    return [...findings, ...noEffectFindings(facts, anchor), ...briefOnlyFindings(facts, anchor)];
  }
  for (const practice of facts.practices ?? []) {
    const rendered = facts.recorded[practice.id] === true;
    const on = practice.on === true;
    if (rendered === on) continue;
    const keys = (practice.keys ?? []).join(" + ");
    const plural = (practice.keys ?? []).length > 1;
    const where = targetPhrase(practice.targets);
    findings.push(on
      ? {
        code: PRACTICE_RENDER_STALE,
        severity: "error",
        path: anchor,
        message: `practice "${practice.id}" is on (${keys} ${plural ? "are" : "is"} true in .aof/aof.config.json), but the commands were rendered without it: ${where} lack its prose. ${RUN_UPDATE}`,
      }
      : {
        code: PRACTICE_RENDER_STALE,
        severity: "warn",
        path: anchor,
        message: `practice "${practice.id}" is off (${keys} ${plural ? "are not all" : "is not"} true in .aof/aof.config.json), but the commands still hold its prose: ${where} were rendered with it on. ${RUN_UPDATE}`,
      });
  }
  return [...findings, ...noEffectFindings(facts, anchor), ...briefOnlyFindings(facts, anchor)];
}
