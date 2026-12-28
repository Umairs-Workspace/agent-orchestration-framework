// `aof cloud ...`: the verbs. Each is a thin face over the module that does the work, and loads it only when it runs:
// every `aof` command loads this file.
import { stripVTControlCharacters } from "node:util";
import { DEFAULT_HOURS, MAX_HOURS, readCloudSetting } from "./settings.mjs";

const LOG_LINES = 40;
const count = (number, noun) => `${number} ${noun}${number === 1 ? "" : "s"}`;
const text = { type: "string", minLength: 1 };
// Setting up takes minutes, so it says where it is. Standard output stays the answer alone.
const progress = (line) => process.stderr.write(`${line}\n`);
// File names, reasons and logs come from a VM. None of them may move the cursor over what aof says about them.
const plain = (shown) => stripVTControlCharacters(shown).replace(/[\u0000-\u0008\u000b-\u001f\u007f-\u009f\u202a-\u202e\u2066-\u2069]/gu, "");

export function createCloudCommands({ configPath, cloudRoot, aofSource = null, exec = null, log = progress, pace = {} }) {
  // Every verb starts here, so a machine that is not set up says so before anything else happens.
  async function open() {
    const setting = await readCloudSetting(configPath);
    const [own, { createPool }, { createWorkRepository }, { createRecords }] = await Promise.all([import("./exec.mjs"), import("./pool.mjs"), import("./work-repository.mjs"), import("./records.mjs")]);
    const start = exec ?? own.exec;
    return { setting, pool: createPool(setting.pool, { exec: start }), workRepository: createWorkRepository(setting.workRepo, { exec: start }), records: createRecords(cloudRoot), aofSource, cloudRoot, exec: start, log: (line) => log(plain(line)), pace };
  }

  // `takes` maps each input to its JSON type; `required` names the positional, if the verb needs one.
  function verb(name, { usage, takes = {}, required = null, flags = {}, workspace = false, argv, run, render, exit = () => 0 }) {
    return {
      id: `cloud:${name}`,
      input: { type: "object", properties: takes, ...(required ? { required: [required] } : {}), additionalProperties: false },
      // A refusal is printed too, and may name a VM's files.
      run: async (...given) => { try { return await run(...given); } catch (error) { error.message = plain(error.message); throw error; } },
      cli: { route: ["cloud", name], spec: { usage: `aof cloud ${name} ${usage}[--json]`, ...(workspace ? {} : { workspace: false }), flags }, argv, json: (result) => result, render: (result) => plain(render(result)), exit },
    };
  }
  const runArgument = (positionals) => ({ run: positionals[0] ?? "" });

  return [
    verb("check", {
      usage: "",
      argv: () => ({}),
      run: async () => (await import("./check.mjs")).runCheck(await open()),
      render: ({ ok, checks }) => [
        ...checks.map((row) => `${row.ok ? "ok  " : "FAIL"}  ${row.id.padEnd(16)} ${row.detail}`),
        "",
        ok ? "This machine is ready for cloud runs." : "This machine is not ready for cloud runs.",
      ].join("\n"),
      exit: ({ ok }) => (ok ? 0 : 1),
    }),

    verb("run", {
      usage: "<ref> [--hours <n>] [--vcpu <n>] [--wait-for-vm <minutes>] ",
      takes: { ref: text, hours: { type: "number" }, vcpu: { type: "number" }, waitMinutes: { type: "number" } },
      required: "ref",
      workspace: true,
      flags: {
        hours: { type: "string", description: `stop after this many hours (default ${DEFAULT_HOURS}, at most ${MAX_HOURS})` },
        vcpu: { type: "string", description: "the VM's size (default 4)" },
        waitForVm: { type: "string", description: "when the pool is full, wait this many minutes for a VM" },
      },
      argv: (positionals, options) => ({
        ref: positionals[0] ?? "",
        ...(options.hours == null ? {} : { hours: Number(options.hours) }),
        ...(options.vcpu == null ? {} : { vcpu: Number(options.vcpu) }),
        ...(options.waitForVm == null ? {} : { waitMinutes: Number(options.waitForVm) }),
      }),
      run: async (input, ctx) => (await import("./run.mjs")).startRun({ ...await open(), workspace: ctx.workspace, input }),
      render: (result) => (result.existing
        ? `${result.ref} already has a cloud run: ${result.run}\n  aof cloud status ${result.run}`
        : [`Cloud run ${result.run} has started on ${result.ref}. You can close this machine.`,
          `It stops by ${new Date(result.until).toLocaleString()} at the latest.`,
          ...(result.leftBehind.length ? [`Not sent, because not committed: ${count(result.leftBehind.length, "file")} (${result.leftBehind.slice(0, 3).join(", ")}${result.leftBehind.length > 3 ? ", ..." : ""}).`] : []),
          `  aof cloud status ${result.run}`].join("\n")),
    }),

    verb("status", {
      usage: "[<run>] ",
      takes: { run: text },
      argv: (positionals) => (positionals[0] ? runArgument(positionals) : {}),
      run: async ({ run }) => (await import("./observe.mjs")).readRuns(await open(), run ? [run] : null),
      render: ({ runs, leftoverKeys, poolProblem }) => [
        ...(runs.length ? runs.map(renderRun) : ["No cloud runs."]),
        ...leftoverKeys.map((key) => (key.here
          ? `Run ${key.run} is over and its push key is still in the work repository. Remove it: aof cloud collect ${key.run}`
          : `The work repository has a push key of run ${key.run}, which this machine did not start (key ${key.id}).`)),
        ...(poolProblem ? [poolProblem] : []),
      ].join("\n"),
    }),

    verb("logs", {
      usage: "<run> [--lines <n>] ",
      takes: { run: text, lines: { type: "integer", minimum: 1 } },
      required: "run",
      flags: { lines: { type: "string", description: `how many of the last lines to show (default ${LOG_LINES})` } },
      argv: (positionals, options) => ({ ...runArgument(positionals), ...(options.lines == null ? {} : { lines: Number(options.lines) }) }),
      run: async ({ run, lines = LOG_LINES }) => (await import("./observe.mjs")).readLog(await open(), run, lines),
      render: ({ lines }) => lines.join("\n"),
    }),

    verb("stop", {
      usage: "<run> ",
      takes: { run: text },
      required: "run",
      argv: runArgument,
      run: async ({ run }) => (await import("./observe.mjs")).stopRun(await open(), run),
      render: ({ run, asked, result }) => (asked ? `Run ${run} was asked to stop. It finishes its step, saves and ends.\n  aof cloud status ${run}` : `Run ${run} has already ended: ${result}.`),
    }),

    verb("collect", {
      usage: "<run> [--pr] ",
      takes: { run: text, pr: { type: "boolean" } },
      required: "run",
      flags: { pr: { type: "boolean", description: "push the branch to the project's GitHub repository and open a draft pull request" } },
      argv: (positionals, options) => ({ ...runArgument(positionals), ...(options.pr === true ? { pr: true } : {}) }),
      run: async ({ run, pr }) => (await import("./collect.mjs")).collectRun(await open(), run, { pr }),
      render: renderCollected,
    }),
  ];
}

function renderRun(row) {
  const lines = [`${row.run}  ${row.ref}  ${row.result ?? row.state}${row.itemStatus ? `  (item ${row.itemStatus})` : ""}`];
  if (row.reason) lines.push(`  ${row.reason}`);
  if (row.doing) lines.push(`  ${row.doing}`);
  if (row.savedAt) lines.push(`  Last saved ${new Date(row.savedAt).toLocaleString()}`);
  lines.push(...row.problems.map((problem) => `  ${problem}`));
  if (row.fetchBy && row.place === "up") lines.push(`  The last push failed. The VM keeps the work until ${new Date(row.fetchBy).toLocaleString()}.`);
  if (row.collectedAt) lines.push(`  Collected ${new Date(row.collectedAt).toLocaleString()}`);
  else if (row.state === "ended") lines.push(`  aof cloud collect ${row.run}`);
  return lines.join("\n");
}

function renderCollected(result) {
  return [
    `Run ${result.run} (${result.ref}): ${result.result}.${result.reason ? ` ${result.reason}` : ""}`,
    ...(result.branch ? [`Branch ${result.branch}: ${count(result.commits, "commit")}, ${count(result.files, "file")} changed. Nobody has reviewed it.`] : []),
    ...result.risky.map(({ kind, files }) => `Check before running anything: ${kind} (${files.join(", ")})`),
    ...result.lanes.map((lane) => `A lane was not merged: ${lane.name}, ${count(lane.files, "file")} changed. It is at ${lane.ref}${lane.stash ? `. It was stashed: \`git stash apply ${lane.ref}\` brings it back` : ""}${lane.risky.map(({ kind, files }) => `\n  Check before running anything: ${kind} (${files.join(", ")})`).join("")}`),
    ...result.notes,
    ...(result.pr ? [`Draft pull request: ${result.pr}`] : []),
  ].join("\n");
}
