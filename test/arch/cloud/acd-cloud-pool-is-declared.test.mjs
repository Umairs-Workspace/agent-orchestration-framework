// FF-01 (ADR-002): the pool is whatever the machine's config declares. aof's code names no cloud, no pool and
// no command of one, so another pool needs other commands and no other code.
import assert from "node:assert/strict";
import { plant, sources } from "./support.mjs";

const NAMES = /\b(aws|ec2|lambda|amazon|tailscale|tailnet|runner-hold|earshot|voice-vox|vm\.ps1)\b/iu;
const named = (files) => files.flatMap(({ rel, text }) => text.split("\n").flatMap((line, at) => (NAMES.test(line) ? [`${rel}:${at + 1} names ${NAMES.exec(line)[0]}`] : [])));

export const archTests = [
  { name: "arch/cloud FF-01: no cloud source names AWS, EC2 or a particular pool", run: async () => assert.deepEqual(named(await sources()), []) },
  { name: "arch/cloud FF-01: seen to fail on a pool command written into the code", run: async () => {
    const files = plant(await sources(), "vm/supervisor.mjs", "exec(fill(run.keepAwake, { minutes: String(minutes) }))", "exec([\"runner-hold\", `${minutes}m`])");
    assert.equal(named(files).length, 1);
    assert.match(named(files)[0], /^vm\/supervisor\.mjs:\d+ names runner-hold$/u);
  } },
];
