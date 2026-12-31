// `aof work rescope` — the story owner's approval that tasks left a story after its build had started.
//
// WHY IT EXISTS (story 257). The contract ratchet measures a story against the snapshot pinned at its first run
// (228/ADR-001), so a story its owner made smaller reads the same as a build that deleted its own scenarios:
// both are `ratchet-contract-shrank`. Only the owner can tell the two apart. They say so here once, with a
// reason and where the tasks went, and the pinned base loses exactly those tasks. Every later move measures
// against it, with no `--base`.
//
// ONLY WHAT WAS APPROVED LEAVES THE BASE. The tasks must already be out of the story: a base that lost them
// while the story still held them would leave room for the build to drop as many others unseen. A task only
// renamed inside the story never left it. A scenario cut from a task that stayed is not a re-scope.
//
// AN AGENT CANNOT APPROVE IT: see `../owner-approval.mjs`, the one owner's door.
import { existsSync } from "node:fs";
import path from "node:path";
import { commandError } from "@aof/contracts/error";
import { line, ownerTerminal, typedApproval } from "../owner-approval.mjs";
import { countExecutableContract } from "../ratchet.mjs";
import { appendRecordLine } from "../records.mjs";

const HEADING = "## Re-scoped";

const base = (file) => path.posix.basename(file, ".feature");
// `tasks/03_export.feature` → `export`: a task's name without its place in the order.
const slug = (file) => base(file).replace(/^\d+_/u, "");
const total = (features) => countExecutableContract(features).total;
const counted = (count) => `${count} executable scenario${count === 1 ? "" : "s"} and example rows`;

// The pinned tasks the story no longer holds, under any number or with the same text.
export function tasksGone(before, after) {
  const slugs = new Set(Object.keys(after).map(slug));
  const texts = new Set(Object.values(after));
  return Object.keys(before).filter((file) => !Object.hasOwn(after, file) && !slugs.has(slug(file)) && !texts.has(before[file])).sort();
}

const names = (file, asked) => base(file) === base(asked)
  || (/^\d+$/u.test(asked) && Number(/^(\d+)_/u.exec(base(file))?.[1] ?? NaN) === Number(asked));

// Core supplies resolution, the ratchet's own readers, the snapshot service and the session environment.
export function createRescopeCommand({ resolveItemExact, requireLocalCheckout, ratchetCommand, resolveRatchetBase, itemPathAtBase, recordPathOf, featureTextsAtBase, featureTextsAtHead, featureTextsUnder, gitOutput, contractSnapshot, askEnvFor }) {
  const rescopeCommand = {
    id: "work:rescope",
    input: {
      type: "object",
      properties: {
        ref: { type: "string" },
        task: { type: ["array", "string"] },
        to: { type: "string" },
        reason: { type: "string" },
        // An INJECTED clock (ISO-8601 UTC-Z), a test input, never a CLI flag.
        now: { type: "string" },
      },
      required: ["ref"],
      additionalProperties: false,
    },

    async run(input, ctx) {
      const asked = line(input.ref);
      if (asked === "") throw commandError("A work ref is required.", "missing-ref", 400);
      const terminal = await ownerTerminal(ctx, askEnvFor(ctx), {
        act: `approve a re-scope of ${asked}`,
        instead: "Leave the story as it is and give the owner this command to run in their own terminal.",
        code: "rescope-owner",
      });

      const resolved = await resolveItemExact(ctx, asked);
      if (resolved == null) throw commandError(`No work item matches "${asked}".`, "ref-not-found", 404);
      const item = requireLocalCheckout(resolved, asked);
      if (item.type !== "story") throw commandError(`Only a story has a pinned contract, and ${item.ref} is a ${item.type}.`, "rescope-not-a-story", 400);
      if (item.status === "done") throw commandError(`${item.ref} is already accepted, so its contract is no longer measured.`, "rescope-accepted", 409);
      const to = line(input.to);
      const reason = line(input.reason);
      if (to === "" || reason === "") {
        throw commandError(`Say where the tasks went and why: aof work rescope ${item.ref} --to <where> --reason "<why>".`, "rescope-reason-required", 400);
      }

      const { projectRoot, workDir } = ctx.workspace;
      const project = (absolute) => path.relative(projectRoot, absolute).split(path.sep).join("/");
      // The pin, the contract it holds and the tasks the story no longer does. Read again after the owner answers.
      async function measure() {
        const pinned = await contractSnapshot.read(projectRoot, item.ref);
        const resolvedBase = await resolveRatchetBase({ projectRoot, recordPath: recordPathOf(projectRoot, item), itemRef: item.ref });
        if (resolvedBase == null) {
          throw commandError(`${item.ref} has no contract pinned yet, so its tasks can move without an approval.`, "rescope-nothing-pinned", 409);
        }
        const { commit } = resolvedBase;
        const itemPath = await itemPathAtBase(gitOutput, projectRoot, commit, project(item.dir), project(workDir));
        if (itemPath == null) throw commandError(`${item.ref}'s pinned contract ${commit} does not hold this story's folder, so there is nothing to approve against.`, "ratchet-base-unresolved", 409);
        const before = await featureTextsAtBase(gitOutput, projectRoot, commit, itemPath);
        return { pinned, commit, itemPath, before, gone: tasksGone(before, await featureTextsAtHead(projectRoot, item.dir)) };
      }
      const seen = await measure();
      const { before, gone } = seen;
      if (gone.length === 0) {
        throw commandError(`Every task in ${item.ref}'s pinned contract is still in the story, so there is nothing to approve. Move the tasks out first. A scenario removed from a task that stayed is not a re-scope.`, "rescope-nothing-moved", 409);
      }
      const wanted = [input.task ?? []].flat().map(line);
      const unknown = wanted.filter((task) => !gone.some((file) => names(file, task)));
      if (unknown.length > 0) {
        throw commandError(`Not a task that has left ${item.ref}: ${unknown.join(", ")}. These have: ${gone.map(line).join(", ")}.`, "rescope-task-unknown", 400);
      }
      const leaving = wanted.length === 0 ? gone : gone.filter((file) => wanted.some((task) => names(file, task)));

      // A TASK THAT IS NOT WHERE IT IS SAID TO HAVE GONE MAY BE ONE THE BUILD DELETED, so it is never approved in a
      // group: the owner has to name it. Words that name no work item cannot be checked, and the owner is told so.
      const target = await resolveItemExact(ctx, to);
      const where = target == null ? to : line(`${target.ref} ${target.title ?? ""}`);
      const arrived = target?.dir == null || !existsSync(target.dir) ? null : await featureTextsUnder(target.dir);
      const absent = arrived == null ? [] : tasksGone(Object.fromEntries(leaving.map((file) => [file, before[file]])), arrived);
      if (absent.length > 0 && wanted.length === 0) {
        throw commandError(`Not found in ${where}: ${absent.map(line).join(", ")}. The build may have deleted ${absent.length === 1 ? "it" : "them"}. Approve the tasks that did move by naming each with --task, and restore the others or name them too.`, "rescope-task-not-there", 409);
      }

      const tasks = leaving.map((file) => ({ file, count: total({ [file]: before[file] }) }));
      const remaining = total(Object.fromEntries(Object.entries(before).filter(([file]) => !leaving.includes(file))));
      const notThere = (file) => (absent.includes(file) ? `, not found in ${target.ref}` : "");
      const listed = tasks.map((task) => `${line(task.file)} (${task.count}${notThere(task.file)})`).join(", ");

      await typedApproval(terminal, item.ref, [
        `Re-scope ${item.ref} ${line(item.title)}`,
        "",
        "Leaving this story's approved contract:",
        ...tasks.map((task) => `  ${line(task.file)}: ${counted(task.count)}${notThere(task.file)}`),
        `Where they went: ${where}${target == null ? " (not a work item in this project, so not checked)" : arrived == null ? " (not on this machine, so not checked)" : ""}`,
        `Why: ${reason}`,
        `What stays: ${counted(remaining)}. The build is measured against that from now on.`,
      ], { code: "rescope-cancelled", cancelled: `Cancelled. ${item.ref}'s contract is unchanged.` });

      // The question can stand for minutes while a session works in the same tree.
      const now = await measure();
      if (now.commit !== seen.commit || leaving.some((file) => !now.gone.includes(file))) {
        throw commandError(`${item.ref} changed while this was being approved, so nothing was approved. Run it again.`, "rescope-changed", 409);
      }

      const day = (typeof input.now === "string" ? input.now : new Date().toISOString()).slice(0, 10);
      const { commit } = await contractSnapshot.narrow({
        projectRoot,
        ref: item.ref,
        base: seen.commit,
        pinned: seen.pinned,
        without: leaving.map((file) => `${seen.itemPath}/${file}`),
        message: `aof ratchet base for ${item.ref}, re-scoped by its owner\n\nLeft: ${listed}\nTo: ${where}\nWhy: ${reason}`,
        record: (next) => appendRecordLine(item, HEADING, `- ${day} · ${listed} went to ${where} · ${reason} · approved by the owner at a terminal · base ${seen.commit} → ${next}`),
      });

      // What the next move will be told, so an approval that does not settle the refusal says so now.
      const measured = await ratchetCommand.run({ ref: item.ref }, ctx);
      const refused = measured.legs.flatMap((leg) => leg.findings).filter((finding) => finding.disposition === "fired")
        .map((finding) => ({ code: finding.code, paths: finding.paths ?? [finding.path] }));
      return Object.freeze({ ref: item.ref, tasks, to: target?.ref ?? to, reason, remaining, base: commit, replaced: seen.commit, refused });
    },

    cli: {
      route: ["work", "rescope"],
      spec: {
        usage: "aof work rescope <ref> --to <where> --reason \"<why>\" [--task <task>]... [--json]",
        flags: {
          to: { type: "string", description: "where the tasks went: a work ref, or words when they went nowhere in this project" },
          reason: { type: "string", description: "why they left the story; written into its record" },
          task: { type: "string", repeatable: true, description: "repeatable: approve only this task leaving (its number or file); by default, every task that has left and is found there" },
        },
      },
      argv: (positionals, options = {}) => ({
        ref: positionals[0] ?? "",
        ...(options.task === undefined ? {} : { task: options.task }),
        ...(typeof options.to === "string" ? { to: options.to } : {}),
        ...(typeof options.reason === "string" ? { reason: options.reason } : {}),
      }),
      render: (result) => [
        `Approved: ${result.tasks.length} task${result.tasks.length === 1 ? "" : "s"} left ${result.ref} for ${result.to}. Its contract is now ${counted(result.remaining)}.`,
        ...result.refused.map((finding) => `Its next move is still refused, ${finding.code}: ${finding.paths.map(line).join(", ")}`),
      ].join("\n"),
    },
  };

  return { rescopeCommand };
}
