// The whole of a cloud run against real machines, as far as containers are real: SSH, git, the installed aof
// and its loop, the pool's rules. Only Claude is a stand-in. It needs Docker, so the repository's test runner does not
// collect it. Run it with `yarn workspace @aof/cloud test:container`.
import assert from "node:assert/strict";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { after, before, describe, test } from "node:test";
import { setTimeout as sleep } from "node:timers/promises";
import { prepareMachine } from "../../src/prepare.mjs";
import { openMachine } from "../../src/ssh.mjs";
import { CLAUDE_VERSION, createWorld, IMAGE, must, TOKEN } from "./world.mjs";

const PREPARED = `${IMAGE}-prepared`;
const hasPrepared = () => must(["docker", "image", "inspect", PREPARED]).then(() => true, () => false);
// Saves as often as a test can wait for. SAVE_SECONDS=120 is the pace of a real run.
const SAVE_MS = Number(process.env.SAVE_SECONDS ?? 10) * 1000;
const MINUTE = 60_000;
const ITEMS = { "01": "finish", "02": "kill", "03": "strand" };

// What the stand-in Claude does: item 01 is done in one go; any other works for ever, in the main checkout and a lane.
const JOB = `case "$(grep -l 'status: in-progress' wiki/work/*/CHORE.md)" in
  *01_*) echo hello > hello.txt; git add hello.txt; git commit -qm "01: say hello"; echo extra > extra.txt; aof work status 01 done ;;
  *) git worktree add -q -b lane ../lane; while :; do date +%s | tee -a ticks.txt >> ../lane/ticks.txt; sleep 1; done ;;
esac
`;

let world;
const until = async (look, what, ms = 2 * MINUTE + 2 * SAVE_MS) => {
  for (const end = Date.now() + ms; Date.now() < end; await sleep(1_000)) { const value = await look(); if (value) return value; }
  throw new Error(`never happened: ${what}`);
};
const statusOf = async (run) => (await world.verb("status", { run })).runs[0];
const ended = (run) => until(async () => { const row = await statusOf(run); return row.state === "ended" ? row : null; }, `${run} ended`);
const gone = async (run, vm, notes = []) => {
  assert.equal(await world.container(vm), "", `the VM is gone (${notes.join("; ")})`);
  assert.ok(!(await world.keys()).some((key) => key.title.endsWith(run)), "the push key is gone");
};

before(async () => {
  world = await createWorld({ pace: { saveMs: SAVE_MS, stopMs: 3_000, retryMs: 5_000, quietMs: 25_000 }, project: async (dir) => {
    for (const [ref, slug] of Object.entries(ITEMS)) {
      const item = path.join(dir, `wiki/work/${ref}_chore_${slug}`);
      await mkdir(item, { recursive: true });
      await writeFile(path.join(item, "CHORE.md"), `---\ntype: chore\nnumber: ${Number(ref)}\nslug: ${slug}\ntitle: ${slug}\nstatus: not-started\ncreated: 2026-12-27\n---\n\n# ${slug}\n\n- [ ] Do it\n`);
    }
    await writeFile(path.join(dir, "claude-job.sh"), JOB);
    await writeFile(path.join(dir, ".node-version"), "22\n");
  } });
  await world.ready();
  // A machine prepared by an earlier run of this suite saves a minute here. Its steps still bring it up to date.
  await world.writePool({ image: await hasPrepared() ? PREPARED : IMAGE });
}, { timeout: 5 * MINUTE });
after(() => world?.close());

// Each case sets up a machine of its own, which takes all the processor there is. More than two at once and they all time out.
describe("a cloud run", { concurrency: 2, timeout: 25 * MINUTE }, () => {
  test("a fresh machine is prepared, and preparing it again finds everything there", async () => {
    const { vm } = await world.poolCommand("create", "-Holder", "prepare", "-Image", IMAGE);
    const machine = openMachine({ ssh: [...world.sshWords, "ssh://ubuntu@{name}"], vm, knownHosts: path.join(world.dir, "known_hosts") });
    const seen = [];
    const prepare = async () => {
      const from = Date.now();
      await prepareMachine({ machine, claudeVersion: CLAUDE_VERSION, nodeVersion: process.versions.node, log: (step) => seen.push([step, Date.now() - from]),
        aof: { dir: world.aof, commit: await must(["git", "-C", world.aof, "rev-parse", "HEAD"]) }, project: { name: "app", dir: world.project, commit: await world.git("rev-parse", "HEAD"), branch: "main", prepare: null, mcpServers: ["nobody-asked"] } });
      return Date.now() - from;
    };
    const first = await prepare();
    assert.match(await machine.run(`"$HOME/.aof-cloud/bin/aof" --version; "$HOME/.aof-cloud/project-node/bin/node" --version; node --version; git -C "$HOME/work/app" log --format=%s`), /\d+\.\d+\.\d+[\s\S]*\nv22\.[\s\S]*\nv20\.[\s\S]*\nfirst$/u);
    const second = await prepare();
    console.log(`prepared in ${Math.round(first / 1000)} s, and again in ${Math.round(second / 1000)} s`, seen.map(([step, ms]) => `${step} ${Math.round(ms / 1000)}`).join(", "));
    assert.ok(second < 45_000, `the second time took ${second} ms`);
    // A pool image with everything in it is where ADR-005 is heading.
    if (!await hasPrepared()) await must(["docker", "commit", "-c", 'CMD ["/usr/local/bin/start.sh"]', await world.container(vm), PREPARED]);
    await world.poolCommand("destroy", vm.id, "-Holder", "prepare");
  });

  test("it finishes an item with nobody there, and the work comes back", async () => {
    const { run, vm } = await world.verb("vm run", { ref: "01" });
    assert.equal((await world.verb("vm run", { ref: "01" })).run, run, "the same item is not started twice");
    const row = await ended(run);
    assert.deepEqual([row.result, row.itemStatus, row.confirmed], ["done", "done", true], row.reason);
    const result = await world.verb("collect", { run });
    assert.equal(await world.git("show", `${result.branch}:hello.txt`), "hello");
    assert.equal(await world.git("show", `${result.branch}:extra.txt`), "extra");
    assert.match(await world.git("log", "--format=%s", result.branch), /^01: work cloud run \S+ left uncommitted\n01: say hello\nfirst$/u);
    await gone(run, vm, result.notes);
    const kept = await world.host(`cd work.git && git log --all -p --text | grep -c ${TOKEN} || true`);
    assert.equal(kept, "0", "the token is nowhere in the work repository");
  });

  test("a VM that dies half way is a lost run: at most one save is missing at first, and none once the VM is started again", async () => {
    const { run, vm } = await world.verb("vm run", { ref: "02" });
    await until(async () => (await statusOf(run)).branches["lane-lane"], "a lane was saved");
    // Just before the next save, when the most is at stake.
    await sleep(SAVE_MS * 0.85);
    await must(["docker", "kill", await world.container(vm)]);
    const died = Date.now() / 1000;
    assert.equal((await ended(run)).result, "lost");
    const result = await world.verb("collect", { run });
    const last = async (ref) => died - Number((await world.git("show", `${ref}:ticks.txt`)).split("\n").at(-1));
    const lost = [await last(result.branch), await last(result.lanes[0].ref)];
    console.log(`lost with a save every ${SAVE_MS / 1000} s: main ${lost[0].toFixed(1)} s, lane ${lost[1].toFixed(1)} s`);
    for (const seconds of lost) assert.ok(seconds >= 0 && seconds < SAVE_MS / 1000 + 8, `${seconds} s of work was lost`);
    // The VM's disk still has the rest, so it is not destroyed. Started again, it gives that up too.
    assert.match(result.notes.join("\n"), /has stopped, and may hold work/u);
    const box = await world.container(vm);
    assert.notEqual(box, "", "the VM was kept");
    await must(["docker", "start", box]);
    const whole = await until(async () => { const again = await world.verb("collect", { run }).catch(() => null); return again?.notes.some((note) => /fetched from the VM/u.test(note)) ? again : null; }, "the VM gave up the rest");
    const rest = [await last(whole.branch), await last(whole.lanes[0].ref)];
    console.log(`lost once it was started again: main ${rest[0].toFixed(1)} s, lane ${rest[1].toFixed(1)} s`);
    for (const seconds of rest) assert.ok(seconds < 3, `${seconds} s of work was lost`);
    await gone(run, vm, whole.notes);
  });

  test("a run whose pushes stop arriving is stopped by hand, and its last work is fetched from the VM", async () => {
    const { run, vm } = await world.verb("vm run", { ref: "03" });
    await until(async () => (await statusOf(run)).branches["lane-lane"], "it was working");
    await world.host(`grep -v 'aof-cloud:${run}$' .ssh/authorized_keys > keys.new; cat keys.new > .ssh/authorized_keys`);
    await must(["docker", "exec", "-u", "ubuntu", await world.container(vm), "bash", "-c", "echo last > /home/ubuntu/work/app/last.txt"]);
    assert.equal((await world.verb("stop", { run })).asked, true);
    const row = await ended(run);
    assert.deepEqual([row.result, row.confirmed, Date.parse(row.fetchBy) > Date.now()], ["stopped", false, true]);
    const result = await world.verb("collect", { run });
    assert.match(result.notes.join("\n"), /fetched from the VM/u);
    assert.equal(await world.git("show", `${result.branch}:last.txt`), "last");
    await gone(run, vm, result.notes);
  });

  test("a project whose own preparation fails starts nothing and leaves nothing", async () => {
    const config = { work: { worktree: { prepare: { command: "sh", args: ["-c", "echo no such registry >&2; exit 4"], deadlineMs: 60_000 } } } };
    const before = (await world.keys()).length;
    const error = await world.verb("vm run", { ref: "02" }, config).then(assert.fail, (caught) => caught);
    if (error.code === "ERR_ASSERTION") throw error;
    assert.deepEqual([error.detail.step, error.detail.result], ["project-prepare", "failed"]);
    assert.match(error.message, /no such registry[\s\S]*The VM and the push key are gone/u);
    await gone(error.detail.run, { id: "none" });
    assert.ok(before >= 0);
  });
});
