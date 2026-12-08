// FF-19206 — every fragment lands on every runtime (milestone 192 / story 00, ADR-002 §6, §7),
// amended in place by FF-19801 (milestone 198 / story 00, 198/ADR-001 §1, §2).
//
// Covers the FF-19206 scenarios of 192/00's
//   tasks/02_each-runtime-gets-the-body-written-for-it.feature
// and the FF-19801 scenarios of 198/00's
//   tasks/00_a-fragment-names-the-runtimes-it-is-for.feature
//
// FF-19801 — a fragment that declares `runtimes` names only runtimes the capability matrix holds,
// has a body for each runtime it names whose texts carry the slot, and none for a runtime it does
// not name. A named runtime's texts are its authored variant's, or the common source's when it has
// none. A fragment that declares no `runtimes` is held to FF-19206's rule, unchanged.
//
// For each fragment: its practice, target and slot are declared; each runtime whose texts carry the
// slot has a body for it. And every slot of a member's common source is in each authored variant's
// texts. The control reads the descriptor and the raw texts itself — it never asks the loader,
// whose refusal is what it audits — and runs over the shipped bundle and 192/00's fixture bundle,
// so it is never empty while the shipped bundle declares no fragment.
//
// 225/ADR-001 — a fragment is judged against the texts of a prompt version it is for: a version 2
// twin ("promptVersions": [2]) against the members the version 2 overlay installs, every other
// fragment against version 1's, as before. A twin's slot is in a version 2 text, which a version 1
// descriptor does not hold.
import assert from "node:assert/strict";
import { readAssetText } from "../../../packages/core/src/asset-base.mjs";
import { RUNTIMES } from "../../../packages/core/src/model.mjs";
import { applyPromptVersion, readDescriptor } from "../../../packages/core/src/work/bundle.mjs";
import { slotsOf } from "../../../packages/core/src/work/bundle-compose.mjs";
import { BASE_FILES, baseFixture, scopedFixture } from "../../../packages/core/test/bundle-compose.suite.mjs";

const COMMON = "common";

function section(text, name) {
  if (!name) return text;
  return text.split(`<!-- variant:${name} -->`)[1]?.split(/<!-- variant:[^>]+ -->/u)[0] ?? "";
}

// `Map<"<kind>:<id>", Map<runtime, string[]>>` — each member's raw texts by runtime key.
function memberTexts(descriptor, readText) {
  const read = (member, file, name) => section(readText(member.assetClass ?? "bundle", file), name);
  const members = new Map();
  for (const member of descriptor.members.filter((entry) => ["agent", "command", "skill"].includes(entry.kind))) {
    const texts = new Map([[COMMON, [read(member, member.file)]]]);
    for (const [runtime, variant] of Object.entries(member.variants ?? {})) {
      if (variant === null) continue;
      texts.set(runtime, [read(member, variant.file, variant.section), ...(variant.associatedFiles ?? []).map((attachment) => read(member, attachment.file, attachment.section))]);
    }
    members.set(`${member.kind}:${member.id}`, texts);
  }
  return members;
}

const carriers = (texts, slot) => [...texts].filter(([, list]) => list.some((text) => slotsOf(text).includes(slot))).map(([runtime]) => runtime);

// FF-19801 — the gaps of a fragment that declares `runtimes`.
function scopedGaps(fragment, texts, bodies, carrying) {
  const gap = (runtime, why) => ({ fragment: fragment.id, runtime, slot: fragment.slot, why });
  const named = fragment.runtimes;
  if (!Array.isArray(named) || named.length === 0) return [gap("-", "its runtimes are not a non-empty list")];
  const unknown = named.filter((runtime) => !Object.hasOwn(RUNTIMES, runtime));
  if (unknown.length > 0) return unknown.map((runtime) => gap(runtime, "the capability matrix holds no such runtime"));
  const keyOf = (runtime) => (texts.has(runtime) ? runtime : COMMON);
  const keys = new Set(named.map(keyOf));
  const gaps = [];
  if (!carrying.some((key) => keys.has(key))) gaps.push(gap(named.join(", "), "no text the runtimes it names render carries the slot"));
  for (const runtime of named) {
    if (carrying.includes(keyOf(runtime)) && !bodies.has(keyOf(runtime))) gaps.push(gap(runtime, `it names ${runtime}, whose text carries the slot, and has no ${keyOf(runtime)} body`));
  }
  for (const key of bodies) {
    if (key !== COMMON && !named.includes(key)) gaps.push(gap(key, `it has a ${key} body and does not name ${key}`));
    else if (key === COMMON && !keys.has(COMMON)) gaps.push(gap(COMMON, "it has a common body that no runtime it names renders"));
  }
  return gaps;
}

// The prompt version a fragment is judged at: the first it names, so a version 2 twin is judged
// against version 2's texts; a fragment for every version, or for version 1, at version 1.
const versionOf = (fragment) => (Array.isArray(fragment.promptVersions) && !fragment.promptVersions.includes(1) ? fragment.promptVersions[0] : 1);
const atVersionTwo = (descriptor) => applyPromptVersion(descriptor, { version: "2" });

// Each gap, named by fragment, runtime and slot. `overlay` is the version 2 descriptor of a base
// descriptor; it is read only when a fragment is for version 2 alone.
export function landingGaps({ descriptor, readText, overlay = atVersionTwo }) {
  const byVersion = new Map([[1, memberTexts(descriptor, readText)]]);
  const membersAt = (version) => {
    if (!byVersion.has(version)) byVersion.set(version, memberTexts(overlay(descriptor), readText));
    return byVersion.get(version);
  };
  const members = byVersion.get(1);
  const practices = new Set((descriptor.practices ?? []).map((practice) => practice.id));
  const fragments = descriptor.members.filter((member) => member.kind === "fragment");
  const gaps = [];
  for (const fragment of fragments) {
    const texts = membersAt(versionOf(fragment)).get(fragment.target);
    const bodies = new Set([...(fragment.file ? [COMMON] : []), ...Object.keys(fragment.variants ?? {})]);
    // 221/ADR-004 — a fragment that names no practice is always on, and so must name the runtimes it is for.
    if (fragment.practice == null) {
      if (fragment.runtimes === undefined) gaps.push({ fragment: fragment.id, runtime: "-", slot: fragment.slot, why: "it names no practice and no runtimes" });
    } else if (!practices.has(fragment.practice)) gaps.push({ fragment: fragment.id, runtime: "-", slot: fragment.slot, why: `its practice "${fragment.practice}" is not declared` });
    if (!texts) {
      gaps.push({ fragment: fragment.id, runtime: "-", slot: fragment.slot, why: `its target "${fragment.target}" is not declared` });
      continue;
    }
    const carrying = carriers(texts, fragment.slot);
    if (carrying.length === 0) gaps.push({ fragment: fragment.id, runtime: "-", slot: fragment.slot, why: `no text of ${fragment.target} carries the slot` });
    else if (fragment.runtimes !== undefined) gaps.push(...scopedGaps(fragment, texts, bodies, carrying));
    else for (const runtime of carrying) if (!bodies.has(runtime)) gaps.push({ fragment: fragment.id, runtime, slot: fragment.slot, why: `the ${runtime} text carries the slot and the fragment has no ${runtime} body` });
  }
  for (const [target, texts] of members) {
    const common = new Set((texts.get(COMMON) ?? []).flatMap(slotsOf));
    for (const [runtime, list] of texts) {
      if (runtime === COMMON) continue;
      const carried = new Set(list.flatMap(slotsOf));
      for (const slot of common) {
        if (carried.has(slot)) continue;
        const named = fragments.filter((fragment) => fragment.target === target && fragment.slot === slot).map((fragment) => fragment.id);
        gaps.push({ fragment: named.join(", ") || `(${target})`, runtime, slot, why: `${target} carries the slot in its common source and not in its ${runtime} text` });
      }
    }
  }
  return gaps;
}

const describe = (gaps) => gaps.map(({ fragment, runtime, slot, why }) => `fragment ${fragment}, runtime ${runtime}, slot ${slot}: ${why}`).join("; ");
const assertLands = (gaps, what) => assert.deepEqual(gaps, [], `${what}: ${describe(gaps)}`);

const shipped = () => ({ descriptor: readDescriptor(), readText: readAssetText });
// FF-19801's fixture leg: 192/00's fixture with the Claude-only fragment ("notes-demo").
const scoped = (plant = () => {}) => {
  const load = scopedFixture(plant);
  return { descriptor: load.descriptor(), readText: load.readText };
};
const fixture = (files = BASE_FILES, mutate = () => {}) => {
  const load = baseFixture({ files: { ...files } });
  const descriptor = load.descriptor();
  mutate(descriptor);
  return { descriptor, readText: load.readText };
};

export const archTests = [
  {
    name: "arch/192 FF-19206: every shipped fragment names a declared practice, member and carried slot, with a body for each runtime that carries it",
    run: () => assertLands(landingGaps(shipped()), "the shipped bundle"),
  },
  {
    name: "arch/192 FF-19206: the same checks hold over a fixture bundle that declares fragments, so the control is never empty",
    run: () => {
      const subject = fixture();
      assert.ok(subject.descriptor.members.some((member) => member.kind === "fragment"), "the fixture declares fragments");
      assertLands(landingGaps(subject), "the fixture bundle");
    },
  },
  {
    name: "arch/198 FF-19801 · a scoped fragment names real runtimes and has a body for exactly those that carry its slot — over the shipped bundle and a fixture bundle that declares a Claude-only fragment",
    run: () => {
      assertLands(landingGaps(shipped()), "the shipped bundle");
      const subject = scoped();
      assert.ok(subject.descriptor.members.some((member) => member.kind === "fragment" && Array.isArray(member.runtimes)), "the fixture declares a scoped fragment, so the scoped leg is never empty");
      assertLands(landingGaps(subject), "the fixture bundle");
    },
  },
  ...[
    ["a Claude-only fragment given a Codex body",
      () => scoped((doc, notes) => { notes.variants = { codex: { file: "fragments/notes/claude.codex.md" } }; }), { fragment: "notes-demo", runtime: "codex", slot: "demo.notes" }],
    ['a fragment naming the runtime "claud"',
      () => scoped((doc, notes) => { notes.runtimes = ["claud"]; }), { fragment: "notes-demo", runtime: "claud", slot: "demo.notes" }],
    ['a fragment naming "claude" and "codex" with no Codex body, for a slot Codex carries',
      () => scoped((doc, notes) => { notes.runtimes = ["claude", "codex"]; }), { fragment: "notes-demo", runtime: "codex", slot: "demo.notes" }],
  ].map(([planted, subject, expected]) => ({
    name: `arch/198 FF-19801 · each planted gap turns the control red — ${planted}`,
    run: () => {
      const gaps = landingGaps(subject());
      assert.ok(gaps.some((gap) => gap.fragment === expected.fragment && gap.runtime === expected.runtime && gap.slot === expected.slot), `the control names the fragment, the runtime and the slot: ${describe(gaps)}`);
      assert.throws(() => assertLands(gaps, "planted"), (error) => [expected.fragment, expected.runtime, expected.slot].every((name) => error.message.includes(name)));
    },
  })),
  ...[
    ["a slot added to a common source and not to its Codex procedure",
      () => fixture({ ...BASE_FILES, "commands/demo.md": BASE_FILES["commands/demo.md"].replace("After.", "After.\n\n<!-- slot:demo.extra -->") }, (descriptor) => {
        descriptor.members.push({ id: "notes-extra", kind: "fragment", practice: "notes", target: "command:demo", slot: "demo.extra", file: "fragments/notes/demo.md", assetClass: "package:@aof/fixture-first" });
      }), { fragment: "notes-extra", runtime: "codex", slot: "demo.extra" }],
    ["a fragment with a common body and no Codex body, for a slot Codex carries",
      () => fixture(BASE_FILES, (descriptor) => { delete descriptor.members.find((member) => member.id === "notes-demo").variants; }), { fragment: "notes-demo", runtime: "codex", slot: "demo.notes" }],
    ["a fragment whose slot no text of its target carries",
      () => fixture(BASE_FILES, (descriptor) => { descriptor.members.find((member) => member.id === "notes-demo").slot = "demo.ghost"; }), { fragment: "notes-demo", runtime: "-", slot: "demo.ghost" }],
  ].map(([planted, subject, expected]) => ({
    name: `arch/192 FF-19206 planted: ${planted} turns the control red`,
    run: () => {
      const gaps = landingGaps(subject());
      assert.ok(gaps.some((gap) => gap.fragment.includes(expected.fragment) && gap.runtime === expected.runtime && gap.slot === expected.slot), `the control names the fragment, the runtime and the slot: ${describe(gaps)}`);
      assert.throws(() => assertLands(gaps, "planted"), (error) => [expected.fragment, expected.slot].every((name) => error.message.includes(name)));
    },
  })),
  // 225/01 task 01 — a version 2 twin is judged against the version 2 texts, and passes; one that
  // names a runtime it has no body for still turns the control red.
  {
    name: "arch/225 FF-19801 · each version 2 twin is judged against the texts the version 2 overlay installs",
    run: () => {
      const subject = shipped();
      const twins = subject.descriptor.members.filter((member) => member.kind === "fragment" && Array.isArray(member.promptVersions));
      assert.equal(twins.length, 7, "the shipped bundle declares the seven twins");
      let judgedAtTwo = false;
      const gaps = landingGaps({ ...subject, overlay: (base) => { judgedAtTwo = true; return applyPromptVersion(base, { version: "2" }); } });
      assert.ok(judgedAtTwo, "the twins were judged against the version 2 descriptor");
      assertLands(gaps, "the shipped bundle with its twins");
    },
  },
  {
    name: "arch/225 FF-19801 red probe · a twin that names Codex with no Codex body, for a slot the version 2 Codex text carries, turns the control red",
    run: () => {
      const subject = shipped();
      const descriptor = { ...subject.descriptor, members: subject.descriptor.members.map((member) => (member.id === "discovery-product-owner-v2" ? { ...member, runtimes: ["claude", "opencode", "codex"] } : member)) };
      const gaps = landingGaps({ descriptor, readText: subject.readText });
      const expected = { fragment: "discovery-product-owner-v2", runtime: "codex", slot: "contract.discovery" };
      assert.ok(gaps.some((gap) => gap.fragment === expected.fragment && gap.runtime === expected.runtime && gap.slot === expected.slot), `the control names the twin, the runtime and the slot: ${describe(gaps)}`);
      assert.throws(() => assertLands(gaps, "planted"), (error) => Object.values(expected).every((name) => error.message.includes(name)));
    },
  },
];
