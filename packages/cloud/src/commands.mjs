// `aof cloud ...`: the verbs. Each is a thin face over the module that does the work, and loads it only when it runs:
// every `aof` command loads this file. A step that differs by place has the place in its name (ADR-008).
import { stripVTControlCharacters } from "node:util";
import { commandError } from "@aof/contracts/error";
import { DEFAULT_HOURS, MAX_HOURS, readCloudSetting } from "./settings.mjs";

const LOG_LINES = 40;
const NAMED = 10;
const count = (number, noun) => `${number} ${noun}${number === 1 ? "" : "s"}`;
const text = { type: "string", minLength: 1 };
// Setting up takes minutes, so it says where it is. Standard output stays the answer alone.
const progress = (line) => process.stderr.write(`${line}\n`);
// File names, reasons and logs come from a VM. None of them may move the cursor over what aof says about them.
const plain = (shown) => stripVTControlCharacters(shown).replace(/[\u0000-\u0008\u000b-\u001f\u007f-\u009f\u202a-\u202e\u2066-\u2069]/gu, "");

const inTerminal = () => Boolean(process.stdin.isTTY && process.stdout.isTTY);
const PLACES = Object.freeze({ vm: "on a pool VM", claude: "in Claude's cloud" });
const notSent = (files) => `Not sent, because not committed: ${count(files.length, "file")} (${files.slice(0, NAMED).join(", ")}${files.length > NAMED ? `, and ${files.length - NAMED} more` : ""}).`;

export function createCloudCommands({ configPath, cloudRoot, aofSource = null, exec = null, lend = null, hasTerminal = inTerminal, claudeHome = null, log = progress, pace = {} }) {
  // What every verb has. Claude's cloud needs no more, and no `cloud` key in the config.
  async function near() {
    const [own, { createRecords }] = await Promise.all([import("./exec.mjs"), import("./records.mjs")]);
    return { records: createRecords(cloudRoot), exec: exec ?? own.exec, log: (line) => log(plain(line)) };
  }
  // With the pool: a machine that is not set up for one says so here, before anything else happens.
  async function open() {
    const setting = await readCloudSetting(configPath);
    const [base, { createPool }, { createWorkRepository }] = await Promise.all([near(), import("./pool.mjs"), import("./work-repository.mjs")]);
    return { ...base, setting, pool: createPool(setting.pool, { exec: base.exec }), workRepository: createWorkRepository(setting.workRepo, { exec: base.exec }), aofSource, cloudRoot, pace };
  }
  // For a verb that only works on a VM.
  async function openFor(run, name) {
    const [base, { placeOf }] = await Promise.all([near(), import("./records.mjs")]);
    const record = await base.records.read(run);
    if (placeOf(record) === "claude") await (await import("./claude/status.mjs")).refuseOnClaude(base, record, name);
    return open();
  }

  // `takes` maps each input to its JSON type; `required` names the positional, if the verb needs one.
  function verb(name, { usage, takes = {}, required = null, flags = {}, workspace = false, argv, run, render, exit = () => 0 }) {
    return {
      id: `cloud:${name.replace(" ", "-")}`,
      input: { type: "object", properties: takes, ...(required ? { required: [required] } : {}), additionalProperties: false },
      // A refusal is printed too, and may name a VM's files.
      run: async (...given) => { try { return await run(...given); } catch (error) { error.message = plain(error.message); throw error; } },
      cli: { route: ["cloud", ...name.split(" ")], spec: { usage: `aof cloud ${name} ${usage}[--json]`, ...(workspace ? {} : { workspace: false }), flags }, argv, json: (result) => result, render: (result) => plain(render(result)), exit },
    };
  }
  const runArgument = (positionals) => ({ run: positionals[0] ?? "" });
  const renderChecks = (what) => ({ ok, checks }) => [
    ...checks.map((row) => `${row.ok == null ? "note" : row.ok ? "ok  " : "FAIL"}  ${row.id.padEnd(16)} ${row.detail}`),
    "",
    `${what[0]} is ${ok ? "" : "not "}ready for ${what[1]}.`,
  ].join("\n");
  const checked = ({ ok }) => (ok ? 0 : 1);
  const renderExisting = (result) => `${result.ref} already has a cloud run ${PLACES[result.where]}: ${result.run}\n  aof cloud status ${result.run}`;
  // The names from before there were two places. Neither may choose one for the operator.
  const placeless = (name, argument) => verb(name, {
    usage: `  (say where: aof cloud claude ${name}${argument}, or aof cloud vm ${name}${argument}) `,
    takes: { ref: text },
    argv: (positionals) => (positionals[0] ? { ref: positionals[0] } : {}),
    run: async () => { throw commandError(`Say where: \`aof cloud claude ${name}${argument}\` is Claude's cloud, and \`aof cloud vm ${name}${argument}\` is a pool VM. Nothing was started.`, "cloud-place-not-named", 400); },
    render: () => "",
  });

  return [
    placeless("check", ""),
    placeless("run", " <ref>"),

    verb("claude check", {
      usage: "",
      workspace: true,
      argv: () => ({}),
      run: async (input, ctx) => (await import("./claude/check.mjs")).checkClaude({ ...await near(), claudeHome, dir: ctx.workspace.projectRoot }),
      render: renderChecks(["This project", "Claude's cloud"]),
      exit: checked,
    }),

    verb("claude run", {
      usage: "<ref> [--again] ",
      takes: { ref: text, again: { type: "boolean" } },
      required: "ref",
      workspace: true,
      flags: { again: { type: "boolean", description: "start a new run, although the item has one that is not collected" } },
      argv: (positionals, options) => ({ ref: positionals[0] ?? "", ...(options.again === true ? { again: true } : {}) }),
      run: async (input, ctx) => {
        const [base, { lendTerminal }, { startClaudeRun }] = await Promise.all([near(), import("./exec.mjs"), import("./claude/start.mjs")]);
        return startClaudeRun({ ...base, lend: lend ?? lendTerminal, hasTerminal, claudeHome, notSent, workspace: ctx.workspace, input });
      },
      render: (result) => (result.existing
        ? `${renderExisting(result)}\nTo start another one: aof cloud claude run ${result.ref} --again`
        : [result.certain ? `Run ${result.run} of ${result.ref} was given to Claude's cloud, on branch ${result.branch}.` : `Claude was left before it had ended, so aof cannot tell whether run ${result.run} of ${result.ref} has a session. Its branch ${result.branch} was kept.`,
          ...(result.leftBehind.length ? [notSent(result.leftBehind)] : []),
          "The link to its session shows here once its first commit is pushed:",
          `  aof cloud status ${result.run}`].join("\n")),
    }),

    verb("vm check", {
      usage: "",
      argv: () => ({}),
      run: async () => (await import("./check.mjs")).runCheck(await open()),
      render: renderChecks(["This machine", "runs on a pool VM"]),
      exit: checked,
    }),

    verb("vm run", {
      usage: "<ref> [--hours <n>] [--vcpu <n>] [--wait-for-vm <minutes>] [--again] ",
      takes: { ref: text, hours: { type: "number" }, vcpu: { type: "number" }, waitMinutes: { type: "number" }, again: { type: "boolean" } },
      required: "ref",
      workspace: true,
      flags: {
        hours: { type: "string", description: `stop after this many hours (default ${DEFAULT_HOURS}, at most ${MAX_HOURS})` },
        vcpu: { type: "string", description: "the VM's size (default 4)" },
        waitForVm: { type: "string", description: "when the pool is full, wait this many minutes for a VM" },
        again: { type: "boolean", description: "start it, although the item has a run in Claude's cloud" },
      },
      argv: (positionals, options) => ({
        ref: positionals[0] ?? "",
        ...(options.hours == null ? {} : { hours: Number(options.hours) }),
        ...(options.vcpu == null ? {} : { vcpu: Number(options.vcpu) }),
        ...(options.waitForVm == null ? {} : { waitMinutes: Number(options.waitForVm) }),
        ...(options.again === true ? { again: true } : {}),
      }),
      run: async (input, ctx) => (await import("./run.mjs")).startRun({ ...await open(), workspace: ctx.workspace, input }),
      render: (result) => (result.existing
        ? `${renderExisting(result)}${result.where === "claude" ? `\nTo start it on a VM all the same: aof cloud vm run ${result.ref} --again` : ""}`
        : [`Cloud run ${result.run} has started on ${result.ref}. You can close this machine.`,
          `It stops by ${new Date(result.until).toLocaleString()} at the latest.`,
          ...(result.leftBehind.length ? [notSent(result.leftBehind)] : []),
          `  aof cloud status ${result.run}`].join("\n")),
    }),

    verb("status", {
      usage: "[<run>] ",
      takes: { run: text },
      argv: (positionals) => (positionals[0] ? runArgument(positionals) : {}),
      run: async ({ run }) => (await import("./observe.mjs")).listRuns({ near: await near(), open }, run),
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
      run: async ({ run, lines = LOG_LINES }) => (await import("./observe.mjs")).readLog(await openFor(run, "logs"), run, lines),
      render: ({ lines }) => lines.join("\n"),
    }),

    verb("stop", {
      usage: "<run> ",
      takes: { run: text },
      required: "run",
      argv: runArgument,
      run: async ({ run }) => (await import("./observe.mjs")).stopRun(await openFor(run, "stop"), run),
      render: ({ run, asked, result }) => (asked ? `Run ${run} was asked to stop. It finishes its step, saves and ends.\n  aof cloud status ${run}` : `Run ${run} has already ended: ${result}.`),
    }),

    verb("collect", {
      usage: "<run> [--pr] ",
      takes: { run: text, pr: { type: "boolean" } },
      required: "run",
      flags: { pr: { type: "boolean", description: "push the branch to the project's GitHub repository and open a draft pull request" } },
      argv: (positionals, options) => ({ ...runArgument(positionals), ...(options.pr === true ? { pr: true } : {}) }),
      run: async ({ run, pr }) => (await import("./collect.mjs")).collectRun(await openFor(run, "collect"), run, { pr }),
      render: renderCollected,
    }),
  ];
}

function renderRun(row) {
  const lines = [`${row.run}  ${row.ref}  ${row.result ?? row.state}${row.itemStatus ? `  (item ${row.itemStatus})` : ""}  ${PLACES[row.where]}`];
  if (row.where === "claude") return [...lines, ...(row.branch ? [`  Branch ${row.branch}`] : []), ...(row.session ? [`  ${row.session}`] : []), ...(row.reason ? [`  ${row.reason}`] : [])].join("\n");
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
