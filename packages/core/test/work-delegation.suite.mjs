import { assets } from "./support/assets-services.mjs";
// `aof work delegation` — the gpt-5.6 delegation on/off toggle.
//
// Two surfaces asserted against the REAL modules:
//   (a) the config-only read-merge-write of work.agents.delegation
//       (packages/core/src/work/delegation.mjs), incl. default-off, sibling preservation, and
//       the validator (packages/core/src/config-inspect.mjs);
//   (b) the deterministic render floor — the bundled codex-* skills always render
//       with `disable-model-invocation: true` (packages/core/src/work/bundle.mjs + adapters).
import { workAdviseCommand } from "../src/commands/advise.mjs";
import assert from "node:assert/strict";
import { mkdtemp, mkdir, rm, writeFile, readFile } from "node:fs/promises";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import os from "node:os";
import path from "node:path";
import {
  DELEGATION_STATES,
  DEFAULT_DELEGATION,
  DEFAULT_DELEGATION_MODEL,
  readDelegation,
  readDelegationModel,
  resolveDelegation,
  setDelegation,
  setDelegationModel,
  setDelegationCommand,
  setDelegationModelCommand,
  showDelegation,
  applyDelegationToResources,
  applyDelegationModelToResources
} from "../src/work/delegation.mjs";
import { loadBundle, renderBundleOutputs } from "../src/work/bundle.mjs";
const validateConfig = assets.configInspect.validateConfig;

const silent = () => {};

// A liveness fuse for each real `aof` CLI child, never a speed assertion: no case here asserts
// how fast the CLI answers. 15000ms lost at 224's gate on macOS (2026-12-08), where syspolicyd
// held a bare `node -e 0` at 10-26s to boot while the neighbouring suites ran, and the 220 case
// timed out in the pool and again in its solo retry. A healthy run ends on the child's exit.
const CLI_FUSE_MS = 120_000;

async function fixture(config) {
  const dir = await mkdtemp(path.join(os.tmpdir(), "aof-delegation-"));
  await mkdir(path.join(dir, ".aof"), { recursive: true });
  await writeFile(path.join(dir, ".aof", "aof.config.json"), `${JSON.stringify(config, null, 2)}\n`, "utf8");
  return dir;
}

async function readConfigFile(dir) {
  return JSON.parse(await readFile(path.join(dir, ".aof", "aof.config.json"), "utf8"));
}

async function diagnosticsForConfig(config) {
  const dir = await fixture(config);
  try {
    return await validateConfig(dir);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}

export const workDelegationTests = [
  {
    name: "220 work advise CLI reads the project opt-in and the caller context before starting an advisor",
    run: async () => {
      const root = await fixture({ name: "advisor-fixture", work: { agents: { advisor: { model: "test-advisor" } } } });
      const cli = fileURLToPath(new URL("../bin/aof.mjs", import.meta.url));
      const env = { ...process.env, AOF_GLOBAL_HOME: path.join(root, "home"), CODEX_THREAD_ID: "fixture" };
      for (const key of ["CLAUDECODE", "CLAUDE_CODE_ENTRYPOINT", "AOF_ADVISOR_ACTIVE"]) delete env[key];
      const run = (args, input = "", extraEnv = {}) => {
        const result = spawnSync(process.execPath, [cli, "work", "advise", "--json", ...args], {
          cwd: root, env: { ...env, ...extraEnv }, input, encoding: "utf8", timeout: CLI_FUSE_MS,
        });
        assert.ifError(result.error);
        return { status: result.status, answer: JSON.parse(result.stdout) };
      };
      try {
        assert.deepEqual(run(["--show"]), { status: 0, answer: { outcome: "configured", route: "one-shot", runtime: "codex", model: "test-advisor", effort: "high" } });
        assert.equal(run([], "x".repeat(32769), { CLAUDECODE: "1" }).answer.outcome, "ignored");
        assert.equal(run([]).answer.code, "invalid-input");
        assert.equal(run([], "x".repeat(32769)).answer.code, "invalid-input");
        await writeFile(path.join(root, ".aof", "aof.config.json"), '{"name":"advisor-fixture"}');
        assert.equal(run([], "question").answer.outcome, "disabled");
      } finally {
        await rm(root, { recursive: true, force: true });
      }
    },
  },
  {
    name: "220 advisor config is opt-in, validated, and ignored outside a primary Claude or Codex session",
    run: async () => {
      const config = { work: { agents: { advisor: { model: "astra" } } } };
      const show = (env, settings = config) => workAdviseCommand.run({ show: true }, { env, workspace: { config: settings } });
      const codex = { CODEX_THREAD_ID: "thread" };
      assert.deepEqual(await show(codex), { outcome: "configured", route: "one-shot", runtime: "codex", model: "astra", effort: "high" });
      assert.deepEqual(await show(codex, {}), { outcome: "disabled" });
      for (const env of [{}, { ...codex, CLAUDECODE: "1" }, { ...codex, AOF_ADVISOR_ACTIVE: "1" }]) {
        assert.deepEqual(await show(env), { outcome: "ignored" });
      }
      for (const advisor of [{ model: " " }, { model: "astra", runtime: "opencode" }, { model: "astra", effort: "typo" }]) {
        const diags = await diagnosticsForConfig({ work: { agents: { advisor } } });
        assert.ok(diags.some(d => d.path === "work.agents.advisor" && d.severity === "error"));
      }
    }
  },
  {
    name: "221/00 task00-02 work advise routes by the runtime pair: native for Claude→Claude, one child for the other three, none for guarded or unknown callers",
    run: async () => {
      const root = await fixture({ name: "advisor-routes" });
      const stand = path.join(root, "claude-advisor.mjs");
      const log = path.join(root, "starts.log");
      await writeFile(stand, `import fs from "node:fs"; fs.appendFileSync(process.env.STARTS, "claude\\n"); fs.readFileSync(0);
process.stdout.write(JSON.stringify({ type: "result", subtype: "success", result: "summary", structured_output: { kind: "check", advice: "Verify it." } }));\n`);
      const codexStand = path.join(root, "codex-advisor.mjs");
      await writeFile(codexStand, `import fs from "node:fs"; fs.appendFileSync(process.env.STARTS, "codex\\n"); fs.readFileSync(0);
process.stdout.write(JSON.stringify({ kind: "supported", advice: "Settled by SPEC." }));\n`);
      const base = { AOF_GLOBAL_HOME: path.join(root, "home"), STARTS: log, AOF_ADVISOR_CLAUDE_EXECUTABLE: stand, AOF_ADVISOR_CODEX_EXECUTABLE: codexStand };
      const parents = { codex: { CODEX_THREAD_ID: "t" }, claude: { CLAUDECODE: "1" } };
      const run = async (parent, advisor, brief) => {
        const config = { name: "advisor-routes", work: { agents: { advisor } } };
        const env = { ...base, ...parents[parent] };
        const answer = await workAdviseCommand.run({ ...(brief ? { brief } : { show: true }) }, { env, workspace: { config } });
        return answer;
      };
      const started = async () => (await readFile(log, "utf8").catch(() => "")).split("\n").filter(Boolean);
      try {
        // E4 · Claude parent + Claude advisor → native, no child, whether or not a brief is given.
        const claude = { runtime: "claude", model: "sonnet", effort: "low" };
        assert.deepEqual(await run("claude", claude), { outcome: "configured", route: "native", ...claude });
        assert.deepEqual(await run("claude", claude, "question"), { outcome: "native", ...claude });
        assert.deepEqual(await started(), [], "native advice starts zero children");
        const never = { [Symbol.asyncIterator]() { throw new Error("native advice must not read stdin"); } };
        assert.equal((await workAdviseCommand.run({ stdin: true }, { env: { ...base, ...parents.claude }, stdin: never, workspace: { config: { work: { agents: { advisor: claude } } } } })).outcome, "native");
        assert.match(workAdviseCommand.cli.render({ outcome: "native", ...claude }), /native advisor/);
        // E5 · Codex parent + Claude advisor → one structured Claude answer.
        const fromCodex = await run("codex", claude, "question");
        assert.deepEqual([fromCodex.outcome, fromCodex.kind, fromCodex.advice, fromCodex.runtime, fromCodex.model, fromCodex.effort], ["answered", "check", "Verify it.", "claude", "sonnet", "low"]);
        assert.equal(typeof fromCodex.elapsedMs, "number");
        // E6 · Codex advisor from either parent → one Codex child and the same result contract.
        const codex = { model: "gpt-6.2-astra" };
        for (const parent of ["claude", "codex"]) {
          const answer = await run(parent, codex, "question");
          assert.deepEqual([answer.outcome, answer.kind, answer.runtime, answer.effort], ["answered", "supported", "codex", "high"], parent);
        }
        assert.deepEqual(await started(), ["claude", "codex", "codex"], "one child per consultation");
        // E9 · unconfigured is disabled; unknown, doubled and guarded callers are ignored, with no process.
        assert.deepEqual(await workAdviseCommand.run({ brief: "q" }, { env: { ...base, ...parents.codex }, workspace: { config: {} } }), { outcome: "disabled" });
        for (const env of [{}, { ...parents.codex, ...parents.claude }, { ...parents.claude, AOF_ADVISOR_ACTIVE: "1" }, { ...parents.codex, AOF_ADVISOR_ACTIVE: "1" }]) {
          assert.deepEqual(await workAdviseCommand.run({ brief: "q" }, { env: { ...base, ...env }, workspace: { config: { work: { agents: { advisor: claude } } } } }), { outcome: "ignored" });
        }
        assert.equal((await started()).length, 3, "ignored callers start nothing");
        // Input over 32 KiB is refused before any model launch.
        await assert.rejects(workAdviseCommand.run({ brief: "x".repeat(32769) }, { env: { ...base, ...parents.codex }, workspace: { config: { work: { agents: { advisor: claude } } } } }), error => error.code === "invalid-input");
        assert.equal((await started()).length, 3);
      } finally {
        await rm(root, { recursive: true, force: true });
      }
    },
  },
  {
    name: "221/00 task00 work advise reads the same resolver through the real CLI: show names the runtime, route and effort without a process",
    run: async () => {
      const root = await fixture({ name: "advisor-cli", work: { agents: { advisor: { runtime: "claude", model: "sonnet", effort: "low" } } } });
      const cli = fileURLToPath(new URL("../bin/aof.mjs", import.meta.url));
      const env = { ...process.env, AOF_GLOBAL_HOME: path.join(root, "home"), CODEX_THREAD_ID: "fixture" };
      for (const key of ["CLAUDECODE", "CLAUDE_CODE_ENTRYPOINT", "AOF_ADVISOR_ACTIVE"]) delete env[key];
      try {
        const run = (extra) => JSON.parse(spawnSync(process.execPath, [cli, "work", "advise", "--show", "--json"], { cwd: root, env: { ...env, ...extra }, encoding: "utf8", timeout: CLI_FUSE_MS }).stdout);
        assert.deepEqual(run({}), { outcome: "configured", route: "one-shot", runtime: "claude", model: "sonnet", effort: "low" });
        assert.deepEqual(run({ CODEX_THREAD_ID: "", CLAUDECODE: "1" }), { outcome: "configured", route: "native", runtime: "claude", model: "sonnet", effort: "low" });
      } finally {
        await rm(root, { recursive: true, force: true });
      }
    },
  },
  {
    name: "work-delegation: states are off/on and the default is off",
    run: async () => {
      assert.deepEqual(DELEGATION_STATES, ["off", "on"]);
      assert.equal(DEFAULT_DELEGATION, "off");
      assert.equal(readDelegation({}), "off", "absent ≡ off");
      assert.equal(readDelegation({ work: { agents: { delegation: "on" } } }), "on");
      assert.equal(readDelegation({ work: { agents: { delegation: "bogus" } } }), "off", "unknown ≡ off");
    }
  },

  {
    name: "work-delegation: resolveDelegation accepts on/off + common synonyms, rejects the rest",
    run: async () => {
      for (const on of ["on", "ON", "enable", "true", "yes"]) assert.equal(resolveDelegation(on), "on", on);
      for (const off of ["off", "Off", "disable", "false", "no"]) assert.equal(resolveDelegation(off), "off", off);
      assert.equal(resolveDelegation("maybe"), null);
      assert.equal(resolveDelegation(1), null);
    }
  },

  {
    name: "work-delegation: setDelegation writes ONLY work.agents.delegation, preserving siblings",
    run: async () => {
      const config = { name: "x", work: { agents: { models: { "aof-qa": "opus" }, mode: "orchestrated" }, headroom: { enabled: true } } };
      setDelegation(config, "on");
      assert.equal(config.work.agents.delegation, "on");
      assert.deepEqual(config.work.agents.models, { "aof-qa": "opus" }, "models sibling preserved");
      assert.equal(config.work.agents.mode, "orchestrated", "mode sibling preserved");
      assert.deepEqual(config.work.headroom, { enabled: true }, "work.headroom preserved");
    }
  },

  {
    name: "work-delegation: the command flips on then off and reports the change (fresh project defaults off)",
    run: async () => {
      const dir = await fixture({ name: "x" });
      try {
        const on = await setDelegationCommand({ targetDir: dir, state: "on", log: silent });
        assert.equal(on.state, "on");
        assert.equal(on.previous, "off", "a fresh project starts off");
        assert.equal(on.changed, true);
        assert.equal((await readConfigFile(dir)).work.agents.delegation, "on");

        const off = await setDelegationCommand({ targetDir: dir, state: "off", log: silent });
        assert.equal(off.state, "off");
        assert.equal(off.previous, "on");
        assert.equal((await readConfigFile(dir)).work.agents.delegation, "off");
      } finally {
        await rm(dir, { recursive: true, force: true });
      }
    }
  },

  {
    name: "work-delegation: an invalid state is rejected without writing the config",
    run: async () => {
      const dir = await fixture({ name: "x", work: { agents: { delegation: "on" } } });
      try {
        await assert.rejects(
          () => setDelegationCommand({ targetDir: dir, state: "sometimes", log: silent }),
          /not a valid delegation state/
        );
        assert.equal((await readConfigFile(dir)).work.agents.delegation, "on", "config untouched on rejection");
      } finally {
        await rm(dir, { recursive: true, force: true });
      }
    }
  },

  {
    name: "work-delegation: --show reports state and mutates nothing",
    run: async () => {
      const dir = await fixture({ name: "x", work: { agents: { delegation: "on" } } });
      try {
        const before = await readFile(path.join(dir, ".aof", "aof.config.json"), "utf8");
        const result = await showDelegation({ targetDir: dir, log: silent });
        assert.equal(result.state, "on");
        assert.equal(await readFile(path.join(dir, ".aof", "aof.config.json"), "utf8"), before, "show does not rewrite");
      } finally {
        await rm(dir, { recursive: true, force: true });
      }
    }
  },

  {
    name: "work-delegation: the validator accepts off/on and rejects anything else",
    run: async () => {
      for (const state of ["off", "on"]) {
        const diags = await diagnosticsForConfig({ work: { agents: { delegation: state } } });
        assert.equal(diags.some((d) => d.severity === "error" && String(d.path).startsWith("work.agents.delegation")), false, `"${state}" is valid`);
      }
      const bad = await diagnosticsForConfig({ work: { agents: { delegation: "maybe" } } });
      assert.ok(
        bad.some((d) => d.severity === "error" && d.code === "delegation-bad-value"),
        "an invalid delegation value is an error"
      );
    }
  },

  {
    name: "work-delegation: by default (off) the codex-* skills render disable-model-invocation:true",
    run: async () => {
      const outputs = renderBundleOutputs(loadBundle(), { runtimes: ["claude"] });
      const skills = outputs.filter((o) => o.resource?.kind === "skill");
      assert.equal(skills.length, 3, "three codex skills render");
      for (const skill of skills) {
        const block = skill.content.slice(0, skill.content.indexOf("\n---", 3));
        assert.match(block, /^disable-model-invocation: true$/m, `${skill.resource.id} renders disable-model-invocation:true by default`);
      }
    }
  },

  {
    name: "work-delegation: applyDelegationToResources('on') drops disable-model-invocation from the codex skills; 'off' keeps it",
    run: async () => {
      const bundle = loadBundle();
      // OFF (or any non-'on') is a no-op — the bundle already encodes the flag.
      const off = applyDelegationToResources(bundle.resources, "off");
      // The delegation toggle governs the codex-* recipes only.
      for (const r of off.filter((r) => r.kind === "skill" && r.id.startsWith("codex-"))) {
        assert.equal(r.disableModelInvocation, true, `${r.id} keeps the flag when off`);
      }
      // ON drops it so the rendered skill is auto-invocable.
      const on = applyDelegationToResources(bundle.resources, "on");
      for (const r of on.filter((r) => r.kind === "skill" && r.id.startsWith("codex-"))) {
        assert.ok(!("disableModelInvocation" in r), `${r.id} drops the flag when on`);
      }
      // Non-skill members are untouched under both.
      const agentBefore = bundle.resources.find((r) => r.kind === "agent");
      const agentAfter = on.find((r) => r.id === agentBefore.id);
      assert.deepEqual(agentAfter, agentBefore, "agents are untouched by the delegation projection");
    }
  },

  {
    name: "work-delegation: readDelegationModel defaults to gpt-5.6-sol and honours an explicit id",
    run: async () => {
      assert.equal(DEFAULT_DELEGATION_MODEL, "gpt-5.6-sol");
      assert.equal(readDelegationModel({}), "gpt-5.6-sol", "absent ≡ default");
      assert.equal(readDelegationModel({ work: { agents: { delegationModel: "" } } }), "gpt-5.6-sol", "blank ≡ default");
      assert.equal(readDelegationModel({ work: { agents: { delegationModel: "  " } } }), "gpt-5.6-sol", "whitespace ≡ default");
      assert.equal(readDelegationModel({ work: { agents: { delegationModel: 42 } } }), "gpt-5.6-sol", "non-string ≡ default");
      assert.equal(readDelegationModel({ work: { agents: { delegationModel: "gpt-5.7-codex-max" } } }), "gpt-5.7-codex-max");
      assert.equal(readDelegationModel({ work: { agents: { delegationModel: "  trim-me  " } } }), "trim-me", "trimmed");
    }
  },

  {
    name: "work-delegation: setDelegationModel writes ONLY work.agents.delegationModel, preserving siblings",
    run: async () => {
      const config = { name: "x", work: { agents: { delegation: "on", models: { "aof-qa": "opus" }, mode: "orchestrated" } } };
      setDelegationModel(config, "gpt-5.7-codex-max");
      assert.equal(config.work.agents.delegationModel, "gpt-5.7-codex-max");
      assert.equal(config.work.agents.delegation, "on", "delegation toggle sibling preserved");
      assert.deepEqual(config.work.agents.models, { "aof-qa": "opus" }, "models sibling preserved");
      assert.equal(config.work.agents.mode, "orchestrated", "mode sibling preserved");
    }
  },

  {
    name: "work-delegation: the model command sets the id and reports the change; blank is rejected without writing",
    run: async () => {
      const dir = await fixture({ name: "x", work: { agents: { delegation: "on" } } });
      try {
        const set = await setDelegationModelCommand({ targetDir: dir, model: "gpt-5.7-codex-max", log: silent });
        assert.equal(set.model, "gpt-5.7-codex-max");
        assert.equal(set.previous, "gpt-5.6-sol", "previous falls back to the default");
        assert.equal(set.changed, true);
        const written = await readConfigFile(dir);
        assert.equal(written.work.agents.delegationModel, "gpt-5.7-codex-max");
        assert.equal(written.work.agents.delegation, "on", "toggle sibling survives the model write");

        await assert.rejects(
          () => setDelegationModelCommand({ targetDir: dir, model: "   ", log: silent }),
          /not a valid delegation model/
        );
        assert.equal((await readConfigFile(dir)).work.agents.delegationModel, "gpt-5.7-codex-max", "config untouched on rejection");
      } finally {
        await rm(dir, { recursive: true, force: true });
      }
    }
  },

  {
    name: "work-delegation: --show reports the model (default-annotated) alongside the state",
    run: async () => {
      const dir = await fixture({ name: "x", work: { agents: { delegation: "on", delegationModel: "gpt-5.7-codex-max" } } });
      try {
        const result = await showDelegation({ targetDir: dir, log: silent });
        assert.equal(result.state, "on");
        assert.equal(result.model, "gpt-5.7-codex-max");
      } finally {
        await rm(dir, { recursive: true, force: true });
      }
    }
  },

  {
    name: "work-delegation: the 3 codex skills + 2 ACD agents ship the default model literal",
    run: async () => {
      const bundle = loadBundle();
      const carriers = bundle.resources.filter((r) => typeof r.body === "string" && r.body.includes(DEFAULT_DELEGATION_MODEL));
      const ids = carriers.map((r) => r.id).sort();
      assert.deepEqual(
        ids,
        ["aof-developer", "aof-researcher", "codex-computer-use", "codex-implementation", "codex-review"],
        "exactly the 5 delegation carriers ship the default literal (keeps the substitution + default in sync)"
      );
    }
  },

  {
    name: "work-delegation: applyDelegationModelToResources swaps a non-default model into every carrier; default is a no-op",
    run: async () => {
      const bundle = loadBundle();
      const carriers = bundle.resources.filter((r) => typeof r.body === "string" && r.body.includes(DEFAULT_DELEGATION_MODEL));

      // A DIFFERENT model rewrites every carrier and leaves no default literal behind.
      const baked = applyDelegationModelToResources(bundle.resources, "gpt-5.7-codex-max");
      for (const carrier of carriers) {
        const after = baked.find((r) => r.id === carrier.id);
        assert.ok(!after.body.includes(DEFAULT_DELEGATION_MODEL), `${carrier.id} has no leftover default literal`);
        assert.ok(after.body.includes("gpt-5.7-codex-max"), `${carrier.id} carries the resolved id`);
      }
      // Non-carrier resources are returned by reference (no rewrite).
      const untouched = bundle.resources.filter((r) => typeof r.body !== "string" || !r.body.includes(DEFAULT_DELEGATION_MODEL));
      for (const r of untouched) {
        assert.equal(baked.find((b) => b.id === r.id), r, `${r.id} is returned by reference`);
      }
      // The DEFAULT (and blank/absent, which resolves to default) is a pure no-op:
      // the SAME array reference comes back, so the canonical render is untouched.
      assert.equal(applyDelegationModelToResources(bundle.resources, DEFAULT_DELEGATION_MODEL), bundle.resources, "default ⇒ identity");
      assert.equal(applyDelegationModelToResources(bundle.resources, ""), bundle.resources, "blank ⇒ default ⇒ identity");
    }
  },

  {
    name: "work-delegation: the validator accepts a non-empty model and rejects a blank/non-string one",
    run: async () => {
      const good = await diagnosticsForConfig({ work: { agents: { delegationModel: "gpt-5.7-codex-max" } } });
      assert.equal(good.some((d) => d.severity === "error" && String(d.path).startsWith("work.agents.delegationModel")), false, "a real id is valid");
      for (const bad of ["", "   ", 42]) {
        const diags = await diagnosticsForConfig({ work: { agents: { delegationModel: bad } } });
        assert.ok(
          diags.some((d) => d.severity === "error" && d.code === "delegation-model-bad-value"),
          `${JSON.stringify(bad)} is rejected`
        );
      }
    }
  },

  {
    name: "work-delegation: the canonical (config-agnostic) render carries the default model as a real -m target",
    run: async () => {
      const outputs = renderBundleOutputs(loadBundle(), { runtimes: ["claude"] });
      const skills = outputs.filter((o) => o.resource?.kind === "skill");
      assert.equal(skills.length, 3, "three codex skills render");
      for (const skill of skills) {
        assert.match(skill.content, /-m gpt-5\.6-sol/, `${skill.resource.id} renders a real -m default target (no placeholder)`);
      }
    }
  }
];
