// FF-22501 — no version 2 prose leaks into a version 1 render (milestone 225 / story 01,
// 225/ADR-001).
//
// Covers the FF-22501 scenarios of 225/01's
//   tasks/00_a-fragment-names-its-prompt-versions.feature
//
// Two legs, over the shipped bundle with every practice on:
//   - the content leg: no sentence that only a version-2-only fragment ("promptVersions" names 2 and
//     not 1) holds appears in any text a version 1 load composes, on any runtime. A sentence a
//     version 1 fragment also holds is the practice's own prose in both places, and is not counted.
//     This is the leg a byte comparison of two renders cannot be (193/04's near-miss): prose pasted
//     into a shared source changes both renders alike;
//   - the target leg: every version-2-only fragment targets a member the version 2 overlay installs
//     or replaces, since no other member has a version 2 text.
// The red probe feeds the content leg a test-only reader that pastes a twin's sentence into the
// version 1 refine source, never a flag in production code.
import assert from "node:assert/strict";
import { readAssetText } from "../../../packages/core/src/asset-base.mjs";
import { PROMPT_OVERLAY_FILE, loadBundle, readDescriptor } from "../../../packages/core/src/work/bundle.mjs";
import { fragmentSection, isVersionTwoOnly } from "../../../packages/core/src/work/bundle-compose.mjs";
import { practiceOn } from "../../../packages/core/test/bundle-compose.suite.mjs";

// Sentences long enough to mean something, compared with emphasis and line wrapping taken out.
const MIN_SENTENCE = 30;
const normal = (text) => String(text).replace(/\*\*/gu, "").replace(/\s+/gu, " ");
const sentencesOf = (text) => normal(text).split(/(?<=[.?!])\s+/u).map((sentence) => sentence.replace(/^- /u, "").trim()).filter((sentence) => sentence.length >= MIN_SENTENCE);

// Every body a fragment declares, by its own files and sections.
function bodiesOf(fragment, readText) {
  const sources = [
    ...(fragment.file ? [{ file: fragment.file, section: fragment.section }] : []),
    ...Object.values(fragment.variants ?? {}).filter((variant) => variant?.file),
  ];
  return sources.map(({ file, section }) => fragmentSection(readText(fragment.assetClass ?? "bundle", file), section ?? fragment.slot) ?? "");
}

// Every text a loaded bundle carries, by member: each resource's bodies on every runtime, and each
// asset and workflow verbatim.
function loadedTexts(bundle) {
  const texts = [];
  for (const resource of bundle.resources) {
    const member = `${resource.kind}:${resource.id}`;
    texts.push([member, resource.body], ...Object.values(resource.commonBodies ?? {}).map((body) => [member, body]));
    for (const variant of Object.values(resource.runtimeVariants ?? {})) {
      if (variant.body != null) texts.push([member, variant.body]);
      for (const attachment of variant.associatedFiles ?? []) texts.push([member, attachment.content]);
    }
  }
  for (const asset of bundle.assets ?? []) texts.push([`asset:${asset.id}`, asset.body]);
  for (const workflow of bundle.workflows ?? []) texts.push([`workflow:${workflow.id ?? workflow.file}`, workflow.body]);
  return texts.map(([member, text]) => [member, normal(text)]);
}

// The content leg: each leak, named by sentence, twin and the version 1 member that holds it.
export function versionLeaks({ descriptor, readText }) {
  const fragments = descriptor.members.filter((member) => member.kind === "fragment");
  const versionOne = new Set(fragments.filter((fragment) => !isVersionTwoOnly(fragment)).flatMap((fragment) => bodiesOf(fragment, readText).flatMap(sentencesOf)));
  const bundle = loadBundle({ descriptor, config: practiceOn(descriptor.practices ?? []), readText });
  const texts = loadedTexts(bundle);
  const leaks = [];
  for (const twin of fragments.filter(isVersionTwoOnly)) {
    for (const sentence of new Set(bodiesOf(twin, readText).flatMap(sentencesOf))) {
      if (versionOne.has(sentence)) continue;
      for (const member of new Set(texts.filter(([, text]) => text.includes(sentence)).map(([name]) => name))) leaks.push({ sentence, twin: twin.id, member });
    }
  }
  return leaks;
}

// The target leg: each version-2-only fragment whose target the overlay neither installs nor replaces.
export function versionTargetGaps({ descriptor, overlay }) {
  const installed = new Set([...(overlay.replace ?? []), ...(overlay.add ?? [])].map((member) => `${member.kind}:${member.id}`));
  return descriptor.members.filter((member) => member.kind === "fragment" && isVersionTwoOnly(member) && !installed.has(member.target)).map((member) => ({ twin: member.id, target: member.target }));
}

const shipped = () => ({ descriptor: readDescriptor(), readText: readAssetText });
const shippedOverlay = () => JSON.parse(readAssetText("bundle", PROMPT_OVERLAY_FILE));
const describe = (leaks) => leaks.map(({ sentence, twin, member }) => `"${sentence}" (twin ${twin}) in ${member}`).join("; ");

// The red probe's reader: the shipped texts, with `sentence` pasted at the end of the version 1
// refine source.
function pastedInto(sentence) {
  const { descriptor, readText } = shipped();
  const refine = descriptor.members.find((member) => member.kind === "command" && member.id === "refine");
  const pasting = (assetClass, file) => {
    const text = readText(assetClass, file);
    return assetClass === (refine.assetClass ?? "bundle") && file === refine.file ? `${text}\n${sentence}\n` : text;
  };
  return { descriptor, readText: pasting };
}

export const archTests = [
  {
    name: "arch/225 FF-22501 · no version 2 prose leaks into a version 1 render — the content leg, every practice on",
    run: () => {
      const subject = shipped();
      const twins = subject.descriptor.members.filter((member) => member.kind === "fragment" && isVersionTwoOnly(member));
      assert.ok(twins.length > 0, "the shipped bundle declares version 2 fragments, so the control is never empty");
      assert.ok(twins.every((twin) => bodiesOf(twin, subject.readText).flatMap(sentencesOf).length > 0), "every twin has a sentence to look for");
      const leaks = versionLeaks(subject);
      assert.deepEqual(leaks, [], `the version 1 render holds version 2 prose: ${describe(leaks)}`);
    },
  },
  {
    name: "arch/225 FF-22501 · every version 2 fragment targets a member the version 2 overlay installs or replaces",
    run: () => {
      const gaps = versionTargetGaps({ descriptor: readDescriptor(), overlay: shippedOverlay() });
      assert.deepEqual(gaps, [], gaps.map(({ twin, target }) => `${twin} targets ${target}, which the overlay neither installs nor replaces`).join("; "));
      const planted = versionTargetGaps({ descriptor: readDescriptor(), overlay: { ...shippedOverlay(), replace: shippedOverlay().replace.filter((member) => member.id !== "refine") } });
      assert.ok(planted.some((gap) => gap.target === "command:refine"), "an overlay that no longer replaces refine leaves its twins with no version 2 text, and the leg names them");
    },
  },
  {
    name: "arch/225 FF-22501 red probe · a version 2 sentence pasted into the version 1 refine source turns the control red",
    run: () => {
      const twin = "discovery-architect-v2";
      const { descriptor, readText } = shipped();
      const [sentence] = bodiesOf(descriptor.members.find((member) => member.id === twin), readText).flatMap(sentencesOf);
      const leaks = versionLeaks(pastedInto(sentence));
      assert.ok(leaks.some((leak) => leak.sentence === sentence && leak.twin === twin && leak.member === "command:refine"), `the control names the sentence, the twin and the version 1 member: ${describe(leaks)}`);
      assert.throws(() => assert.deepEqual(leaks, [], describe(leaks)), (error) => [sentence, twin, "command:refine"].every((name) => error.message.includes(name)));
    },
  },
];
