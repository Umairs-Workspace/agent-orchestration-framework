import assert from "node:assert/strict";
import { resolveDecisionReview, nativeAdvisorFor, refinementAdvisor, resolveCodeReview, resolveExecution, resolveExecutionResume, inspectExecution, validateExecutionEnvelope, validateExecutionCapabilities } from "../src/runtime-selection.mjs";
import { executionForPhase, executionRuntimes, parseRuntimeChoices, phaseChoiceOf } from "@aof/contracts/loop-bounds";
import { normalizeEffort, parseSessionChoices, resolveSessionLaunch, sessionTableLine } from "../src/session-model.mjs";
import { loopRuntimeFromConfig, resolveLoopRuntime, LOOP_BOUND_CONFIG_KEYS, LOOP_BOUND_VALUE_KEYS } from "@aof/contracts/loop-bounds";

const model = (id, levels = ["low", "medium", "high", "xhigh", "ultra"], isDefault = false) => ({ id, model: id, isDefault, defaultReasoningEffort: "low", supportedReasoningEfforts: levels.map(reasoningEffort => ({ reasoningEffort })) });
const capabilities = { codex: { models: [model("native-default", undefined, true), model("native-small", ["low", "medium", "high"])] } };
const codex = (options = {}) => resolveExecution({}, { runtime: "codex", capabilities, ...options });
const refusal = (code, path) => error => error.code === code && (!path || error.path === path) && typeof error.source === "string";

export const runtimeSelectionTests = [
  { name: "230/03 task02 E7 E8 E9 · choose compatible review parts independently of refine", run() {
    const refine = { runtime: "claude", model: "sonnet", effort: "medium" };
    const select = (setting, flag, plan, catalogue = [model("gpt-6.1-sol", ["medium", "high"], true)]) =>
      resolveDecisionReview({ work: { agents: { decisionReview: setting } } }, {
        refine, attempts: 3, capabilities: { codex: { models: catalogue } },
        choice: flag && parseSessionChoices({ model: ["decision-review=" + flag] }).choices["decision-review"],
        step: plan && { required: true, ...plan },
      });
    for (const [setting, flag, plan, expected] of [
      [{ effort: "medium" }, "opus:high", { model: "sonnet" }, "claude sonnet high"],
      [{ runtime: "codex" }, undefined, undefined, "codex gpt-6.1-sol medium"],
      [{}, undefined, undefined, "claude sonnet medium"],
      [{ model: "opus", effort: "high" }, undefined, undefined, "claude opus high"],
      [{ runtime: "claude" }, "gpt-6.1-sol", { effort: "high" }, "codex gpt-6.1-sol high"],
      [{ model: "gpt-6.1-sol" }, undefined, undefined, "codex gpt-6.1-sol medium"],
      [{ model: "opus" }, "sonnet:high", { effort: "medium" }, "claude sonnet medium"],
    ]) {
      const { runtime, model: selected, effort } = select(setting, flag, plan);
      assert.equal([runtime, selected, effort].join(" "), expected);
    }
    assert.throws(() => select({}, "gpt-6.1-sol", { runtime: "claude" }), /decision-review.*gpt-6.1-sol.*claude/);
    assert.throws(() => select({}, undefined, { model: "opus", runtime: "codex" }), /opus.*codex/);
    assert.throws(() => select({ runtime: "bad" }), /decisionReview.runtime/);
    assert.throws(() => select({ model: " " }), /decisionReview.model/);
    assert.throws(() => select({ model: "gpt-6.2-sol" }), refusal("unsupported-model"));
    assert.throws(() => select({ runtime: "codex" }, undefined, undefined, [model("gpt-6.1-sol", ["low"], true)]), refusal("unsupported-effort"));
    assert.equal(refine.model, "sonnet");
  } },
  { name: "230/03 task03 E10 E12 · re-entry pins attempts and selection across settings, plan edits and historical runs", run() {
    const recorded = resolveDecisionReview({}, { step: { required: true, model: "opus", effort: "high", reason: "shared contract", budget: { attempts: 3 } },
      subject: { owner: "7", revision: "A", used: 1, owed: true, state: "outstanding" } });
    const resume = extra => resolveDecisionReview({ work: { agents: { decisionReview: { runtime: "codex" } } } },
      { recorded, step: { required: true, model: "sonnet" }, ...extra });
    assert.deepEqual([recorded.remaining, recorded.revision, recorded.reason], [2, "A", "shared contract"]);
    assert.deepEqual(resume({}), recorded);
    const covered = { ...recorded, state: "covered", owed: false };
    const changed = resume({ recorded: covered, subject: { owner: "7", revision: "B", state: "outstanding", owed: true, used: 0 } });
    assert.deepEqual([changed.revision, changed.owed, changed.state, changed.remaining, changed.model, changed.reason],
      ["B", true, "outstanding", 3, "opus", "shared contract"]);
    assert.equal(covered.state, "covered");
    assert.equal(resume({ subject: { owner: "7", revision: "A", state: "outstanding", owed: true, used: 0 } }).remaining, 2);
    assert.deepEqual(resume({ choice: { model: "opus", effort: "high" } }), recorded);
    assert.equal(resume({ recorded: null }), null);
    for (const change of [{ choice: { model: "sonnet" } }, { choice: { effort: "medium" } }, { runtime: "decision-review=codex" }, { suppress: true }]) {
      assert.throws(() => resume(change), refusal("execution-resume-conflict"));
    }
  } },
  { name: "221/01 task00 · a native advisor attaches only for an autonomous refine or build whose advisor is a Claude model; a same-model pair is accepted by name, alias or id", run() {
    const config = (advisor) => ({ work: { agents: { advisor } } });
    const attach = (parent, advisor, options = {}) => nativeAdvisorFor(config({ runtime: "claude", model: advisor }), { phase: "build", autonomous: true, model: parent, ...options });
    assert.deepEqual(attach("claude-opus-4-8", "claude-sonnet-5-5"), { model: "claude-sonnet-5-5" }, "E1 · the configured name is what is attached");
    for (const same of ["opus", "claude-opus-5-5", "sonnet", "claude-sonnet-5-5", "haiku", "fable", "claude-fable-5-2", "claude-opus-4-8"]) assert.deepEqual(attach(same, same), { model: same }, `E2 · ${same} with itself`);
    assert.equal(attach("sonnet", "claude-sonnet-5-5").model, "claude-sonnet-5-5", "an alias and its resolved id are one model");
    for (const [options, label] of [[{ autonomous: false }, "interactive"], [{ phase: "verify" }, "verify"], [{ phase: "repair" }, "repair"], [{ phase: "review" }, "review"]]) assert.equal(attach("claude-opus-4-8", "claude-sonnet-5-5", options), null, label);
    assert.equal(nativeAdvisorFor(config({ runtime: "codex", model: "gpt-6.2-astra" }), { phase: "build", autonomous: true, model: "claude-opus-4-8" }), null, "a Codex advisor is the one-shot route");
    assert.equal(nativeAdvisorFor({}, { phase: "build", autonomous: true, model: "claude-opus-4-8" }), null, "no advisor, no attachment");
  } },
  { name: "221/01 task01 · the eligibility table: an advisor must rank at or above the session model; a model the table does not name is refused, never guessed", run() {
    const ok = (parent, advisor) => assert.ok(nativeAdvisorFor({ work: { agents: { advisor: { runtime: "claude", model: advisor } } } }, { phase: "refine", autonomous: true, model: parent }), `${parent} → ${advisor}`);
    const no = (parent, advisor, ...named) => assert.throws(() => nativeAdvisorFor({ work: { agents: { advisor: { runtime: "claude", model: advisor } } } }, { phase: "refine", autonomous: true, model: parent }),
      error => error.code === "advisor-ineligible" && error.path === "work.agents.advisor" && named.every(text => error.message.includes(text)), `${parent} ✗ ${advisor}`);
    // accepted (the published table, row by row)
    ok("claude-haiku-4-5", "claude-sonnet-4-6"); ok("claude-sonnet-4-6", "claude-opus-4-6"); ok("claude-opus-4-6", "claude-sonnet-5-5");
    ok("claude-sonnet-5", "claude-opus-4-7"); ok("claude-haiku-5-5", "claude-haiku-5-5"); ok("claude-opus-4-7", "claude-sonnet-5-5");
    ok("claude-opus-4-8", "claude-opus-4-7"); ok("claude-sonnet-5-5", "claude-opus-5"); ok("claude-opus-5", "fable");
    ok("claude-fable-5", "claude-fable-5-1"); ok("claude-fable-5-1", "claude-fable-5-2"); ok("claude-fable-5-2", "claude-fable-5-2");
    // refused: E3 the lower version, the lower rank, Haiku 4.5 as an advisor, and the date-suffixed id form
    no("claude-sonnet-5-5", "claude-opus-4-8", "claude-sonnet-5-5", "claude-opus-4-8", "rank at or above");
    no("claude-opus-5-5", "claude-sonnet-5-5"); no("claude-opus-4-8", "claude-opus-4-6"); no("claude-fable-5-2", "claude-fable-5-1"); no("claude-fable-5-1", "claude-fable-5");
    no("claude-opus-4-8", "claude-haiku-4-5", "claude-haiku-4-5"); no("claude-sonnet-5", "claude-sonnet-4-6");
    assert.ok(nativeAdvisorFor({ work: { agents: { advisor: { runtime: "claude", model: "claude-sonnet-5-5-20261201" } } } }, { phase: "build", autonomous: true, model: "claude-opus-4-8[1m]" }), "a dated id and a [1m] variant are the same models");
    // E5: unidentifiable parent or advisor, and a parent the table does not name
    no("opusplan", "sonnet", "opusplan"); no("gpt-6.2-astra", "sonnet", "gpt-6.2-astra"); no("claude-opus-4-5", "opus", "claude-opus-4-5"); no("claude-opus-4-8", "private-advisor-7", "private-advisor-7");
    assert.throws(() => nativeAdvisorFor({ work: { agents: { advisor: { runtime: "claude", model: "opus" } } } }, { phase: "build", autonomous: true }), error => error.code === "advisor-ineligible" && error.message.includes("work.agents.session.models.build"));
  } },

  { name: "221/00 task00 E1 · a project that sets only a known model family gets that family's runtime, default effort, and nothing is read", run() {
    assert.deepEqual(refinementAdvisor({ work: { agents: { advisor: { model: "gpt-6.2-astra" } } } }), { runtime: "codex", model: "gpt-6.2-astra", effort: "high" });
    assert.equal(refinementAdvisor({}), null, "an absent advisor is disabled");
  } },
  { name: "221/00 task00 E2 · an explicit runtime wins over the model's family", run() {
    assert.deepEqual(refinementAdvisor({ work: { agents: { advisor: { runtime: "claude", model: "sonnet", effort: "low" } } } }), { runtime: "claude", model: "sonnet", effort: "low" });
    assert.deepEqual(refinementAdvisor({ work: { agents: { advisor: { runtime: "codex", model: "sonnet" } } } }), { runtime: "codex", model: "sonnet", effort: "high" });
  } },
  { name: "221/00 task00 E3 · an existing opaque id with no runtime and no catalogue evidence stays the Codex one-shot", run() {
    assert.deepEqual(refinementAdvisor({ work: { agents: { advisor: { model: "private-advisor-7" } } } }), { runtime: "codex", model: "private-advisor-7", effort: "high" });
  } },
  { name: "221/00 task00 outline · classify advisor settings: inferred Claude | ambiguous | invalid runtime | invalid model | invalid effort", run() {
    const of = (advisor, options) => () => refinementAdvisor({ work: { agents: { advisor } } }, options);
    assert.equal(of({ model: "claude-opus-4-8" })().runtime, "claude");
    const both = { claude: { models: [{ id: "shared-1" }] }, codex: { models: [{ id: "shared-1" }] } };
    assert.throws(of({ model: "shared-1" }, { capabilities: both }), refusal("ambiguous-model", "work.agents.advisor"));
    assert.throws(of({ runtime: "opencode", model: "astra" }), refusal("invalid-runtime-settings", "work.agents.advisor"));
    for (const model of ["", "  ", undefined]) assert.throws(of({ model }), refusal("invalid-runtime-settings", "work.agents.advisor"));
    assert.throws(of({ model: "astra", effort: "unknown" }), refusal("invalid-runtime-settings", "work.agents.advisor"));
    assert.throws(of({ model: "astra", route: "x" }), refusal("invalid-runtime-settings"));
  } },
  { name: "156 — model-only choices infer assistants and preserve exact model, effort and recovery", run() {
    const catalog = { codex: { profile: "codex-app-server-v1", profileVersion: 1, models: [model("gpt-6-astra", ["high"], true)] } };
    const { choices } = parseSessionChoices({ model: ["refine=gpt-6-astra:high", "build=sonnet:high", "verify=sonnet:high"] });
    for (const config of [{}, { work: { loop: { runtime: "codex", runtimes: { refine: "claude" } } } }]) {
      const plan = resolveExecution(config, { choices, capabilities: catalog });
      assert.deepEqual(Object.values(plan.phases).map(entry => [entry.runtime, entry.model, entry.effort]), [["codex", "gpt-6-astra", "high"], ["claude", "sonnet", "high"], ["claude", "sonnet", "high"]]);
      assert.equal(plan.phaseExecutions.refine.runtimeSource, "model");
      assert.deepEqual(validateExecutionCapabilities(plan, catalog), plan);
      assert.deepEqual(resolveExecutionResume({ execution: plan }, { choices }), plan);
      assert.throws(() => resolveExecutionResume({ execution: plan }, { choices: { refine: { model: "sonnet" } } }), refusal("execution-resume-conflict"));
    }
    const config = { work: { agents: { session: { models: { refine: "gpt-6-astra", build: "sonnet", verify: "sonnet" }, effort: { refine: "high", build: "high", verify: "high" } } } } };
    const plan = resolveExecution(config, { capabilities: catalog });
    assert.equal(plan.phases.refine.runtime, "codex");
    assert.equal(plan.phases.build.runtime, "claude");
    assert.equal(plan.phases.refine.modelSource, "work.agents.session.models.refine");
    assert.equal(plan.phases.refine.effortSource, "work.agents.session.effort.refine");
  } },
  { name: "156 — model inference refuses unknown, ambiguous and unavailable choices without provider fallback", run() {
    const choices = { refine: { model: "unknown", modelFlag: "--model" } };
    assert.throws(() => resolveExecution({}, { choices, capabilities }), refusal("unsupported-model", "--model"));
    assert.throws(() => resolveExecution({}, { choices: { refine: { model: "sonnet" } }, capabilities: { codex: { models: [model("sonnet")] } } }), refusal("ambiguous-model"));
    assert.throws(() => resolveExecution({}, { choices: { refine: { model: "gpt-6-astra" } }, capabilities }), refusal("unsupported-model"));
    assert.throws(() => resolveExecution({}, { choices: { refine: { model: "gpt-6-astra" } } }), refusal("runtime-capabilities-unavailable"));
    assert.throws(() => resolveExecution({}, { choices: { refine: { model: "gpt-6-astra", effort: "max" } }, capabilities: { codex: { models: [model("gpt-6-astra", ["high"], true)] } } }), refusal("unsupported-effort"));
    assert.equal(resolveExecution({}, { choices: { build: { model: "native-small" } }, capabilities }).phases.build.runtime, "codex", "exact catalogue IDs need no naming convention");
    assert.equal(resolveExecution({}, { choices: parseSessionChoices({ model: "sonnet:high" }).choices }).runtime, "claude");
    assert.equal(resolveExecution({}).runtime, "claude");
    assert.throws(() => resolveExecutionResume({}, { choices: { refine: { model: "gpt-6-astra" } } }), refusal("execution-resume-conflict"));
  } },
  { name: "156 — one loop pins Astra refinement and Sonnet implementation and verification", run() {
    const catalog = { codex: { profile: "codex-app-server-v1", profileVersion: 1, models: [model("gpt-6-astra", ["high"], true)] } };
    const config = { work: { loop: { runtime: "claude", runtimes: { refine: "codex" } }, agents: { mode: "solo", runtimes: {
      codex: { session: { models: { refine: "gpt-6-astra" }, effort: { refine: "high" } } },
      claude: { session: { models: { build: "sonnet", verify: "sonnet" }, effort: { build: "high", verify: "high" } } },
    } } } };
    const plan = resolveExecution(config, { capabilities: catalog });
    assert.equal(plan.version, 2);
    assert.deepEqual(executionRuntimes(plan), ["codex", "claude"]);
    assert.deepEqual(Object.values(plan.phases).map(entry => [entry.runtime, entry.model, entry.effort]), [["codex", "gpt-6-astra", "high"], ["claude", "sonnet", "high"], ["claude", "sonnet", "high"]]);
    assert.equal(executionForPhase(plan, "review").runtime, "claude");
    assert.equal(executionForPhase(plan, "repair").phases.build.model, "sonnet");
    assert.deepEqual(validateExecutionEnvelope(plan), plan);
    assert.deepEqual(validateExecutionCapabilities(plan, catalog), plan);
    config.work.loop.runtimes.refine = "claude";
    config.work.agents.runtimes.codex.session.models.refine = "changed-model";
    assert.deepEqual(resolveExecutionResume({ execution: plan }), plan, "resume must not re-resolve current config");
    assert.deepEqual(resolveExecutionResume({ execution: plan }, { runtime: ["refine=codex", "build=claude"] }), plan);
    assert.throws(() => resolveExecutionResume({ execution: plan }, { runtime: "claude" }), refusal("execution-resume-conflict"));
    assert.throws(() => resolveExecutionResume({ execution: plan }, { choices: { refine: { model: "sonnet" } } }), refusal("execution-resume-conflict"));
    const corrupt = structuredClone(plan); corrupt.phases.refine.runtime = "claude";
    assert.throws(() => validateExecutionEnvelope(corrupt), refusal("invalid-record"));
    assert.throws(() => validateExecutionCapabilities(plan, { codex: { ...catalog.codex, models: [model("unavailable", ["high"], true)] } }), refusal("unsupported-model"));
  } },
  { name: "156 — phase runtime flags override defaults without validating Sonnet as a Codex model", run() {
    const config = { work: { loop: { runtime: "codex", runtimes: { verify: "codex" } } } };
    const result = resolveExecution(config, { runtime: ["claude", "refine=codex"], capabilities, choices: { refine: { model: "native-small", effort: "high" }, build: { model: "sonnet", effort: "high" }, verify: { model: "sonnet", effort: "high" } } });
    assert.equal(result.phases.refine.model, "native-small");
    assert.equal(result.phases.verify.runtime, "claude");
    assert.equal(executionForPhase(result, "build").version, 1);
    assert.equal(resolveExecution(config, { runtime: "claude" }).version, 1);
    for (const runtime of [["refine=codex", "refine=claude"], "continue=codex", "refine=unknown", ["claude", "codex"]]) assert.throws(() => parseRuntimeChoices(runtime), refusal("unsupported-runtime"));
    assert.throws(() => resolveExecution({ work: { loop: { runtimes: { repair: "codex" } } } }), refusal("invalid-runtime-settings"));
    assert.throws(() => resolveExecution(config, { runtime: ["claude", "refine=codex"], choices: { repair: {} }, capabilities }), refusal("invalid-runtime-settings"));
  } },
  {
    name: "154/01 task00 — advertised native model ids canonicalize phase and role values without aliases",
    run() {
      const config = { work: { loop: { runtime: "codex" }, agents: { runtimes: { codex: { session: { models: { build: "catalog-id" } }, models: { "aof-qa": "catalog-id" } } } } } };
      const result = resolveExecution(config, { capabilities: { codex: { models: [{ ...model("catalog-id", undefined, true), model: "native-model" }] } }, roles: ["aof-qa"] });
      assert.equal(result.phases.build.model, "native-model"); assert.equal(result.roles["aof-qa"].model, "native-model");
    },
  },
  ...[
    [undefined, undefined, "claude", "default"], [undefined, "codex", "codex", "project"],
    ["claude", "codex", "claude", "flag"], ["codex", "claude", "codex", "flag"],
  ].map(([runtime, configured, expected, source]) => ({
    name: `154/01 task00 — runtime precedence ${runtime ?? "absent"} / ${configured ?? "absent"}`,
    run() {
      const result = resolveExecution({ runtimes: ["claude", "codex"], work: { loop: { ...(configured === undefined ? {} : { runtime: configured }) }, agents: { delegation: "on" } } }, { runtime, capabilities });
      assert.equal(result.runtime, expected); assert.equal(result.runtimeSource, source);
      assert.equal(Object.hasOwn(result, "sessionId"), false);
      assert.deepEqual(validateExecutionEnvelope(result), result);
    },
  })),
  {
    name: "154/01 task00 — unknown runtime is refused at its source; runtime belongs to both policy maps",
    run() {
      assert.throws(() => codex({ runtime: "opencode" }), refusal("unsupported-runtime", "--runtime"));
      assert.throws(() => resolveExecution({ work: { loop: { runtime: null } } }), refusal("unsupported-runtime", "work.loop.runtime"));
      assert.equal(resolveLoopRuntime(undefined), "claude"); assert.equal(resolveLoopRuntime("opencode"), null);
      assert.equal(loopRuntimeFromConfig({ config: { work: { loop: { runtime: "codex" } } } }), "codex");
      // 215 appends work.loop.autoApprove after the runtime.
      assert.equal(LOOP_BOUND_CONFIG_KEYS.at(-2), "work.loop.runtime"); assert.deepEqual(LOOP_BOUND_CONFIG_KEYS, LOOP_BOUND_VALUE_KEYS);
    },
  },
  ...[
    [{ build: { model: "opus", modelFlag: "--model" } }, "unsupported-model", "--model"],
    [{ build: { model: "native-small", effort: "ultra", effortFlag: "--thinking" } }, "unsupported-effort", "--thinking"],
  ].map(([choices, code, path]) => ({
    name: `154/01 task00 — incompatible Codex ${code} refuses before launch with source`,
    run() { assert.throws(() => codex({ choices }), refusal(code, path)); },
  })),
  ...[
    { session: { models: [] } }, { session: { effort: { repair: "high" } } }, { session: null },
  ].map((settings, index) => ({
    name: `154/01 task00 — malformed runtime-scoped phase map ${index} refuses`,
    run() { assert.throws(() => resolveExecution({ work: { agents: { runtimes: { codex: settings } } } }, { capabilities }), refusal("invalid-runtime-settings")); },
  })),
  {
    name: "154/01 task00 — phase and role values retain distinct provenance; scoped Claude overrides only matching legacy values",
    run() {
      const config = { work: { agents: { session: { models: { refine: "opus", build: "sonnet" }, effort: { build: "low" } }, models: { "aof-qa": "opus" }, runtimes: {
        claude: { session: { models: { build: "opus" } }, models: { "aof-qa": "sonnet" } },
        codex: { session: { models: { build: "native-small" }, effort: { verify: "xhigh" } }, models: { "aof-qa": "native-default" }, effort: { "aof-qa": "low" } },
      } } } };
      const claude = resolveExecution(config, { runtime: "claude", roles: ["aof-qa"] });
      assert.equal(claude.phases.refine.model, "opus"); assert.equal(claude.phases.build.model, "opus");
      assert.equal(claude.phases.build.effort, "low"); assert.equal(claude.roles["aof-qa"].model, "sonnet");
      const result = resolveExecution(config, { runtime: "codex", capabilities, roles: ["aof-qa"] });
      assert.equal(result.phases.refine.model, "native-default"); assert.equal(result.phases.build.model, "native-small");
      assert.equal(result.phases.build.effort, "high"); assert.equal(result.phases.verify.effort, "xhigh");
      assert.equal(result.roles["aof-qa"].effort, "low");
      assert.equal(result.phases.build.modelSource, "work.agents.runtimes.codex.session.models.build");
      assert.equal(result.roles["aof-qa"].modelSource, "work.agents.runtimes.codex.models.aof-qa");
    },
  },
  {
    name: "154/01 task00 — capabilities are mandatory for launch and explicitly unproven at inspection",
    run() {
      assert.throws(() => resolveExecution({}, { runtime: "codex" }), refusal("runtime-capabilities-unavailable"));
      const config = { work: { loop: { runtime: "codex" }, agents: { runtimes: { codex: { session: { effort: { refine: "ultra" } } } } } } };
      const result = inspectExecution(config);
      assert.equal(result.execution.unproven, true); assert.equal(result.execution.phases.refine.effort, "ultra");
      assert.equal(result.execution.diagnostics[0].code, "runtime-capabilities-unavailable");
      assert.throws(() => validateExecutionEnvelope(result.execution), refusal("invalid-record"));
    },
  },
  {
    name: "154/01 task00 — one effort grammar accepts native levels without widening Claude defaults",
    run() {
      assert.equal(normalizeEffort("ultra"), null);
      assert.equal(normalizeEffort("ultra", { levels: ["ultra"] }), "ultra");
      assert.equal(parseSessionChoices({ thinking: "ultra" }).refusal.code, "thinking-unknown-level");
      const { choices } = parseSessionChoices({ model: "build=native-default:ultra" }, { effortLevels: ["ultra"] });
      assert.equal(codex({ choices }).phases.build.effort, "ultra");
      assert.equal(resolveSessionLaunch({}, "build").effort, "high");
    },
  },
  {
    name: "154/01 task00 — inherited reviewer effort is checked against each chosen phase model",
    run() {
      const config = { work: { loop: { runtime: "codex" }, agents: { runtimes: { codex: { session: { models: { build: "native-small" } }, effort: { "aof-qa": "ultra" } } } } } };
      assert.throws(() => resolveExecution(config, { capabilities, roles: ["aof-qa"] }), refusal("unsupported-effort", "work.agents.runtimes.codex.effort.aof-qa"));
    },
  },
  {
    name: "154/01 task01 — resume retains every recorded choice and original native identity across config changes",
    run() {
      const record = { execution: codex(), sessionId: "native-original" };
      const bytes = JSON.stringify(record);
      const pinned = resolveExecutionResume(record);
      assert.deepEqual(pinned, record.execution); pinned.phases.build.model = "changed";
      assert.equal(JSON.stringify(record), bytes); assert.equal(record.sessionId, "native-original");
      assert.equal(resolveExecution({ work: { loop: { runtime: "claude" } } }).runtime, "claude");
    },
  },
  ...[
    [{ runtime: "claude" }, "--runtime"],
    [{ choices: { build: { model: "different", modelFlag: "--model" } } }, "--model"],
    [{ choices: { verify: { effort: "low", effortFlag: "--thinking" } } }, "--thinking"],
  ].map(([options, path]) => ({
    name: `154/01 task01 — conflicting resume ${path} refuses before mutation`,
    run() { const record = { execution: codex() }; const bytes = JSON.stringify(record); assert.throws(() => resolveExecutionResume(record, options), refusal("execution-resume-conflict", path)); assert.equal(JSON.stringify(record), bytes); },
  })),
  ...[null, {}, { ...codex(), phases: {} }].map((execution, index) => ({
    name: `154/01 task01 — malformed present envelope ${index} never enters legacy fallback`,
    run() { assert.throws(() => resolveExecutionResume({ execution }), refusal("invalid-record")); },
  })),
  {
    name: "154/01 task01 — unknown execution profile refuses; absent metadata preserves legacy resume",
    run() {
      assert.throws(() => resolveExecutionResume({ execution: { ...codex(), profile: "future-profile" } }), refusal("unsupported-profile"));
      assert.equal(resolveExecutionResume({ sessionId: "legacy-native" }), null);
      assert.throws(() => resolveExecutionResume({}, { runtime: "codex" }), refusal("execution-resume-conflict"));
    },
  },
  // ═══════════ 222/00 — code review is a phase of the execution plan (ADR-001) ═══════════
  ...(() => {
    const catalog = { codex: { profile: "codex-app-server-v1", profileVersion: 1, models: [model("gpt-6.2-sol", ["low", "medium", "high", "xhigh"], true), model("gpt-6.2-astra", ["low", "medium", "high", "xhigh"])] } };
    const project = (codeReview, session = { models: { build: "gpt-6.2-sol" }, effort: { build: "medium" } }) => ({ work: { agents: { session, ...(codeReview === undefined ? {} : { codeReview }) } } });
    const plan = (config, options = {}) => resolveExecution(config, { capabilities: catalog, review: resolveCodeReview(config, options).on, ...options });
    const pick = (execution, phase) => { const choice = phaseChoiceOf(execution, phase); return [choice.runtime, choice.model, choice.effort]; };
    return [
      { name: "222/00 task00 E1 · Choose a stronger review model: build shows Sol at medium and review shows Astra at high", run() {
        const execution = plan(project({ model: "gpt-6.2-astra", effort: "high" }));
        assert.deepEqual(pick(execution, "build"), ["codex", "gpt-6.2-sol", "medium"]);
        assert.deepEqual(pick(execution, "review"), ["codex", "gpt-6.2-astra", "high"]);
        assert.equal(phaseChoiceOf(execution, "review").modelSource, "work.agents.codeReview.model");
        assert.equal(sessionTableLine(execution.phases).endsWith("code-review gpt-6.2-astra (work.agents.codeReview.model) at high (work.agents.codeReview.effort)."), true, sessionTableLine(execution.phases));
        assert.deepEqual(validateExecutionEnvelope(execution), execution, "the four-phase plan is a valid record");
        assert.deepEqual(validateExecutionCapabilities(execution, catalog), execution, "a receiving node re-checks the review choice too");
      } },
      { name: "222/00 task00 E2 · Inherit each omitted part: review shows the same Codex model at high effort and build still shows medium", run() {
        const execution = plan(project({ effort: "high" }));
        assert.deepEqual(pick(execution, "review"), ["codex", "gpt-6.2-sol", "high"]);
        assert.deepEqual(pick(execution, "build"), ["codex", "gpt-6.2-sol", "medium"]);
        assert.equal(phaseChoiceOf(execution, "review").modelSource, "inherit-build");
        assert.equal(phaseChoiceOf(execution, "review").effortSource, "work.agents.codeReview.effort");
      } },
      { name: "222/00 task00 E3 · Route a cross-runtime review: a Claude review model with no review runtime identifies Claude and the effective Claude model", run() {
        const execution = plan(project({ model: "claude-opus-5-5" }));
        assert.equal(execution.version, 2, "a review on another runtime makes the plan mixed");
        assert.deepEqual(pick(execution, "review"), ["claude", "claude-opus-5-5", "medium"], "the model names Claude; effort is build's, checked against Claude");
        assert.equal(executionForPhase(execution, "review").runtime, "claude", "the review drive gets its own native envelope");
        assert.equal(executionForPhase(execution, "review").runtimeSource, "model");
        assert.deepEqual(pick(execution, "build"), ["codex", "gpt-6.2-sol", "medium"]);
        assert.deepEqual(executionRuntimes(execution).sort(), ["claude", "codex"]);
        assert.deepEqual(validateExecutionEnvelope(execution), execution);
        assert.deepEqual(validateExecutionCapabilities(execution, catalog), execution);
      } },
      { name: "222/00 task00 outline · only build model and effort, no phase flags → review selects the entire effective build choice", run() {
        const execution = plan(project({}));
        assert.deepEqual(pick(execution, "review"), pick(execution, "build"));
        assert.deepEqual([phaseChoiceOf(execution, "review").modelSource, phaseChoiceOf(execution, "review").effortSource], ["inherit-build", "inherit-build"]);
      } },
      { name: "222/00 task00 outline · review model and effort, a code-review-qualified model flag → the flag model and the configured review effort", run() {
        const { choices } = parseSessionChoices({ model: ["code-review=gpt-6.2-sol"] });
        const execution = plan(project({ model: "gpt-6.2-astra", effort: "xhigh" }), { choices });
        assert.deepEqual(pick(execution, "review"), ["codex", "gpt-6.2-sol", "xhigh"]);
        assert.equal(phaseChoiceOf(execution, "review").modelSource, "--model");
        assert.equal(phaseChoiceOf(execution, "review").effortSource, "work.agents.codeReview.effort");
      } },
      { name: "222/00 task00 outline · only build effort, a code-review-qualified thinking flag → the inherited model and the flag effort", run() {
        const { choices } = parseSessionChoices({ thinking: ["code-review=low"] });
        const config = project({}, { effort: { build: "medium" } });
        const execution = plan(config, { choices });
        assert.equal(execution.runtime, "claude");
        assert.deepEqual([execution.phases.review.model, execution.phases.review.effort], [execution.phases.build.model, "low"]);
        assert.equal(execution.phases.review.effortSource, "--thinking");
        assert.equal(execution.phases.build.effort, "medium");
      } },
      { name: "222/00 task00 outline · an unsupported review effort, no phase flags → a validation error before a session starts", run() {
        assert.throws(() => plan(project({ effort: "ultra" })), refusal("unsupported-effort", "work.agents.codeReview.effort"));
        assert.throws(() => plan({ work: { agents: { codeReview: { effort: "ultra" } } } }), refusal("unsupported-effort", "work.agents.codeReview.effort"), "Claude's own effort words");
        assert.throws(() => plan(project({ model: "claude-opus-5-5" }, { models: { build: "gpt-6.2-sol" }, effort: { build: "ultra" } }), { capabilities: { codex: { ...catalog.codex, models: [model("gpt-6.2-sol", ["high", "ultra"], true)] } } }), refusal("unsupported-effort", "work.agents.codeReview.effort"), "an inherited effort is checked against the review's own runtime");
        assert.throws(() => resolveExecution({ work: { agents: { codeReview: { runtime: "opencode" } } } }), refusal("invalid-runtime-settings", "work.agents.codeReview.runtime"));
        assert.throws(() => resolveExecution({ work: { agents: { codeReview: { model: " " } } } }), refusal("invalid-runtime-settings", "work.agents.codeReview.model"));
        assert.throws(() => resolveExecution({ work: { agents: { codeReview: { reviewer: "x" } } } }), refusal("invalid-runtime-settings", "work.agents.codeReview.reviewer"));
        assert.deepEqual(inspectExecution(project({ effort: "ultra" }), { capabilities: catalog }).diagnostics.map(entry => entry.path), ["work.agents.codeReview.effort"], "project validate reports it");
      } },
      { name: "222/00 task01 E4 · Resume a new mixed plan after config edits: the resumed review uses the original Claude choice", run() {
        const config = project({ model: "claude-opus-5-5", effort: "high" });
        const recorded = plan(config);
        assert.deepEqual(pick(recorded, "build")[0], "codex");
        assert.deepEqual(pick(recorded, "review"), ["claude", "claude-opus-5-5", "high"]);
        config.work.agents.codeReview = { model: "gpt-6.2-astra", effort: "low" };
        const bytes = JSON.stringify(recorded);
        const resumed = resolveExecutionResume({ execution: recorded });
        assert.deepEqual(pick(resumed, "review"), ["claude", "claude-opus-5-5", "high"]);
        assert.equal(JSON.stringify(recorded), bytes);
      } },
      { name: "222/00 task01 E5 · Read historical three-phase records: review inherits the recorded Sol and medium, and the record stays readable", run() {
        const historical = resolveExecution(project(undefined), { capabilities: catalog });
        assert.equal(historical.phases.review, undefined, "a three-phase record");
        assert.equal(historical.version, 2);
        const config = project({ model: "claude-opus-5-5", effort: "xhigh" });
        assert.equal(resolveCodeReview(config).on, true, "the operator has since configured a different review model");
        const bytes = JSON.stringify(historical);
        const resumed = resolveExecutionResume({ execution: historical });
        assert.deepEqual(pick(resumed, "review"), ["codex", "gpt-6.2-sol", "medium"], "the recorded build choice, runtime included — never the configured review model");
        assert.deepEqual(validateExecutionEnvelope(historical), historical);
        assert.equal(JSON.stringify(historical), bytes, "the historical record is not rewritten");
        const v1 = codex();
        assert.deepEqual(pick(resolveExecutionResume({ execution: v1 }), "review"), pick(v1, "build"), "a single-runtime three-phase record reads the same way");
      } },
      ...[
        ["review model", { choices: { review: { model: "claude-sonnet-5-5", modelFlag: "--model" } } }, "--model"],
        ["review effort", { choices: { review: { effort: "low", effortFlag: "--thinking" } } }, "--thinking"],
        ["review runtime", { runtime: "code-review=codex" }, "--runtime"],
      ].map(([part, options, path]) => ({
        name: `222/00 task01 outline · an explicit override that conflicts with the recorded ${part} is a resume conflict before launching`,
        run() {
          const recorded = plan(project({ model: "claude-opus-5-5", effort: "high" }));
          const bytes = JSON.stringify(recorded);
          assert.throws(() => resolveExecutionResume({ execution: recorded }, options), refusal("execution-resume-conflict", path));
          assert.equal(JSON.stringify(recorded), bytes);
          assert.deepEqual(resolveExecutionResume({ execution: recorded }, { choices: { review: { model: "claude-opus-5-5", effort: "high" } }, runtime: "code-review=claude" }), recorded, "the recorded choice itself is no conflict");
        },
      })),
      { name: "222/00 · a malformed review entry is refused, never read as a three-phase plan", run() {
        const execution = plan(project({ model: "claude-opus-5-5" }));
        const missing = structuredClone(execution); delete missing.phaseExecutions.review;
        assert.throws(() => validateExecutionEnvelope(missing), refusal("invalid-record"));
        const differs = structuredClone(execution); differs.phases.review.model = "claude-sonnet-5-5";
        assert.throws(() => validateExecutionEnvelope(differs), refusal("invalid-record"));
        const single = plan(project({ effort: "high" }));
        const extra = structuredClone(single); extra.phases.repair = single.phases.review;
        assert.throws(() => validateExecutionEnvelope(extra), refusal("invalid-record"));
        assert.throws(() => resolveExecution({}, { choices: { review: { model: "opus" } } }), refusal("code-review-off"), "a review choice on a plan without code review is refused");
        for (const value of ["code-review=codex", "refine=claude"]) assert.doesNotThrow(() => parseRuntimeChoices(value));
        assert.throws(() => parseRuntimeChoices("review=codex"), refusal("unsupported-runtime"), "the operator's word is code-review");
      } },
    ];
  })(),
];

runtimeSelectionTests.push({
  name: "230/01 E1–E3 · only Codex v2 helper aliases inherit, with phase, effort and other models preserved",
  async run() {
    const light = "aof-helper-light", standard = "aof-helper-standard", qa = "aof-qa";
    const primary = "gpt-6.2-sol", smaller = "gpt-6.1-sol";
    const catalog = { codex: { models: [model(primary, undefined, true), model(smaller)] } };
    const launch = (version, models, session = primary) => resolveExecution({ version, work: { agents: { runtimes: { codex: {
      models, session: { models: { build: session } }, effort: version === 2 ? { [light]: "high" } : {},
    } } } } }, { runtime: "codex", capabilities: catalog });
    for (const [a, b, expectedA, expectedB] of [
      ["haiku", smaller, null, smaller], ["opus", "haiku", null, null], [smaller, "sonnet", smaller, null],
    ]) {
      const plan = launch(2, { [light]: a, [standard]: b });
      assert.equal(plan.roles[light].model, expectedA);
      assert.equal(plan.roles[light].effort, "high");
      assert.equal(plan.roles[standard].model, expectedB);
      assert.equal(plan.phases.build.model, primary);
    }
    assert.equal(launch(2, {}).roles[light].model, null);
    assert.equal(launch(1, { [qa]: smaller }).roles[qa].model, smaller);
    for (const [version, pins, role] of [[2, { [light]: "gpt-unknown" }, light], [2, { [light]: "haiku", [standard]: "gpt-unknown" }, standard], [1, { [qa]: "haiku" }, qa]]) {
      assert.throws(() => launch(version, pins), refusal("unsupported-model", "work.agents.runtimes.codex.models." + role));
    }
    assert.throws(() => launch(2, {}, "haiku"), refusal("unsupported-model"));
  },
});
