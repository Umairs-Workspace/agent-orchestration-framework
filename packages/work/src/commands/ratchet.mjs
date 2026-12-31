import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import { commandError } from "@aof/contracts/error";
import { GIT_UNAVAILABLE, readSnapshotCommit } from "../contract-snapshot.mjs";
import { idForm } from "../declared-id.mjs";
import { RECORD_DOC_BY_TYPE } from "../identity.mjs";
import { evaluateRatchet, RATCHET_CODES } from "../ratchet.mjs";

// Core supplies execution, resolution and shared transition services.
export function createRatchetCommand({ requireLocalCheckout, resolveItemExact, execFileAsync }) {
// work:ratchet — the impure observation edge around the pure contract-integrity
// engine (57/ADR-004, FF-5705). Git/history/filesystem reads live here and only
// here; work-ratchet.mjs receives completed observations as plain data.
//
// WHY IT IS REGISTERED — the comment that stood above this module's entry in `src/command-core.mjs`,
// moved here unedited (119/02, FF-11908: the registry cites, it does not explain).
//
//   milestone 57 / story 03 — work:ratchet, the contract-integrity counter. The
//   command is the git/tree observation edge; its engine is the pure leaf
//   src/work/ratchet.mjs and refuses when no record-defined base can be resolved.



async function defaultGitOutput(projectRoot, args) {
  const { stdout } = await execFileAsync("git", args, {
    cwd: projectRoot,
    encoding: "utf8",
    timeout: 15_000,
    windowsHide: true,
  });
  return stdout;
}

function repoPath(projectRoot, absolutePath) {
  return path.relative(projectRoot, absolutePath).split(path.sep).join("/");
}

// The ratchet reads the native record doc from the map's one home (168/ADR-002).
function recordName(item) {
  return RECORD_DOC_BY_TYPE[item.type] ?? null;
}

// The item's record doc as git names it, or null for a type that has none.
function recordPathOf(projectRoot, item) {
  const name = recordName(item);
  return name == null ? null : repoPath(projectRoot, path.join(item.dir, name));
}

function frontmatterStatus(text) {
  const match = /^---\s*\r?\n([\s\S]*?)\r?\n---/u.exec(String(text ?? ""));
  return /^status:\s*in-progress\s*$/mu.test(match?.[1] ?? "") ? "in-progress" : null;
}

// `./`: a path in a commit is read from the repository's root unless it says otherwise, and the project may be a
// folder inside the repository. Every other path here is already relative to the project.
async function gitFile(gitOutput, projectRoot, commit, file) {
  try {
    return await gitOutput(projectRoot, ["show", `${commit}:./${file}`]);
  } catch {
    return null;
  }
}

// BASE PRECEDENCE (228/ADR-001 §2): a supplied commit, then the story's pinned snapshot, then the
// first-parent history walk. The snapshot rung needs the item's ref; a caller that names none (a base
// read from history alone) skips it.
async function resolveRatchetBase({ projectRoot, recordPath, suppliedBase, itemRef }, { gitOutput = defaultGitOutput } = {}) {
  if (typeof suppliedBase === "string" && suppliedBase.trim() !== "") {
    try {
      const commit = (await gitOutput(projectRoot, ["rev-parse", "--verify", `${suppliedBase.trim()}^{commit}`])).trim();
      return commit === "" ? null : { commit, source: "supplied" };
    } catch {
      return null;
    }
  }

  const pinned = await readSnapshotCommit(gitOutput, projectRoot, itemRef);
  if (pinned != null) return { commit: pinned, source: "resolved", pinned: true };

  try {
    const shallow = (await gitOutput(projectRoot, ["rev-parse", "--is-shallow-repository"])).trim();
    if (shallow === "true") return null;
    const history = await gitOutput(projectRoot, ["rev-list", "--first-parent", "--reverse", "HEAD", "--", recordPath]);
    for (const commit of history.split(/\r?\n/u).map((value) => value.trim()).filter(Boolean)) {
      const record = await gitFile(gitOutput, projectRoot, commit, recordPath);
      if (frontmatterStatus(record) === "in-progress") return { commit, source: "resolved" };
    }
  } catch {
    // Unborn HEAD, absent record history and unavailable history are the same
    // defined refusal. In particular, there is no HEAD~1 fallback here.
    //
    // THE REFUSAL IS RETURNED HERE, not fallen through to. m42's silent-catch ratchet
    // reads a statement-empty body as a degrade path that says nothing, and it was
    // right to: falling through left the reason for the refusal indistinguishable from
    // reaching the end of the function normally. Nothing is swallowed — the caller
    // branches on this `null` and emits `ratchet-base-unresolved` with exit 1 and no
    // legs computed, which is the loud coded outcome ADR-004 specifies (`F-57-M-8`).
    return null;
  }
  return null;
}

// A base that cannot be read is refused, never taken for an empty one: against an empty contract nothing shrinks.
// A path the base does not hold is no failure; git lists nothing for it.
function unreadableBase(commit, error) {
  const text = String(error?.stderr ?? "").trim() || String(error?.message ?? error);
  return commandError(`Git could not read the contract base ${commit}, so the contract ratchet cannot run: ${text}`, GIT_UNAVAILABLE, 409);
}

async function treeFiles(gitOutput, projectRoot, commit, prefix, kind = []) {
  try {
    const output = await gitOutput(projectRoot, ["ls-tree", "-r", ...kind, "--name-only", "-z", commit, "--", prefix]);
    return output.split("\0").filter(Boolean);
  } catch (error) {
    throw unreadableBase(commit, error);
  }
}

// WHERE THE STORY STOOD AT THE BASE. A renumber or an insert renames the story's folder, or its milestone's, after
// the base was taken, and `stream.reindexed` moves the pin's name but not the tree inside it. So a folder is matched
// without its numbers, which are all a reindex changes. Null when the base holds no such folder, or more than one.
async function itemPathAtBase(gitOutput, projectRoot, commit, itemPath, workPath) {
  const unnumbered = (value) => value.split("/").map((segment) => segment.replace(/^\d+_/u, "")).join("/");
  const folders = await treeFiles(gitOutput, projectRoot, commit, `${workPath}/`, ["-d"]);
  if (folders.includes(itemPath)) return itemPath;
  const matches = folders.filter((folder) => unnumbered(folder) === unnumbered(itemPath));
  return matches.length === 1 ? matches[0] : null;
}

async function walkFiles(root, relative = "") {
  let entries;
  try {
    entries = await readdir(path.join(root, relative), { withFileTypes: true });
  } catch {
    return [];
  }
  const files = [];
  for (const entry of entries) {
    const child = path.join(relative, entry.name);
    if (entry.isDirectory()) files.push(...await walkFiles(root, child));
    else if (entry.isFile()) files.push(child);
  }
  return files;
}

async function readHeadText(projectRoot, file) {
  try {
    return await readFile(path.join(projectRoot, ...file.split("/")), "utf8");
  } catch {
    return null;
  }
}

async function featureTextsAtBase(gitOutput, projectRoot, commit, itemPath) {
  const taskPrefix = `${itemPath}/tasks`;
  const files = (await treeFiles(gitOutput, projectRoot, commit, taskPrefix)).filter((file) => file.endsWith(".feature"));
  const entries = await Promise.all(files.map(async (file) => {
    const text = await gitFile(gitOutput, projectRoot, commit, file);
    if (text == null) throw unreadableBase(commit, new Error(`${file} is in it and could not be read`));
    return [file.slice(itemPath.length + 1), text];
  }));
  return Object.fromEntries(entries);
}

// Every task feature under a folder, by its path in it. An item's own are under `tasks/`; a milestone's are its stories'.
async function featureTextsUnder(dir) {
  const files = (await walkFiles(dir)).filter((file) => file.endsWith(".feature"));
  return Object.fromEntries(await Promise.all(files.map(async (file) => [file.split(path.sep).join("/"), await readFile(path.join(dir, file), "utf8")])));
}

async function featureTextsAtHead(projectRoot, itemDir) {
  return Object.fromEntries(Object.entries(await featureTextsUnder(path.join(itemDir, "tasks"))).map(([file, text]) => [`tasks/${file}`, text]));
}

function isTestPath(file) {
  const normalized = `/${file.replaceAll("\\", "/")}`;
  return /\/(?:test|tests|__tests__)\//iu.test(normalized) || /\.(?:test|spec)\.[^/]+$/iu.test(normalized);
}

async function changedPaths(gitOutput, projectRoot, baseCommit) {
  const tracked = await gitOutput(projectRoot, ["diff", "--relative", "--name-only", "-z", baseCommit, "--"]);
  const untracked = await gitOutput(projectRoot, ["ls-files", "--others", "--exclude-standard", "-z"]);
  return [...new Set(`${tracked}${untracked}`.split("\0").filter(Boolean))];
}

// Citations are read from the artifact AS IT STOOD AT THE BASE COMMIT, never from
// head (ADR-004 section 5). The comment explaining a weakening is written WITH the
// weakening, so it exists only at head — reading base is what makes "the ratchet
// never reads the justification comment" structural rather than a promise.
// The fragment comes from 66's one home (`F-57-M-4`); the harvest shape around it is
// this milestone's own — unanchored, global, and admitting the bare form so that
// `evaluateRatchet` can REFUSE it, which is ADR-004 section 5's first qualifier.
const ADR_CITATION = new RegExp(`\\bm?(?:\\d+(?:/\\d+)?/)?${idForm("ADR").id}\\b`, "giu");

function adrIdsOnly(text) {
  return [...new Set([...String(text ?? "").matchAll(ADR_CITATION)].map((match) => match[0]))];
}

// The owning item is whichever ancestor supplied the register, named by the ref a
// citation has to carry to discharge against it. Built from the numbered segments
// between the work dir and that ancestor, so a milestone register is `57` and a
// story-level one is `57/03` — the `m?<itemRef>/<ID>` spelling, not a bare number.
function itemRefOf(workDir, dir) {
  const segments = path.relative(workDir, dir).split(path.sep)
    .map((segment) => /^(\d+)_/u.exec(segment)?.[1])
    .filter(Boolean);
  return segments.length === 0 ? null : segments.join("/");
}

async function baseArchitecture(gitOutput, projectRoot, baseCommit, itemDir, workDir) {
  let current = itemDir;
  const boundary = path.resolve(workDir);
  while (path.resolve(current).toLowerCase().startsWith(boundary.toLowerCase())) {
    const candidate = repoPath(projectRoot, path.join(current, "ARCHITECTURE.md"));
    const text = await gitFile(gitOutput, projectRoot, baseCommit, candidate);
    if (text != null) return { text, itemRef: itemRefOf(workDir, current) };
    if (path.resolve(current).toLowerCase() === boundary.toLowerCase()) break;
    current = path.dirname(current);
  }
  return { text: "", itemRef: null };
}

async function observeRatchet(workspace, item, resolvedBase, { gitOutput = defaultGitOutput } = {}) {
  const projectRoot = workspace.projectRoot;
  const itemPath = repoPath(projectRoot, item.dir);
  const found = await itemPathAtBase(gitOutput, projectRoot, resolvedBase.commit, itemPath, repoPath(projectRoot, workspace.workDir));
  // A pin is taken only when the story holds tasks, so one without the story's folder is not this story's contract.
  if (found == null && resolvedBase.pinned) return { storyMissing: true };
  const basePath = found ?? itemPath;
  const baseFeatures = await featureTextsAtBase(gitOutput, projectRoot, resolvedBase.commit, basePath);
  const headFeatures = await featureTextsAtHead(projectRoot, item.dir);
  const paths = (await changedPaths(gitOutput, projectRoot, resolvedBase.commit)).filter(isTestPath);
  const baseFiles = {};
  const headFiles = {};
  const citationsByPath = {};

  for (const file of paths) {
    const before = await gitFile(gitOutput, projectRoot, resolvedBase.commit, file);
    const after = await readHeadText(projectRoot, file);
    if (before != null) {
      baseFiles[file] = before;
      citationsByPath[file] = adrIdsOnly(before);
    }
    if (after != null) headFiles[file] = after;
  }
  for (const [file, text] of Object.entries(baseFeatures)) citationsByPath[file] = adrIdsOnly(text);

  const register = await baseArchitecture(gitOutput, projectRoot, resolvedBase.commit, path.join(projectRoot, basePath), workspace.workDir);
  return {
    baseCommit: resolvedBase.commit,
    baseSource: resolvedBase.source,
    base: { featureTexts: baseFeatures, files: baseFiles },
    head: { featureTexts: headFeatures, files: headFiles },
    baseArchitectureText: register.text,
    owningItemRef: register.itemRef,
    citationsByPath,
  };
}

const ratchetCommand = {
  id: "work:ratchet",
  input: {
    type: "object",
    properties: {
      ref: { type: "string" },
      base: { type: "string" },
    },
    required: ["ref"],
    additionalProperties: false,
  },

  async run(input, ctx) {
    const ref = typeof input.ref === "string" ? input.ref.trim() : "";
    if (ref === "") throw commandError("A work ref is required.", "missing-ref", 400);
    const resolvedItem = await resolveItemExact(ctx, ref);
    if (resolvedItem == null) throw commandError(`No work item matches "${ref}".`, "ref-not-found", 404);
    const item = requireLocalCheckout(resolvedItem, ref);
    const recordPath = recordPathOf(ctx.workspace.projectRoot, item);
    if (recordPath == null) throw commandError(`Work item "${ref}" has no ratchet record.`, "unsupported-work-type", 400);

    const gitOutput = ctx.gitOutput ?? defaultGitOutput;
    const resolvedBase = await resolveRatchetBase({
      projectRoot: ctx.workspace.projectRoot,
      recordPath,
      suppliedBase: input.base,
      itemRef: item.ref,
    }, { gitOutput });
    if (resolvedBase == null) return { ref: item.ref, ok: false, code: RATCHET_CODES.BASE_UNRESOLVED, base: null, legs: [] };

    const observation = ctx.observeRatchet
      ? await ctx.observeRatchet(ctx.workspace, item, resolvedBase)
      : await observeRatchet(ctx.workspace, item, resolvedBase, { gitOutput });
    if (observation.storyMissing) {
      return { ref: item.ref, ok: false, code: RATCHET_CODES.BASE_UNRESOLVED, why: `its pinned contract ${resolvedBase.commit} does not hold this story's folder`, base: null, legs: [] };
    }
    return { ref: item.ref, ...evaluateRatchet(observation) };
  },

  cli: {
    route: ["work", "ratchet"],
    spec: {
      usage: "aof work ratchet <ref> [--base <commit>] [--json]",
      flags: { base: { type: "string", description: "explicit base commit (recorded as supplied)" } },
    },
    argv(positionals, options) {
      if (!positionals[0]) {
        throw commandError("Usage: aof work ratchet <ref> [--base <commit>] [--json]", "invalid-input", 400);
      }
      return { ref: positionals[0], ...(options.base == null ? {} : { base: options.base }) };
    },
    render(result) {
      if (!result.ok) return `${result.code}: no base commit could be resolved; no ratchet leg was computed.`;
      const lines = [`Contract-integrity ratchet for ${result.ref} at ${result.base.commit} (${result.base.source}).`];
      for (const leg of result.legs) {
        const detail = leg.id === "contract" ? ` (${leg.before.total} -> ${leg.after.total})` : "";
        lines.push(`${leg.id}: ${leg.disposition}${detail}`);
      }
      return lines.join("\n");
    },
    json: (result) => result,
    exit: (result) => (result.ok ? 0 : 1),
  },
};

return { featureTextsAtBase, featureTextsAtHead, featureTextsUnder, gitOutput: defaultGitOutput, itemPathAtBase, observeRatchet, ratchetCommand, recordPathOf, resolveRatchetBase };
}
