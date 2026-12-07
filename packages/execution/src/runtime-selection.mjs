import { EXECUTION_RUNTIMES, resolveLoopRuntime, loopRuntimeSettingFromConfig, loopPhaseRuntimesSettingFromConfig, executionForPhase, parseRuntimeChoices } from "@aof/contracts/loop-bounds";
import { EFFORT_LEVELS, SESSION_PHASES, normalizeEffort, resolveSessionLaunch } from "./session-model.mjs";

const own = (object, key) => Object.prototype.hasOwnProperty.call(object ?? {}, key);
const object = value => value !== null && typeof value === "object" && !Array.isArray(value);
const named = value => typeof value === "string" && value.trim().length > 0;
export const EXECUTION_PROFILES = Object.freeze({
  claude: Object.freeze({ transport: "pty", profile: "claude-pty-v1", profileVersion: 1 }),
  codex: Object.freeze({ transport: "app-server-stdio", profile: "codex-app-server-v1", profileVersion: 1 }),
});

function fail(code, path, source, detail) {
  const error = new Error(`${path} (${source}): ${detail}`);
  Object.assign(error, { code, path, source });
  throw error;
}
function closed(value, keys, path, source = "project") {
  if (!object(value)) fail("invalid-runtime-settings", path, source, "must be an object");
  for (const key of Object.keys(value)) {
    if (!keys.includes(key)) fail("invalid-runtime-settings", `${path}.${key}`, source, "unknown setting");
  }
}

// A missing advisor leaves all model routing as configured by the project. An explicit runtime
// wins; otherwise the model's own family or catalogue entry names it (`runtimeForModel`), and an
// opaque id no catalogue contradicts stays the Codex one-shot it was before a runtime was named.
export function refinementAdvisor(config, { capabilities = {} } = {}) {
  const setting = config?.work?.agents?.advisor;
  if (setting === undefined) return null;
  const key = "work.agents.advisor";
  closed(setting, ["runtime", "model", "effort"], key);
  if (setting.runtime !== undefined && !EXECUTION_RUNTIMES.includes(setting.runtime)) fail("invalid-runtime-settings", key, "project", "expected runtime claude or codex");
  if (!named(setting.model)) fail("invalid-runtime-settings", key, "project", "expected a non-empty model id");
  if (setting.effort !== undefined && !["low", "medium", "high", "xhigh"].includes(setting.effort)) {
    fail("invalid-runtime-settings", key, "project", "expected effort low, medium, high or xhigh");
  }
  const model = setting.model.trim();
  const runtime = setting.runtime ?? runtimeForModel(model, capabilities, { allowUnproven: true, path: key, source: "project" });
  return { runtime, model, effort: setting.effort ?? "high" };
}

// ── THE NATIVE ADVISOR PAIR (221/ADR-002) ──
//
// A driven Claude session can start with `--advisor <model>`. Claude Code silently drops an advisor
// that ranks below the session's own model, so the loop checks the pair before it spawns and refuses
// one it cannot show to be accepted. The table is Claude Code's published eligibility table (read
// 2026-12-06, https://code.claude.com/docs/en/advisor): an advisor must rank at or above the session
// model, an equal model is accepted, and a model outside the table is never guessed at.
//
// The four aliases resolve to a family's built-in default, which advances with Claude Code. These
// are what Claude Code 2.1.336 answered when each was run on 2026-12-06 (the `modelUsage` of a
// no-tools print call). Name a full model id to pin a pair against a later or earlier default.
const CLAUDE_ALIAS_DEFAULTS = Object.freeze({ fable: "claude-fable-5-2", opus: "claude-opus-5-5", sonnet: "claude-sonnet-5-5", haiku: "claude-haiku-5-5" });
const ver = (major, minor = 0) => major * 100 + minor;
const span = (family, lo, hi = lo) => ({ family, lo, hi });
const atLeast = (family, lo = 0) => span(family, lo, Infinity);
const HAIKU_5_5 = span("haiku", ver(5, 5));
const ADVISOR_TABLE = Object.freeze([
  [span("haiku", ver(4, 5)), [atLeast("fable"), atLeast("opus"), atLeast("sonnet"), HAIKU_5_5]],
  [span("sonnet", ver(4, 6)), [atLeast("fable"), atLeast("opus"), atLeast("sonnet"), HAIKU_5_5]],
  [span("opus", ver(4, 6)), [atLeast("fable"), atLeast("opus"), atLeast("sonnet", ver(5)), HAIKU_5_5]],
  [span("sonnet", ver(5)), [atLeast("fable"), atLeast("opus", ver(4, 7)), atLeast("sonnet", ver(5)), HAIKU_5_5]],
  [HAIKU_5_5, [atLeast("fable"), atLeast("opus", ver(4, 7)), atLeast("sonnet", ver(5)), HAIKU_5_5]],
  [span("opus", ver(4, 7), ver(4, 8)), [atLeast("fable"), atLeast("opus", ver(4, 7)), span("sonnet", ver(5, 5))]],
  [span("sonnet", ver(5, 5)), [atLeast("fable"), atLeast("opus", ver(5)), span("sonnet", ver(5, 5))]],
  [span("opus", ver(5), ver(5, 5)), [atLeast("fable"), atLeast("opus", ver(5))]],
  [span("fable", ver(5)), [span("fable", ver(5), ver(5, 2))]],
  [span("fable", ver(5, 1)), [span("fable", ver(5, 1), ver(5, 2))]],
  [span("fable", ver(5, 2)), [span("fable", ver(5, 2))]],
]);

// The family and version a Claude model name stands for, or null when it cannot be told.
function claudeIdentity(name) {
  if (!named(name)) return null;
  const bare = name.trim().replace(/\[1m\]$/u, "");
  const id = CLAUDE_ALIAS_DEFAULTS[bare] ?? bare;
  const found = /^claude-(fable|opus|sonnet|haiku)-(\d+)(?:-(\d{1,2}))?(?:-\d{8})?$/u.exec(id);
  return found == null ? null : { id, family: found[1], version: ver(Number(found[2]), Number(found[3] ?? 0)) };
}
const within = (identity, range) => identity.family === range.family && identity.version >= range.lo && identity.version <= range.hi;

// nativeAdvisorFor(config, { phase, autonomous, model }) -> `{ model }` to attach as `--advisor`, or null.
// Only an autonomous refine or continue on a Claude session whose configured advisor is a Claude model
// attaches one; every other launch, and every other pairing, returns null. A pair the table does not
// accept, or one whose models cannot be identified, is refused here, before any session is spawned.
export function nativeAdvisorFor(config, { phase, autonomous, model } = {}) {
  if (autonomous !== true || !["refine", "continue"].includes(phase)) return null;
  const advisor = refinementAdvisor(config);
  if (advisor?.runtime !== "claude") return null;
  const refuse = detail => fail("advisor-ineligible", "work.agents.advisor", "project", detail);
  const settable = `set work.agents.session.models.${phase} (or pass --model) to a Claude model this check can identify, such as claude-opus-4-8`;
  if (!named(model)) refuse(`the ${phase} session has no explicit model, so its default cannot be matched to the native advisor eligibility table; ${settable}`);
  const parent = claudeIdentity(model);
  if (parent == null) refuse(`the ${phase} session model "${model}" is not a Claude model this check can identify; ${settable}`);
  const chosen = claudeIdentity(advisor.model);
  if (chosen == null) refuse(`the advisor model "${advisor.model}" is not a Claude model this check can identify as a supported advisor; name an alias (fable, opus, sonnet) or a full id such as claude-sonnet-5-5`);
  const row = ADVISOR_TABLE.find(([main]) => within(parent, main));
  if (row == null) refuse(`the ${phase} session model ${model} (${parent.id}) is outside the models Claude Code lets use an advisor`);
  if (!row[1].some(range => within(chosen, range))) {
    refuse(`the ${phase} session model ${model} (${parent.id}) cannot use the advisor ${advisor.model} (${chosen.id}): an advisor must rank at or above the session's model, and Claude Code would drop this one silently`);
  }
  return { model: advisor.model };
}

export function validateRuntimeSettings(config, { roles = null } = {}) {
  const agents = config?.work?.agents;
  if (own(agents, "session")) {
    closed(agents.session, ["models", "effort"], "work.agents.session");
    for (const [part, map] of Object.entries(agents.session)) {
      closed(map, SESSION_PHASES, `work.agents.session.${part}`);
      for (const [phase, value] of Object.entries(map)) {
        if (!named(value)) fail("invalid-runtime-settings", `work.agents.session.${part}.${phase}`, "project", "must be a non-empty string");
      }
    }
  }
  const configuredRuntime = loopRuntimeSettingFromConfig({ config });
  if (configuredRuntime.present && resolveLoopRuntime(configuredRuntime.value) === null) {
    fail("unsupported-runtime", "work.loop.runtime", "project", "expected claude or codex");
  }
  const phaseRuntimes = loopPhaseRuntimesSettingFromConfig({ config });
  if (phaseRuntimes.present) {
    closed(phaseRuntimes.value, SESSION_PHASES, "work.loop.runtimes");
    for (const [phase, runtime] of Object.entries(phaseRuntimes.value)) {
      if (!EXECUTION_RUNTIMES.includes(runtime)) fail("unsupported-runtime", `work.loop.runtimes.${phase}`, "project", "expected claude or codex");
    }
  }
  if (!own(agents, "runtimes")) return;
  const root = "work.agents.runtimes";
  closed(agents.runtimes, EXECUTION_RUNTIMES, root);
  for (const [runtime, settings] of Object.entries(agents.runtimes)) {
    const base = `${root}.${runtime}`;
    closed(settings, ["session", "models", "effort"], base);
    if (own(settings, "session")) {
      closed(settings.session, ["models", "effort"], `${base}.session`);
      for (const [part, map] of Object.entries(settings.session)) {
        closed(map, SESSION_PHASES, `${base}.session.${part}`);
        for (const [phase, value] of Object.entries(map)) {
          if (!named(value)) fail("invalid-runtime-settings", `${base}.session.${part}.${phase}`, "project", "must be a non-empty string");
        }
      }
    }
    for (const part of ["models", "effort"]) {
      if (!own(settings, part)) continue;
      if (!object(settings[part])) fail("invalid-runtime-settings", `${base}.${part}`, "project", "must be a role map");
      for (const [role, value] of Object.entries(settings[part])) {
        if (roles !== null && !roles.includes(role)) fail("invalid-runtime-settings", `${base}.${part}.${role}`, "project", "unknown AOF role");
        if (!named(value)) fail("invalid-runtime-settings", `${base}.${part}.${role}`, "project", "must be a non-empty string");
      }
    }
  }
}

export { parseRuntimeChoices };

// Model ownership selects the transport; native capabilities still decide whether
// that exact model/effort can launch. Unknown names require catalogue discovery.
// A Claude alias or id, known without any capability catalogue. The loop's door asks this before
// any read, to keep Claude's effort vocabulary strict when no model could route to Codex.
export const claudeModelFamily = (model) => /^(?:sonnet|opus|haiku|fable)(?:\[1m\])?$|^opusplan$|^claude-|(?:^|[.:/])(?:anthropic\.)?claude[-.]/.test(model);

export function runtimeForModel(model, capabilities = {}, { allowUnproven = false, path = "--model", source = "flag" } = {}) {
  const matches = EXECUTION_RUNTIMES.filter(runtime => Array.isArray(capabilities[runtime]?.models) && capabilities[runtime].models.some(entry => entry?.id === model || entry?.model === model));
  const family = claudeModelFamily(model) ? "claude"
    : /^(?:gpt-|o\d+(?:-|$))/.test(model) ? "codex" : null;
  const owners = [...new Set([...matches, ...(family == null ? [] : [family])])];
  if (owners.length > 1) fail("ambiguous-model", path, source, "model is advertised by more than one assistant; choose a unique model id");
  if (owners.length === 1) return owners[0];
  if (allowUnproven && capabilities.codex?.models === undefined) return "codex";
  fail("unsupported-model", path, source, "model is not recognized by an assistant; choose an advertised model id");
}

export function resolvePhaseRuntimes(config, flagged, { choices = {}, capabilities = {}, allowUnproven = false } = {}) {
  validateRuntimeSettings(config);
  const flags = parseRuntimeChoices(flagged);
  const configured = loopRuntimeSettingFromConfig({ config });
  const phaseRuntimes = loopPhaseRuntimesSettingFromConfig({ config }).value;
  return Object.fromEntries(SESSION_PHASES.map(phase => {
    const model = choices[phase]?.model ?? config?.work?.agents?.session?.models?.[phase];
    if (flags[phase] === undefined && flags.default === undefined && named(model)) return [phase, {
      runtime: runtimeForModel(model, capabilities, { allowUnproven, path: choices[phase]?.modelFlag ?? `work.agents.session.models.${phase}`, source: choices[phase]?.model ? "flag" : "project" }), source: "model",
    }];
    return [phase, {
      runtime: flags[phase] ?? flags.default ?? phaseRuntimes?.[phase] ?? configured.value ?? "claude",
      source: flags[phase] !== undefined || flags.default !== undefined ? "flag" : phaseRuntimes?.[phase] !== undefined || configured.present ? "project" : "default",
    }];
  }));
}

export function resolveExecution(config, { runtime: flagged, choices = {}, capabilities = {}, roles = null, allowUnproven = false, singleRuntime = false } = {}) {
  validateRuntimeSettings(config, { roles });
  closed(choices, SESSION_PHASES, "choices", "flag");
  if (!singleRuntime) {
    const selected = resolvePhaseRuntimes(config, flagged, { choices, capabilities, allowUnproven });
    // Neutral phase settings work for either provider. Keep their provenance, and
    // keep another provider's choices out of each native validation envelope.
    if (flagged === undefined) choices = Object.fromEntries(SESSION_PHASES.map(phase => [phase, {
      ...Object.fromEntries(["model", "effort"].flatMap(part => {
        const value = config?.work?.agents?.session?.[part === "model" ? "models" : "effort"]?.[phase];
        return named(value) ? [[part, value], [`${part}Flag`, `work.agents.session.${part === "model" ? "models" : "effort"}.${phase}`]] : [];
      })), ...choices[phase],
    }]));
    const nativeConfig = runtime => ({ ...config, work: { ...config?.work, agents: { ...config?.work?.agents,
      session: Object.fromEntries(["models", "effort"].map(part => [part, Object.fromEntries(Object.entries(config?.work?.agents?.session?.[part] ?? {}).filter(([phase]) => selected[phase]?.runtime === runtime))])),
    } } });
    if (new Set(Object.values(selected).map(value => value.runtime)).size > 1) {
      const phaseExecutions = {};
      for (const phase of SESSION_PHASES) {
        const selection = selected[phase];
        const phaseChoices = Object.fromEntries(Object.entries(choices).filter(([key]) => selected[key]?.runtime === selection.runtime));
        // The native record keeps all of its runtime's settings, never another provider's aliases.
        phaseExecutions[phase] = resolveExecution(nativeConfig(selection.runtime), { runtime: selection.runtime, choices: phaseChoices, capabilities, roles, allowUnproven, singleRuntime: true });
        phaseExecutions[phase].runtimeSource = selection.source;
      }
      const diagnostics = SESSION_PHASES.flatMap(phase => (phaseExecutions[phase].diagnostics ?? []).map(entry => ({ ...entry, phase })));
      return { version: 2, runtime: "mixed", runtimeSource: "phase-map",
        phases: Object.fromEntries(SESSION_PHASES.map(phase => [phase, { ...phaseExecutions[phase].phases[phase], runtime: selected[phase].runtime }])),
        phaseExecutions, ...(diagnostics.length ? { unproven: true, diagnostics } : {}) };
    }
    // Phase-only flags/config can also resolve to one runtime; retain the v1 wire format.
    const choice = selected.continue;
    const resolved = resolveExecution(nativeConfig(choice.runtime), { runtime: choice.runtime, choices, capabilities, roles, allowUnproven, singleRuntime: true });
    resolved.runtimeSource = choice.source;
    return resolved;
  }
  for (const [phase, choice] of Object.entries(choices)) {
    closed(choice, ["model", "modelFlag", "effort", "effortFlag"], `choices.${phase}`, "flag");
    for (const part of ["model", "effort"]) if (own(choice, part) && !named(choice[part])) fail(`unsupported-${part}`, choice[`${part}Flag`] ?? `choices.${phase}.${part}`, "flag", "must be a non-empty choice");
  }
  const configuredRuntime = loopRuntimeSettingFromConfig({ config });
  const project = configuredRuntime.value;
  const runtime = resolveLoopRuntime(flagged === undefined ? project : flagged);
  const runtimeSource = flagged !== undefined ? "flag" : configuredRuntime.present ? "project" : "default";
  if (runtime === null) fail("unsupported-runtime", flagged !== undefined ? "--runtime" : "work.loop.runtime", runtimeSource, "expected claude or codex");
  const agents = config?.work?.agents ?? {};
  const scoped = agents.runtimes?.[runtime] ?? {};
  const legacy = runtime === "claude" ? agents.session ?? {} : {};
  const session = Object.fromEntries(["models", "effort"].map(part => [part, { ...(legacy[part] ?? {}), ...(scoped.session?.[part] ?? {}) }]));
  const catalog = capabilities[runtime]?.models;
  if (catalog !== undefined && (!Array.isArray(catalog) || catalog.some(model => !object(model) || !named(model.id) || !named(model.model) || !Array.isArray(model.supportedReasoningEfforts) || model.supportedReasoningEfforts.some(value => !named(typeof value === "string" ? value : value?.reasoningEffort))))) {
    fail("invalid-runtime-capabilities", `execution.${runtime}.models`, "native", "malformed native model catalog");
  }
  const proven = Array.isArray(catalog) && catalog.length > 0;
  const unprovenEfforts = runtime === "codex" && !proven && allowUnproven
    ? [...Object.values(session.effort ?? {}), ...Object.values(scoped.effort ?? {}), ...Object.values(choices).map(choice => choice.effort)].filter(named) : [];
  const levels = [...new Set([...EFFORT_LEVELS, ...unprovenEfforts, ...(catalog ?? []).flatMap(model => model.supportedReasoningEfforts?.map(value => typeof value === "string" ? value : value.reasoningEffort) ?? [])])];
  const diagnostics = [];
  if (runtime === "codex" && !proven) {
    if (!allowUnproven) fail("runtime-capabilities-unavailable", "execution.codex.models", runtimeSource, "native model capabilities are required before launch");
    diagnostics.push({ code: "runtime-capabilities-unavailable", path: "execution.codex.models", source: runtimeSource, message: "Native model capabilities are unproven; no launch compatibility is claimed." });
  }
  function compatible(entry, modelPath, effortPath) {
    const rawEffort = entry.effort;
    if (rawEffort !== null) {
      const canonical = normalizeEffort(rawEffort, { levels });
      if (canonical === null) fail("unsupported-effort", effortPath, entry.effortSource, `unsupported effort ${rawEffort}`);
      entry.effort = canonical;
    }
    if (!proven) return entry;
    const defaults = catalog.filter(value => value.isDefault === true);
    if (entry.model === null && defaults.length > 1) fail("invalid-runtime-capabilities", modelPath, "native", "native default model is ambiguous");
    const model = entry.model === null ? defaults[0] : catalog.find(value => value.id === entry.model || value.model === entry.model);
    if (!model) fail("unsupported-model", modelPath, entry.modelSource ?? "runtime-default", "model is not advertised by the selected runtime");
    const supported = model.supportedReasoningEfforts?.map(value => typeof value === "string" ? value : value.reasoningEffort) ?? [];
    if (entry.effort !== null && !supported.includes(entry.effort)) fail("unsupported-effort", effortPath, entry.effortSource, `effort is not advertised for ${model.model}`);
    if (entry.model === null) entry.modelSource = "runtime-default";
    entry.model = model.model;
    return entry;
  }
  const phases = Object.fromEntries(SESSION_PHASES.map(phase => {
    const entry = resolveSessionLaunch({ work: { agents: { session } } }, phase, { choice: choices[phase], effortLevels: levels });
    const modelPath = own(scoped.session?.models, phase) ? `work.agents.runtimes.${runtime}.session.models.${phase}` : `work.agents.session.models.${phase}`;
    const effortPath = own(scoped.session?.effort, phase) ? `work.agents.runtimes.${runtime}.session.effort.${phase}` : `work.agents.session.effort.${phase}`;
    if (entry.modelSource === "config") entry.modelSource = modelPath;
    if (entry.effortSource === "config") entry.effortSource = effortPath;
    // A scoped value must never disappear into the legacy resolver's tolerant fallback.
    const raw = choices[phase]?.effort ?? session.effort?.[phase];
    if (raw !== undefined && (choices[phase]?.effort !== undefined || own(scoped.session?.effort, phase)) && normalizeEffort(raw, { levels }) === null) {
      fail("unsupported-effort", choices[phase]?.effortFlag ?? effortPath, choices[phase]?.effortFlag ?? effortPath, `unsupported effort ${raw}`);
    }
    return [phase, compatible({ model: entry.model ?? null, modelSource: entry.modelSource ?? null, effort: entry.effort, effortSource: entry.effortSource }, choices[phase]?.modelFlag ?? modelPath, choices[phase]?.effortFlag ?? effortPath)];
  }));
  const legacyRoles = runtime === "claude" ? agents : {};
  const roleModels = { ...(legacyRoles.models ?? {}), ...(scoped.models ?? {}) };
  const roleEffort = { ...(legacyRoles.effort ?? {}), ...(scoped.effort ?? {}) };
  const roleKeys = [...new Set([...(roles ?? []), ...Object.keys(roleModels), ...Object.keys(roleEffort)])];
  const resolvedRoles = Object.fromEntries(roleKeys.map(role => {
    const modelPath = own(scoped.models, role) ? `work.agents.runtimes.${runtime}.models.${role}` : `work.agents.models.${role}`;
    const effortPath = own(scoped.effort, role) ? `work.agents.runtimes.${runtime}.effort.${role}` : `work.agents.effort.${role}`;
    const entry = { model: roleModels[role] ?? null, modelSource: roleModels[role] ? modelPath : "inherit-session", effort: roleEffort[role] ?? null, effortSource: roleEffort[role] ? effortPath : "inherit-session" };
    // Check inheritance against every resolved phase rather than guessing one phase.
    if (entry.model !== null || entry.effort !== null) {
      for (const phase of Object.values(phases)) {
        const checked = compatible({ ...entry, model: entry.model ?? phase.model, effort: entry.effort ?? phase.effort }, modelPath, effortPath);
        if (entry.model !== null) entry.model = checked.model;
      }
      if (entry.effort !== null) entry.effort = normalizeEffort(entry.effort, { levels });
    }
    return [role, entry];
  }));
  return { version: 1, runtime, runtimeSource, ...EXECUTION_PROFILES[runtime], phases, roles: resolvedRoles,
    ...(diagnostics.length ? { unproven: true, diagnostics } : {}) };
}

export function inspectExecution(config, options = {}) {
  try { return { execution: resolveExecution(config, { ...options, allowUnproven: true }), diagnostics: [] }; }
  catch (error) { return { execution: null, diagnostics: [{ code: error.code, path: error.path, source: error.source, message: error.message }] }; }
}

export function validateExecutionEnvelope(value) {
  const invalid = (path, message) => fail("invalid-record", `execution.${path}`, "recorded", message);
  if (!object(value)) invalid("", "must be a versioned execution envelope");
  if (value.version === 2) {
    const keys = ["version", "runtime", "runtimeSource", "phases", "phaseExecutions"];
    if (Object.keys(value).length !== keys.length || keys.some(key => !own(value, key)) || value.runtime !== "mixed" || value.runtimeSource !== "phase-map") invalid("", "invalid phase execution plan");
    for (const field of ["phases", "phaseExecutions"]) if (!object(value[field]) || Object.keys(value[field]).length !== SESSION_PHASES.length || SESSION_PHASES.some(phase => !own(value[field], phase))) invalid(field, "all three phases are required");
    for (const phase of SESSION_PHASES) {
      if (value.phaseExecutions[phase]?.version !== 1) invalid(`phaseExecutions.${phase}`, "a phase requires a native v1 envelope");
      const native = validateExecutionEnvelope(value.phaseExecutions[phase]);
      const expected = { ...native.phases[phase], runtime: native.runtime };
      const entry = value.phases[phase];
      if (!object(entry) || Object.keys(entry).length !== Object.keys(expected).length || Object.entries(expected).some(([key, item]) => entry[key] !== item)) invalid(`phases.${phase}`, "phase settings differ from their native envelope");
    }
    return structuredClone(value);
  }
  const keys = ["version", "runtime", "runtimeSource", "transport", "profile", "profileVersion", "phases", "roles"];
  if (Object.keys(value).some(key => !keys.includes(key)) || keys.some(key => !own(value, key))) invalid("", "missing or unknown envelope field");
  if (value.version !== 1 || !EXECUTION_RUNTIMES.includes(value.runtime)) invalid("version", "unknown execution version or runtime");
  const expected = EXECUTION_PROFILES[value.runtime];
  if (value.profile !== expected.profile || value.profileVersion !== expected.profileVersion || value.transport !== expected.transport) {
    fail("unsupported-profile", "execution.profile", "recorded", "unsupported runtime transport/profile");
  }
  if (!["flag", "project", "default", "model"].includes(value.runtimeSource)) invalid("runtimeSource", "unknown provenance");
  if (!object(value.phases) || Object.keys(value.phases).length !== SESSION_PHASES.length || SESSION_PHASES.some(phase => !own(value.phases, phase))) invalid("phases", "all three phases are required");
  if (!object(value.roles)) invalid("roles", "must be a role map");
  for (const [path, entry] of [...Object.entries(value.phases).map(([key, entry]) => [`phases.${key}`, entry]), ...Object.entries(value.roles).map(([key, entry]) => [`roles.${key}`, entry])]) {
    const role = path.startsWith("roles.");
    if (!object(entry) || Object.keys(entry).length !== 4 || !["model", "modelSource", "effort", "effortSource"].every(key => own(entry, key))) invalid(path, "invalid resolved entry");
    if (entry.model !== null && !named(entry.model)) invalid(`${path}.model`, "invalid model");
    if (!role && value.runtime === "codex" && entry.model === null) invalid(`${path}.model`, "Codex requires a resolved native model");
    if (entry.modelSource !== null && !named(entry.modelSource)) invalid(`${path}.modelSource`, "invalid provenance");
    if (entry.model !== null && entry.modelSource === null) invalid(`${path}.modelSource`, "a chosen model requires provenance");
    if (!(role && entry.effort === null) && !named(entry.effort)) invalid(`${path}.effort`, "invalid effort");
    if (!named(entry.effortSource)) invalid(`${path}.effortSource`, "invalid provenance");
  }
  return structuredClone(value);
}

export function resolveExecutionResume(record, { runtime, choices = {}, execution } = {}) {
  if (!own(record, "execution")) {
    if (Object.values(parseRuntimeChoices(runtime)).some(value => value !== "claude")) fail("execution-resume-conflict", "--runtime", "flag", "legacy records resume on Claude; start a fresh run to change runtime");
    for (const choice of Object.values(choices)) {
      if (named(choice.model) && runtimeForModel(choice.model, {}, { allowUnproven: true }) !== "claude") fail("execution-resume-conflict", choice.modelFlag ?? "--model", "flag", "legacy records resume on Claude; start a fresh run to change assistant");
    }
    if (execution !== undefined) fail("execution-resume-conflict", "execution", "flag", "legacy record has no execution envelope to replace");
    return null;
  }
  const pinned = validateExecutionEnvelope(record.execution);
  const runtimeFlags = parseRuntimeChoices(runtime);
  for (const phase of SESSION_PHASES) {
    const requested = runtimeFlags[phase] ?? runtimeFlags.default;
    if (requested !== undefined && requested !== executionForPhase(pinned, phase).runtime) fail("execution-resume-conflict", "--runtime", "flag", `${phase} runtime differs from the recorded choice`);
  }
  for (const [phase, choice] of Object.entries(choices)) {
    if (!SESSION_PHASES.includes(phase)) fail("execution-resume-conflict", `choices.${phase}`, "flag", "unknown phase");
    for (const part of ["model", "effort"]) {
      if (choice[part] !== undefined && choice[part] !== pinned.phases[phase][part]) fail("execution-resume-conflict", choice[`${part}Flag`] ?? `choices.${phase}.${part}`, "flag", "choice differs from the recorded value");
    }
  }
  if (execution !== undefined && JSON.stringify(validateExecutionEnvelope(execution)) !== JSON.stringify(pinned)) fail("execution-resume-conflict", "execution", "flag", "recorded envelope cannot be replaced on resume");
  return pinned;
}

// Recheck the recorded choices on the receiving machine; preserve their original provenance.
export function validateExecutionCapabilities(value, capabilities) {
  const pinned = validateExecutionEnvelope(value);
  if (pinned.version === 2) {
    for (const phase of SESSION_PHASES) {
      const native = executionForPhase(pinned, phase);
      validateExecutionCapabilities(native, capabilities?.[native.runtime]);
    }
    return pinned;
  }
  if (pinned.runtime === "codex" && (capabilities?.profile !== pinned.profile || capabilities?.profileVersion !== pinned.profileVersion)) fail("unsupported-profile", "execution.profile", "native", "worker does not support the recorded native profile");
  const choices = Object.fromEntries(Object.entries(pinned.phases).map(([phase, choice]) => [phase, { ...(choice.model == null ? {} : { model: choice.model }), effort: choice.effort }]));
  const config = { work: { agents: { runtimes: { [pinned.runtime]: {
    models: Object.fromEntries(Object.entries(pinned.roles).filter(([, choice]) => choice.model != null).map(([role, choice]) => [role, choice.model])),
    effort: Object.fromEntries(Object.entries(pinned.roles).filter(([, choice]) => choice.effort != null).map(([role, choice]) => [role, choice.effort])),
  } } } } };
  resolveExecution(config, { runtime: pinned.runtime, choices, capabilities: { [pinned.runtime]: capabilities } });
  return pinned;
}
