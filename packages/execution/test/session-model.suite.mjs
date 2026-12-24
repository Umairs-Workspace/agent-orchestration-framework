// Traceability wiring for milestone 70 / story 01 — cache-stable-launch, task
// 01_model-and-effort-chosen.feature (ADR-005).
//
// This file tests the PURE resolver `resolveSessionLaunch` — the "resolving the session
// model per phase" and "configuration that cannot be honoured" outlines, plus the
// surface-independence scenario. The launch-argv half of these scenarios ("the argv
// carries <passed>", "states which model/effort it wants", "unconfigured launches as
// today") lives in the driver's own drives test file, the file the milestone-53 census
// already admits to name the driver seam.
import assert from "node:assert/strict";
import {
  CODE_REVIEW_CONFIG_PATH,
  codeReviewLine,
  configuredCodeReview,
  DEFAULT_EFFORT,
  EFFORT_SPELLINGS,
  normalizeEffort,
  parseSessionChoices,
  resolveSessionLaunch,
  resolveSessionTable,
  sessionTableLine,
  SESSION_CHOICE_CONFLICT,
  SESSION_CHOICE_EMPTY,
  SESSION_CHOICE_UNKNOWN_PHASE,
  SESSION_MODEL_CONFIG_PATH,
  THINKING_UNKNOWN_LEVEL,
} from "@aof/execution/session-model";
import { isSessionAttachmentKey } from "@aof/agent-gateway/session-attachment";
import { conversationEnvironment } from "@aof/agent-gateway/conversation-session";
import { modelAskEnvironment } from "@aof/agent-gateway/model-ask";

// Story 141 superseded 70/01's "absence is silence" for the EFFORT half only: an unrouted phase now
// launches at the default effort. The model half is unchanged, so an unrouted phase still resolves
// no model — these 70/01 cases keep their meaning with the default effort added to the answer.
const UNROUTED = Object.freeze({ effort: "high", effortSource: "default" });
// 143/02 appended `modelSource` last, present exactly when a model resolves: a configured route
// answers it as `config`. The 70/01 rows below keep their model and effort, with that key added.
const FROM_CONFIG = Object.freeze({ modelSource: "config" });

export const sessionModelTests = [
  // ═══════════ 01_model-and-effort-chosen.feature — the resolver ═══════════
  // Scenario: the spawn states which model it wants (resolver half)
  {
    name: "70/01 task01 a configured session model resolves from work.agents.session for the phase",
    run: async () => {
      const config = { work: { agents: { session: { models: { build: "claude-opus-4-1" } } } } };
      assert.deepEqual(resolveSessionLaunch(config, "build"), { model: "claude-opus-4-1", ...UNROUTED, ...FROM_CONFIG });
    },
  },
  // Scenario: the spawn states which effort it wants (resolver half)
  {
    name: "70/01 task01 a configured session effort resolves from work.agents.session for the phase",
    run: async () => {
      const config = { work: { agents: { session: { effort: { build: "high" } } } } };
      assert.deepEqual(resolveSessionLaunch(config, "build"), { effort: "high", effortSource: "config" });
    },
  },
  // Scenario: an unconfigured phase launches exactly as it does today (resolver half)
  {
    name: "70/01 task01 an unconfigured phase resolves nothing — no session config → {} (neither flag)",
    run: async () => {
      assert.deepEqual(resolveSessionLaunch({ work: { agents: {} } }, "build"), UNROUTED);
      assert.deepEqual(resolveSessionLaunch({}, "build"), UNROUTED);
      assert.deepEqual(resolveSessionLaunch(undefined, "build"), UNROUTED);
    },
  },
  // Scenario Outline: resolving the session model per phase
  {
    name: "70/01 task01 outline a model for every phase — each routed phase resolves its own model, other phases nothing",
    run: async () => {
      const config = { work: { agents: { session: { models: { build: "claude-opus-4-1", verify: "claude-sonnet-4-1" } } } } };
      assert.deepEqual(resolveSessionLaunch(config, "build"), { model: "claude-opus-4-1", ...UNROUTED, ...FROM_CONFIG });
      assert.deepEqual(resolveSessionLaunch(config, "verify"), { model: "claude-sonnet-4-1", ...UNROUTED, ...FROM_CONFIG });
    },
  },
  {
    name: "70/01 task01 outline a model for one phase only — a phase with no routing entry resolves nothing for the others",
    run: async () => {
      const config = { work: { agents: { session: { models: { verify: "claude-opus-4-1" } } } } };
      assert.deepEqual(resolveSessionLaunch(config, "verify"), { model: "claude-opus-4-1", ...UNROUTED, ...FROM_CONFIG });
      assert.deepEqual(resolveSessionLaunch(config, "build"), UNROUTED, "an unrouted phase resolves nothing");
      assert.deepEqual(resolveSessionLaunch(config, "refine"), UNROUTED, "an unrouted phase resolves nothing");
    },
  },
  {
    name: "70/01 task01 outline no per-phase configuration at all — the build phase resolves neither flag",
    run: async () => {
      assert.deepEqual(resolveSessionLaunch({ work: { agents: {} } }, "build"), UNROUTED);
    },
  },
  {
    name: "70/01 task01 outline an effort but no model — the build phase resolves the effort only",
    run: async () => {
      const config = { work: { agents: { session: { effort: { build: "high" } } } } };
      assert.deepEqual(resolveSessionLaunch(config, "build"), { effort: "high", effortSource: "config" });
    },
  },
  // Scenario Outline: configuration that cannot be honoured
  {
    name: "70/01 task01 outline a known phase and a model — the model is resolved",
    run: async () => {
      const r = resolveSessionLaunch({ work: { agents: { session: { models: { build: "claude-opus-4-1" } } } } }, "build");
      assert.deepEqual(r, { model: "claude-opus-4-1", ...UNROUTED, ...FROM_CONFIG });
    },
  },
  {
    name: "70/01 task01 outline a phase name that is not one — that entry is not applied and the launch proceeds",
    run: async () => {
      const r = resolveSessionLaunch({ work: { agents: { session: { models: { notAPhase: "claude-opus-4-1" } } } } }, "build");
      assert.deepEqual(r, UNROUTED, "an entry keyed by a phase that is not one is not applied");
    },
  },
  {
    name: "70/01 task01 outline an empty model string — no model is resolved",
    run: async () => {
      const r = resolveSessionLaunch({ work: { agents: { session: { models: { build: "" } } } } }, "build");
      assert.deepEqual(r, UNROUTED, "an empty model string resolves no model");
    },
  },
  {
    name: "70/01 task01 outline not an object at all — no routing is applied and the launch proceeds",
    run: async () => {
      const r = resolveSessionLaunch({ work: { agents: { session: "not-an-object" } } }, "build");
      assert.deepEqual(r, UNROUTED, "a non-object session value resolves nothing");
    },
  },
  // Scenario: the two model surfaces do not read each other
  {
    name: "70/01 task01 the two model surfaces do not read each other — the session resolver reads work.agents.session, never work.agents.models, and a role map does not leak through",
    run: async () => {
      // The role map `work.agents.models` is present and populated; the session resolver
      // must ignore it entirely — a role-keyed map is not a session route.
      const config = { work: { agents: { models: { "aof-developer": "opus" }, session: { models: { build: "claude-opus-4-1" } } } } };
      assert.deepEqual(resolveSessionLaunch(config, "build"), { model: "claude-opus-4-1", ...UNROUTED, ...FROM_CONFIG }, "the session model resolves from work.agents.session");
      // With NO session config at all, even a populated role map yields nothing.
      const configNoSession = { work: { agents: { models: { "aof-developer": "opus" } } } };
      assert.deepEqual(resolveSessionLaunch(configNoSession, "build"), UNROUTED, "the session resolver does not read work.agents.models");
    },
  },
  {
    name: "70/01 task01 the session config path is the distinct declared constant",
    run: async () => {
      assert.equal(SESSION_MODEL_CONFIG_PATH, "work.agents.session", "the session config path is the declared distinct path");
    },
  },

  // ═══════════ 141 task 00 — one effort vocabulary, and a high session default ═══════════
  // Scenario Outline: a level is read through the one vocabulary
  ...[
    ["low", "low"],
    ["medium", "medium"],
    ["high", "high"],
    ["xhigh", "xhigh"],
    ["extra-high", "xhigh"],
    ["max", "max"],
    ["Extra-High", null],
    ["x-high", null],
    ["ultra", null],
    ["", null],
  ].map(([given, answer]) => ({
    name: `141/00 normalizeEffort(${JSON.stringify(given)}) answers ${answer == null ? "a refusal" : answer}`,
    run: async () => {
      assert.equal(normalizeEffort(given), answer);
    },
  })),
  {
    name: "141/00 the vocabulary names six accepted spellings and a high default",
    run: async () => {
      assert.deepEqual([...EFFORT_SPELLINGS], ["low", "medium", "high", "xhigh", "extra-high", "max"]);
      assert.equal(DEFAULT_EFFORT, "high");
      assert.equal(normalizeEffort(undefined), null, "a non-string is a refusal");
      assert.equal(normalizeEffort(3), null, "a number is a refusal");
    },
  },
  // Scenario Outline: the session effort resolves from the flag, then the phase's config, then high
  ...[
    [undefined, undefined, "high", "default"],
    ["medium", undefined, "medium", "config"],
    ["extra-high", undefined, "xhigh", "config"],
    ["turbo", undefined, "high", "default"],
    ["medium", "extra-high", "xhigh", "--thinking"],
    [undefined, "low", "low", "--thinking"],
  ].map(([configured, thinking, effort, source]) => ({
    name: `141/00 session effort — configured ${configured ?? "unset"}, --thinking ${thinking ?? "absent"} → ${effort} (${source})`,
    run: async () => {
      const config = configured === undefined
        ? { work: { agents: {} } }
        : { work: { agents: { session: { effort: { build: configured } } } } };
      const resolved = resolveSessionLaunch(config, "build", thinking === undefined ? {} : { thinking });
      assert.equal(resolved.effort, effort);
      assert.equal(resolved.effortSource, source);
      assert.equal(Object.hasOwn(resolved, "model"), false, "the model half keeps its absence-is-silence rule");
    },
  })),

  // ═══════════ 143/02 task 00 — a choice is read by one grammar ═══════════
  // Scenario Outline: a --model value is read into its parts
  ...[
    ["opus", "refine", { model: "opus", modelFlag: "--model" }],
    ["opus", "verify", { model: "opus", modelFlag: "--model" }],
    ["sonnet:medium", "build", { model: "sonnet", modelFlag: "--model", effort: "medium", effortFlag: "--model" }],
    ["verify=fable", "verify", { model: "fable", modelFlag: "--model" }],
    ["verify=fable", "refine", undefined],
    ["verify=fable:high", "verify", { model: "fable", modelFlag: "--model", effort: "high", effortFlag: "--model" }],
    ["refine=:xhigh", "refine", { effort: "xhigh", effortFlag: "--model" }],
    ["refine=:extra-high", "refine", { effort: "xhigh", effortFlag: "--model" }],
    [":max", "build", { effort: "max", effortFlag: "--model" }],
    ["anthropic.claude-opus-v1:0", "refine", { model: "anthropic.claude-opus-v1:0", modelFlag: "--model" }],
    ["verify=anthropic.claude-opus-v1:0:high", "verify", { model: "anthropic.claude-opus-v1:0", modelFlag: "--model", effort: "high", effortFlag: "--model" }],
    ["opus:turbo", "refine", { model: "opus:turbo", modelFlag: "--model" }],
    ["verify=  :high", "verify", { effort: "high", effortFlag: "--model" }],
  ].map(([value, phase, choice]) => ({
    name: `143/02 task00 --model ${JSON.stringify(value)} → ${phase} ${choice === undefined ? "nothing chosen" : JSON.stringify(choice)}`,
    run: async () => {
      const answer = parseSessionChoices({ model: [value] });
      assert.equal(answer.refusal, undefined);
      assert.deepEqual(answer.choices[phase], choice);
    },
  })),
  // Scenario Outline: a --thinking value is read into an effort
  ...[
    ["high", "refine", { effort: "high", effortFlag: "--thinking" }],
    ["verify=max", "verify", { effort: "max", effortFlag: "--thinking" }],
    ["verify=max", "build", undefined],
    ["extra-high", "build", { effort: "xhigh", effortFlag: "--thinking" }],
  ].map(([value, phase, choice]) => ({
    name: `143/02 task00 --thinking ${JSON.stringify(value)} → ${phase} ${choice === undefined ? "nothing chosen" : JSON.stringify(choice)}`,
    run: async () => {
      assert.deepEqual(parseSessionChoices({ thinking: [value] }).choices[phase], choice);
    },
  })),
  // Scenario Outline: a phased value beats an unphased one, across both flags
  ...[
    [{ model: ["sonnet:high", "verify=fable"] },
      { model: "fable", modelFlag: "--model", effort: "high", effortFlag: "--model" },
      { model: "sonnet", modelFlag: "--model", effort: "high", effortFlag: "--model" }],
    [{ model: ["sonnet:high"], thinking: ["verify=max"] },
      { model: "sonnet", modelFlag: "--model", effort: "max", effortFlag: "--thinking" },
      { model: "sonnet", modelFlag: "--model", effort: "high", effortFlag: "--model" }],
    [{ model: ["verify=fable"], thinking: ["low"] },
      { model: "fable", modelFlag: "--model", effort: "low", effortFlag: "--thinking" },
      { effort: "low", effortFlag: "--thinking" }],
  ].map(([given, verify, refine]) => ({
    name: `143/02 task00 specificity — ${JSON.stringify(given)}`,
    run: async () => {
      const { choices } = parseSessionChoices(given);
      assert.deepEqual(choices.verify, verify);
      assert.deepEqual(choices.refine, refine);
    },
  })),
  // Scenario Outline: a value it cannot read is refused with a code
  ...[
    [{ model: ["continue=opus"] }, SESSION_CHOICE_UNKNOWN_PHASE, ["continue", "refine", "build", "verify", "code-review"]],
    [{ thinking: ["Refine=high"] }, SESSION_CHOICE_UNKNOWN_PHASE, ["Refine", "refine", "build", "verify"]],
    [{ model: ["refine=:turbo"] }, THINKING_UNKNOWN_LEVEL, ["turbo", ...EFFORT_SPELLINGS]],
    [{ thinking: ["verify=ultra"] }, THINKING_UNKNOWN_LEVEL, ["ultra", ...EFFORT_SPELLINGS]],
    [{ model: [""] }, SESSION_CHOICE_EMPTY, ['""']],
    [{ model: ["verify="] }, SESSION_CHOICE_EMPTY, ["verify="]],
    // A blank model is no model (review, 143/02): refused rather than dropped later to config.
    [{ model: ["verify=  "] }, SESSION_CHOICE_EMPTY, ["verify=  "]],
    [{ model: ["verify=fable", "verify=opus"] }, SESSION_CHOICE_CONFLICT, ["verify=fable", "verify=opus", "for verify"]],
    [{ model: ["verify=fable:high"], thinking: ["verify=max"] }, SESSION_CHOICE_CONFLICT, ["verify=fable:high", "verify=max", "for verify"]],
    [{ model: [":high"], thinking: ["high"] }, SESSION_CHOICE_CONFLICT, ['":high"', '"high"']],
    [{ thinking: ["high", "max"] }, SESSION_CHOICE_CONFLICT, ['"high"', '"max"']],
  ].map(([given, code, named]) => ({
    name: `143/02 task00 refused ${code} — ${JSON.stringify(given)}`,
    run: async () => {
      const answer = parseSessionChoices(given);
      assert.equal(answer.choices, undefined);
      assert.equal(answer.refusal.code, code);
      for (const part of named) assert.ok(answer.refusal.message.includes(part), `${answer.refusal.message} names ${part}`);
    },
  })),
  {
    name: "143/02 task00 no flags is no choice",
    run: async () => {
      assert.deepEqual(parseSessionChoices({}), { choices: {} });
      assert.deepEqual(parseSessionChoices(), { choices: {} });
    },
  },

  // ═══════════ 143/02 task 01 — each part resolves from flag, config, then default ═══════════
  ...[
    [undefined, undefined, undefined, undefined, undefined, "high", "default"],
    ["opus", "medium", undefined, "opus", "config", "medium", "config"],
    ["opus", "medium", { model: "fable", modelFlag: "--model" }, "fable", "--model", "medium", "config"],
    ["opus", "medium", { effort: "xhigh", effortFlag: "--model" }, "opus", "config", "xhigh", "--model"],
    ["opus", undefined, { effort: "max", effortFlag: "--thinking" }, "opus", "config", "max", "--thinking"],
    [undefined, undefined, { model: "fable", modelFlag: "--model", effort: "high", effortFlag: "--model" }, "fable", "--model", "high", "--model"],
    ["  ", "turbo", undefined, undefined, undefined, "high", "default"],
  ].map(([cfgModel, cfgEffort, choice, model, modelSource, effort, effortSource]) => ({
    name: `143/02 task01 verify — config ${cfgModel ?? "unset"}/${cfgEffort ?? "unset"}, choice ${choice ? JSON.stringify(choice) : "absent"} → ${model ?? "none"} (${modelSource ?? "absent"}) at ${effort} (${effortSource})`,
    run: async () => {
      const session = {
        ...(cfgModel === undefined ? {} : { models: { verify: cfgModel } }),
        ...(cfgEffort === undefined ? {} : { effort: { verify: cfgEffort } }),
      };
      const resolved = resolveSessionLaunch({ work: { agents: { session } } }, "verify", choice === undefined ? {} : { choice });
      assert.equal(resolved.model, model);
      assert.equal(resolved.modelSource, modelSource);
      assert.equal(Object.hasOwn(resolved, "modelSource"), model !== undefined, "modelSource is present exactly when a model resolves");
      assert.equal(resolved.effort, effort);
      assert.equal(resolved.effortSource, effortSource);
    },
  })),
  {
    name: "143/02 task01 the 141 option still means an unphased --thinking",
    run: async () => {
      const config = { work: { agents: { session: { effort: { build: "medium" } } } } };
      assert.deepEqual(resolveSessionLaunch(config, "build", { thinking: "extra-high" }), { effort: "xhigh", effortSource: "--thinking" });
    },
  },
  // ═══════════ 143/03 — the table every phase resolves into, and the line the loop narrates ═══════════
  {
    name: "143/03 resolveSessionTable resolves all three phases once, with nulls where no model resolves",
    run: async () => {
      const { choices } = parseSessionChoices({ model: ["refine=opus:xhigh", "verify=fable"], thinking: ["verify=high"] });
      const table = resolveSessionTable({ work: { agents: { session: { effort: { build: "high" } } } } }, choices);
      assert.deepEqual(table, {
        refine: { model: "opus", modelSource: "--model", effort: "xhigh", effortSource: "--model" },
        build: { model: null, modelSource: null, effort: "high", effortSource: "config" },
        verify: { model: "fable", modelSource: "--model", effort: "high", effortSource: "--thinking" },
      });
      assert.equal(sessionTableLine(table), "Sessions: refine opus (--model) at xhigh (--model); build default model at high (config); verify fable (--model) at high (--thinking).");
      assert.deepEqual(resolveSessionTable(undefined).refine, { model: null, modelSource: null, effort: "high", effortSource: "default" });
    },
  },
  {
    name: "143/02 task01 the role map does not leak into the session",
    run: async () => {
      const config = { work: { agents: { models: { "aof-developer": "haiku" } } } };
      const resolved = resolveSessionLaunch(config, "build", { choice: { effort: "low", effortFlag: "--thinking" } });
      assert.equal(Object.hasOwn(resolved, "model"), false);
      assert.equal(Object.hasOwn(resolved, "modelSource"), false);
    },
  },
  // ═══════════ 222/00 — the code-review phase in the flag grammar and the start line (ADR-001) ═══════════
  {
    name: "222/00 task02 E7 + E8 · code-review=MODEL[:EFFORT] reaches code review alone; an unqualified --model never does",
    run: async () => {
      assert.deepEqual(parseSessionChoices({ model: ["code-review=opus:high"] }).choices, { review: { model: "opus", modelFlag: "--model", effort: "high", effortFlag: "--model" } });
      const unqualified = parseSessionChoices({ model: ["opus"], thinking: ["xhigh"] });
      assert.equal(unqualified.refusal, undefined);
      assert.deepEqual(Object.keys(parseSessionChoices({ model: ["opus:high"] }).choices), ["refine", "build", "verify"], "refine, build and verify, and never code review");
      assert.deepEqual(parseSessionChoices({ model: ["opus:high", "code-review=sonnet"] }).choices.review, { model: "sonnet", modelFlag: "--model" }, "an unphased effort does not fill code review's part either");
      assert.deepEqual(parseSessionChoices({ thinking: ["code-review=extra-high"] }).choices, { review: { effort: "xhigh", effortFlag: "--thinking" } });
      const twice = parseSessionChoices({ model: ["code-review=opus", "code-review=sonnet"] });
      assert.equal(twice.refusal.code, SESSION_CHOICE_CONFLICT);
      assert.match(twice.refusal.message, /for code-review\./u, "a refusal speaks the operator's word");
      const review = parseSessionChoices({ model: ["review=opus"] });
      assert.equal(review.refusal.code, SESSION_CHOICE_UNKNOWN_PHASE, "review alone is ambiguous, so it is not a phase word");
      assert.match(review.refusal.message, /refine, build, verify, code-review/u);
    },
  },
  {
    name: "222/00 task02 outline · the start line says whether code review is on: from settings | from the flag | off, and how to turn it on",
    run: async () => {
      const table = { review: { runtime: "claude", model: "opus", modelSource: "--model", effort: "high", effortSource: "--model" } };
      assert.equal(codeReviewLine({ on: true, source: "settings" }, table), `Code review: on (${CODE_REVIEW_CONFIG_PATH}) — claude opus at high.`);
      assert.equal(codeReviewLine({ on: true, source: "flag" }, table), "Code review: on for this run (--model code-review=…) — claude opus at high.");
      assert.equal(codeReviewLine(null, {}), `Code review: off — turn it on in settings with ${CODE_REVIEW_CONFIG_PATH}, or for one run with --model code-review=<model>[:<effort>].`);
      assert.equal(codeReviewLine({ on: false, source: "default" }, {}), codeReviewLine(null, {}));
      assert.match(codeReviewLine({ on: false, source: "flag" }, {}), /^Code review: off for this run \(--no-code-review\)/u);
      assert.equal(codeReviewLine({ on: true, source: "settings" }, { review: { model: null, effort: "medium" } }), `Code review: on (${CODE_REVIEW_CONFIG_PATH}) — default model at medium.`);
      const sessions = resolveSessionTable({}, {});
      assert.equal(sessionTableLine(sessions), "Sessions: refine default model at high (default); build default model at high (default); verify default model at high (default).", "a plan without code review keeps its three rows");
      assert.match(sessionTableLine({ ...sessions, review: table.review }), /; code-review opus \(--model\) at high \(--model\)\.$/u);
      assert.deepEqual(configuredCodeReview({ work: { agents: { codeReview: {} } } }), {});
      assert.equal(configuredCodeReview({ work: { agents: {} } }), undefined);
    },
  },
  // ═══════════ 247 — the sign-in reaches the session, and a parent session's identity does not ═══════════
  {
    name: "247 task00 R1 E1 [outline] the sign-in and the provider choice reach a board conversation and a model call (4 rows)",
    run: () => {
      for (const key of ["CLAUDE_CODE_OAUTH_TOKEN", "CLAUDE_CODE_USE_BEDROCK", "CLAUDE_CODE_USE_VERTEX", "CLAUDE_CODE_USE_FOUNDRY"]) {
        const env = { PATH: "/bin", [key]: "given", CLAUDECODE: "1" };
        assert.equal(isSessionAttachmentKey(key), false, `${key} is a sign-in choice, not an attachment`);
        assert.deepEqual(conversationEnvironment(env), { PATH: "/bin", [key]: "given" }, `${key}: board conversation`);
        assert.equal(modelAskEnvironment(env)[key], "given", `${key}: model call`);
      }
    },
  },
  {
    name: "247 task00 R2 E2, E3 · a parent session's identity, a near-miss name and an unknown CLAUDE_CODE_ name are still removed",
    run: () => {
      for (const key of [
        "CLAUDECODE", "CLAUDE_PID", "CLAUDE_CODE_SESSION_ID", "CLAUDE_CODE_CHILD_SESSION", "CLAUDE_CODE_ENTRYPOINT",
        "CLAUDE_CODE_MESSAGING_SOCKET", "CLAUDE_CODE_MESSAGING_TOKEN", "CLAUDE_CODE_SSE_PORT", "CLAUDE_CODE_EFFORT_LEVEL",
        "CLAUDE_CODE_OAUTH_TOKEN_FILE_DESCRIPTOR", "CLAUDE_CODE_USE_BEDROCK_X", "CLAUDE_CODE_SOMETHING_NEW",
      ]) assert.equal(isSessionAttachmentKey(key), true, `${key} is removed`);
    },
  },
];
