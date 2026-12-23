---
aof-generated: true
description: Complete one work item in this session — set a session goal that it is accepted, then coordinate refine, build, review and verify here, handing the work to subagents. The in-session form of `aof work start`; it launches no loop.
argument-hint: "<item ref> [--solo]"
aof-invocation: /aof:start
aof-runtime: claude
---

<!-- variant:start-procedure -->
<objective>
Take one work item from wherever it stands to **accepted**, in this session, without stopping between
phases. You are the coordinator: you set the goal, choose the next step, hand the work to subagents,
check what comes back and write the record. The subagents write the contracts and the code, and judge them.

`aof work start` reaches the same end by launching a new session for every phase. **This command never
does.** Do not run `aof work start`, `loop`, `resume`, `refine`, `build`, `verify` or `drive`, and do not
start another assistant from the shell. The rest of the `aof` CLI is the record, the gates and the test
runner, and you use it exactly as each phase says. Two verbs are the exception, because an acceptance gate
takes no other evidence: `aof work drive review <ref> --lens security` when the plan requires a security
review, and `aof work drive decision-review <owner>` when a decision review is owed. Say so when you run one.
</objective>

<where>
**Each phase has one home, and it is not this file.** Read the phase's own command when you reach it, and
again if the conversation has been compacted since: `refine`, `build`, `verify`, `assess` and `review`,
installed at `.claude/commands/aof/<phase>.md`, `.opencode/commands/aof/<phase>.md`, or
`.agents/skills/aof-<phase>/` (its `procedure.md` when it has one, else its `SKILL.md`). Follow it as
written. This file holds only what differs.
</where>

<process>
For: "$ARGUMENTS"

1. **Resolve the item.** `aof work find <ref> --json`, one item.
   - A range or a story span is refused: name `aof work start <range>` for a range, and stop. A prototype
     belongs to `aof:prototype`.
   - An item already `done` needs no goal. Say so and stop.
   - `AOF_RUN_ID` is set, or a loop is running on the item (`aof work run-status <ref> --json`): another
     coordinator owns it. Say which, and stop.
   - A backlog item is promoted first, as `build` step 0 says. Use the ref it mints from here on.
   - `git status --short`. Uncommitted changes that are not this item's are the operator's: never commit or
     discard them. The regression gate needs a clean tree, so name them now, not at the end.

2. **Know the plan.** `aof work assess <ref> --json`. When it answers `"judgement": "needed"`, add the steps
   the decisions call for as step 2 of `assess` describes, and skip its drawing.

3. **Set the goal, before any work.** Running this command is the operator's request for it. The condition,
   with the ref filled in:

   > Work item `<ref>` is accepted: the latest `aof work find <ref> --json` output shown here has status
   > done. Or it can go no further without the operator: every other part of `<ref>` is finished and the last
   > message starts "Waiting on you:" and gives the exact command or answer needed.

   Set it with the runtime's own goal tool: `SetGoal` in Claude Code, `create_goal` in Codex. The tool may be
   deferred, so search for it before deciding it is missing.

   **The moment you know whether it was set, send the operator this message.** Steps 1 and 2 already gave you
   everything in it, so read nothing first, and send it in the same turn as your next tool call:

   > Completing `<ref>` in this session: <the plan's steps, in order>.
   > Goal set.

   When there is no such tool, or it refuses, the second line is instead:

   > No goal is set. To set one, paste: `/goal <the condition, filled in, on one line>`

   Then carry on, held to the same condition either way. Never say a goal is set when it is not.

4. **Walk to accepted.** Take the next step from the record, never from memory: `aof work next <ref>
   --through-review --json` for a milestone, the item's own status otherwise. Do it, then ask again.

   | The item | The step |
   | --- | --- |
   | Milestone on `acceptance-criteria`, not broken down, or with stories that have no contract | `refine <ref> --all` |
   | Milestone with stories to build | `build`, one wave at a time, until every story is `in-review` |
   | Story | its contract through `refine` if it has none, then `build`'s story lane |
   | Everything built and reviewed | `verify` each story, then the milestone |
   | Milestone on `spec` | the spec route below |
   | Chore, spike | do what its record asks, then `verify`. Neither is refined |
   | UAT session | every check an agent can run, then wait on the operator for the rest |

   A verify that sends a story back to `in-progress` makes `build` the next step again. A phase's hand-back
   ("Next: `aof:verify <ref>`") is your cue to take that step, not a place to stop.

5. **Finish.** When the status verb accepts the item, run `aof work find <ref> --json` so the goal's evidence
   is in the conversation, then report.
</process>

<delegation>
**Delegate by default.** The operator asked for a coordinator, and your context has to last the whole item.
An unset `work.agents.mode` means orchestrated here. `--solo`, or `solo` in the project's config, still wins:
then start no subagent and do each part in turn.

| Work | Hand it to |
| --- | --- |
| A story's contract | one subagent for the whole story, never one per task |
| A story's build | one subagent per story |
| Each review lens, over the finished diff | its own read-only reviewer, all started together |
| `@manual` checks, wide searches, research | a subagent |

Use the agents the project installs: the helpers in `.aof/guides/delegation.md` when that file is there, and
otherwise the ones each phase's command names for that work.

- **Give each one a complete brief**: the story ref, the checkout to work in, the paths and anchors to read,
  the files it may write, the tests to run and what to report. It knows nothing of this conversation. Never
  paste a file into a brief.
- **Keep for yourself**: every run mint and status move, the record documents, the gates, the merges, the
  commits, and running a story's tests again once a subagent says it is finished. Its report is a claim.
- **Parallel stories come from the CLI's `wave`**, each in its own `aof work dispatch` worktree, at most three
  at once. A worktree is cut from HEAD, so commit the contracts before the first dispatch.
- **Whoever built a change never reviews it.** A failed build goes back once with what failed, then up one
  tier or to you.
- **Take back only what the next step needs**: status, the tests' summary line, verdicts, open findings.
</delegation>

<differences>
**No phase stops for approval of its own work.** Run each as its `--autonomous` flag describes: settle
questions from the record, the code and research, and write each decision in `DECISIONS.md` with its evidence.
Where `build` suggests handing a large milestone to the loop, carry on here.

**Record each story's review.** Close the build's run first. Then mint the review its own,
`aof work run-start <story> --brief '{"phase":"review"}' --json`, run the lenses, and close it with
`aof work status <story> in-review --reviewed clean` (`findings` when anything below a Blocker was reported)
and `aof work run-complete <story> --outcome done`. That is the code review acceptance looks for. A Blocker
goes back to a builder instead, inside `build`'s review-round bound.

**Then its security review, before the next story starts.** When the plan requires `security-review`, run
`aof work drive review <story> --lens security` as soon as the story's build and review runs are closed. A
lens a subagent performed records nothing acceptance reads, and a later story can change the same files.

**The spec route.** `build` and `verify` send a spec milestone that has no loop run to `aof work start`. Here
you mint those runs, and the rest of their spec instructions stand:
1. Settle `## Acceptance` as `refine` says and write the choices you can already see in `DECISIONS.md`, then
   `aof work assess <ref>`. A change to either after step 2 leaves the build tied to an old revision, and
   acceptance refuses it.
2. `aof work run-start <ref> --brief '{"phase":"build"}' --json`. Hand out the build, review it, then
   `aof work run-complete <ref> --outcome done`.
3. Finish `OUTCOME.md` and `STATE.md` and commit. A later edit makes the evidence stale.
4. `aof work run-start <ref> --brief '{"phase":"verify"}' --json`. Run the named tests, submit the
   observations with `--observe`, and complete the run.
5. Run the regression gate. If a result needs a human, wait for `aof work approve <ref>`. Then
   `aof work status <ref> done`.

**Commits.** The regression gate runs on a clean tree, so commit this item's own work as you go: the contracts,
then each story once it is reviewed, then the records. On the default branch, make a branch first. Never push.

**A red result is work, not a stop.** Find the cause, fix it, run what failed again. Run the milestone's
regression gate once, after the focused suites are green.
</differences>

<waiting>
Wait on the operator only for what they alone can give: a missing credential or access, a human `@uat` or
approval, an action that cannot be undone, a contradiction the record cannot settle, a question nothing in the
record, code or research answers, or a bound a gate enforces (a review stalled at its cap, `test-fix-stopped`).
Finish everything else on the item first, then ask once, for all of it together.

End that message as the goal's condition says: "Waiting on you:", then each thing needed with the exact command
or answer. Never answer for them: no `aof work approve`, no skip flag, no `--gate-override`, no sign-off in
their name. When they reply, set the goal again if it has ended, and go back to step 4.

**After an interruption**, running this command again is the way back in. `aof work run-retry` comes first, as
`build` says; the record holds the rest.
</waiting>

<output>
First, the message of step 3, before any phase file is read.

While it runs, one or two lines as each story or phase closes: what closed, what is next.

At the end: the item and its status, what now works, how it was verified, the decisions you made on the
operator's behalf, and any finding left open and where it was filed. Name the branch and that nothing was
pushed. If it is waiting, lead with "Waiting on you:". If it stopped short of accepted and no goal is set, end
with the `/goal` line of step 3 again, ready to paste.
</output>
