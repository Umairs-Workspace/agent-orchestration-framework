import path from "node:path";
import { readFile, realpath } from "node:fs/promises";
import { commandError } from "@aof/contracts/error";
import { currentRunPhase } from "@aof/contracts/legacy-run-values";
import { isPlanStepRun } from "./plan-gate.mjs";
import { resolveDeclaredSet, contractSetCovers } from "./story-contract.mjs";

const phase = run => currentRunPhase(run.brief?.loop?.phase ?? run.brief?.phase);
export const isReviewRun = run => !isPlanStepRun(run) && phase(run) !== "decision-review"
  && run.brief?.reviewResult?.lens !== "decision-review"
  && (phase(run) === "review" || run.brief?.reviewResult != null);

// Unmarked historical operator runs can make an old verdict stale. They cannot
// supply trees. A hand review excludes its own still-unmarked run from the lookup.
export function currentBuildRun(runs, { except = null } = {}) {
  return runs.filter(run => run.runId !== except && run.brief?.wave == null && !isPlanStepRun(run)
    && !isReviewRun(run) && (phase(run) === "build" || phase(run) == null))
    .sort((a, b) => a.runId.localeCompare(b.runId)).at(-1) ?? null;
}

const tree = value => typeof value === "string" && /^(?:[0-9a-f]{40}|[0-9a-f]{64})$/u.test(value);
const keyPart = value => Buffer.from(String(value)).toString("hex");
const namespace = run => "refs/aof/reviews/" + [run.itemRef, run.node ?? "local", run.runId].map(keyPart).join("/");
const names = text => text.split("\0").filter(Boolean);
const relative = (root, dir) => path.relative(root, dir).split(path.sep).join("/");
const inside = (file, dir) => file.startsWith(dir + "/");
// A work directory can also contain implementation. Exclude records by role,
// keeping undeclared source visible even beside the run or review files.
function owned(file, capture) {
  if (contractSetCovers(capture.declared, file)) return true;
  if (/^\.aof\/review-results\/[^/]+\.json$/u.test(file)) return false;
  if (!inside(file, capture.work)) return true;
  if (file.endsWith(".feature")) return inside(file, capture.tasks);
  if (/\/(?:AOF|SPEC|STORY|STATE|CHORE|SPIKE|SESSION|PLAN|VERIFICATION|REGRESSION|RETROSPECTIVE|OUTCOME|DECISIONS|ARCHITECTURE|SECURITY|DESIGN|RESEARCH|COMPLIANCE)\.md$/u.test(file)) return false;
  if (/\/(?:FEEDBACK\.ndjson|execution\/plan\.json|observability\/report\.md)$/u.test(file)) return false;
  return !/\/runs\/(?:[^/]+\/)?(?:[^/]+\.json|\.heartbeats\.ndjson(?:\.batch)?)$/u.test(file);
}

export function createReviewCapture({ treeKey, git, reportDegrade }) {
  async function snapshot(root) {
    const result = await treeKey({ projectRoot: root });
    if (!result.ok || !tree(result.key)) throw new Error("Cannot snapshot the build checkout");
    return result.key;
  }

  async function rootOf(item) {
    return (await git(item.dir, ["rev-parse", "--show-toplevel"])).trimEnd();
  }

  async function pin(root, run, end, id) {
    if (!tree(id)) throw new Error("Invalid capture tree");
    await git(root, ["update-ref", namespace(run) + "/" + end, id, ""]);
    return id;
  }

  async function diffPaths(root, before, after) {
    return names(await git(root, ["diff", "--no-ext-diff", "--no-renames", "--name-only", "-z", before, after, "--"]));
  }

  // The store owns the record. Failure to capture must never manufacture a
  // baseline on retry or leave the lifecycle unable to settle an existing run.
  async function begin(item, run, runs) {
    if (item.type !== "story" || run.brief?.wave || run.brief?.reviewResult) return;
    const retry = runs.find(r => r.runId === run.retryOf)?.brief?.capture;
    if (phase(run) !== "build" && !retry) return;
    const identity = { version: 1, ref: item.ref, node: run.node, buildRunId: run.runId };
    try {
      if (run.retryOf && !retry?.baseline) throw new Error("Cannot recover the initial baseline");
      const root = await rootOf(item);
      const storyDir = await realpath(item.dir);
      const story = await readFile(path.join(storyDir, "STORY.md"), "utf8");
      const declared = resolveDeclaredSet(story, "files", { projectRoot: root, storyDir });
      const workDir = item.ref.includes("/") ? path.resolve(storyDir, "../../..") : path.dirname(storyDir);
      const review = run.brief.review;
      const blockers = retry?.blockers ?? review?.admittedBlockerClaims ?? (review?.admittedBlockerClaim ? [review.admittedBlockerClaim] : []);
      const previous = blockers.length && !retry ? currentBuildRun(runs) : null;
      const baseline = retry ? retry.baseline : await snapshot(root);
      // Check the exact tree we are about to pin. A second snapshot could
      // silently absorb an intervening edit that neither review would see.
      if (blockers.length && !retry && !await currentAt(item, previous, baseline)) {
        throw new Error("Cannot inherit a stale or unavailable reviewed scope");
      }
      const prior = previous?.brief?.capture;
      await pin(root, run, "before", baseline);
      return { ...identity, baseline, work: relative(root, workDir), tasks: relative(root, path.join(storyDir, "tasks")),
        declared: [...(retry?.declared ?? prior?.declared ?? []), ...(declared.entries ?? [])],
        scope: retry?.scope ?? prior?.scope ?? [], blockers };
    } catch (error) {
      reportDegrade("review-capture-start", error);
      return { ...identity, unavailable: true };
    }
  }

  async function seal(item, run) {
    const capture = run.brief?.capture;
    if (!capture?.baseline || capture.after) return;
    try {
      const root = await rootOf(item);
      const after = await pin(root, run, "after", await snapshot(root));
      const paths = (await diffPaths(root, capture.baseline, after)).filter(file => owned(file, capture));
      const tasks = names(await git(root, ["--literal-pathspecs", "ls-tree", "-rz", "--name-only", after, "--", capture.tasks]))
        .filter(file => file.endsWith(".feature"));
      return { ...capture, after, paths, scope: [...new Set([...capture.scope, ...paths, ...tasks])] };
    } catch (error) {
      reportDegrade("review-capture-seal", error);
      return { ...capture, unavailable: true };
    }
  }

  async function currentAt(item, build, baseline) {
    const c = build?.brief?.capture;
    if (!c || c.version !== 1 || c.unavailable || build.state !== "done" || c.buildRunId !== build.runId ||
        c.ref !== item.ref || c.node !== build.node || !tree(c.baseline) || !tree(c.after) ||
        typeof c.tasks !== "string" || !Array.isArray(c.blockers) ||
        !Array.isArray(c.scope) || !Array.isArray(c.paths) || !Array.isArray(c.declared)) return false;
    try {
      const root = await rootOf(item);
      await git(root, ["cat-file", "-e", c.baseline + "^{tree}"]);
      const paths = (await diffPaths(root, c.baseline, c.after)).filter(file => owned(file, c));
      if (paths.length !== c.paths.length || paths.some((file, i) => c.paths[i] !== file || !c.scope.includes(file))) return false;
      const changed = await diffPaths(root, c.after, baseline ?? await snapshot(root));
      const scope = new Set(c.scope);
      return !changed.some(file => scope.has(file) || contractSetCovers(c.declared, file)
        || (inside(file, c.tasks) && file.endsWith(".feature")));
    } catch (error) {
      reportDegrade("review-capture-check", error);
      return false;
    }
  }

  const current = (item, build) => currentAt(item, build, null);

  // `since` — the operator names where the change starts (a security review's `--since`, chore 249). It stands in
  // for a finished build whose own change is missing or stale: the review is bound to that build, and nothing is sealed.
  // A build that still names its change is answered as ever, and the caller refuses the flag.
  async function recover(item, runs, supplied, { explicit = false, since = false } = {}) {
    const build = currentBuildRun(runs);
    const refuse = reason => { throw commandError("Cannot review " + item.ref + ": " + reason, "review-capture-unavailable", 409); };
    if (!build) {
      if (explicit) refuse("no recorded build matches the handoff. Capture a new build first.");
      if (!supplied) return null;
      const { buildRun, changeBaseline, priorBlockers, lens } = supplied;
      return { buildRun, changeBaseline, priorBlockers, lens };
    }
    const c = build.brief?.capture;
    if (build.state === "running" || build.state === "queued") refuse("complete the current build first.");
    if (!await current(item, build)) {
      if (since && !supplied) return { buildRun: build, changeBaseline: null, priorBlockers: Array.isArray(c?.blockers) ? c.blockers : [] };
      refuse("the recorded change is unavailable or stale. Use the owning checkout or capture a new build with aof work drive build " + item.ref
        + ". A security review can name the commit the change starts from instead: aof work drive review " + item.ref + " --lens security --since <commit>.");
    }
    if (supplied && (supplied.buildRun?.runId !== build.runId || (supplied.buildRun.node ?? null) !== build.node
      || supplied.changeBaseline !== c.baseline || (supplied.buildRun.itemRef != null && supplied.buildRun.itemRef !== item.ref))) {
      refuse("handoff does not match the current build and change. Run aof work drive review " + item.ref + " without --review.");
    }
    return { buildRun: build, changeBaseline: c.baseline, priorBlockers: c.blockers, lens: supplied?.lens,
      sealed: { after: c.after, paths: c.paths } };
  }

  return { begin, seal, current, recover };
}
