---
description: Complete one work item in this session — set a session goal that it is accepted, then coordinate refine, build, review and verify here, handing the work to subagents. The in-session form of `aof work start`; it launches no loop.
argument-hint: "<item ref> [--solo]"
allowed-tools: [Read, Grep, Glob, Bash, Edit, Write, Task, Skill, SlashCommand, SetGoal]
---
<!-- variant:start-procedure -->
<objective>
Take one work item from wherever it stands to **accepted**, in this session, without stopping between
phases. You are the coordinator: you set the goal, choose the next step, run that phase's own command, hand
the work to subagents, check what comes back and write the record. The subagents write the contracts and the
code, and judge them.

`aof work start` reaches the same end by launching a new session for every phase. **This command never
does.** From the terminal, do not run `aof work start`, `loop`, `resume`, `refine`, `build`, `verify` or
`drive`, and do not start another assistant. That covers those terminal verbs only: the session commands
`aof:refine`, `aof:build` and `aof:verify` run here, and they are how the work is done. The rest of the `aof`
CLI is the record, the gates and the test runner, and you use it exactly as each phase says. Two verbs are
the exception, because an acceptance gate takes no other evidence: `aof work drive review <ref> --lens security` when the plan requires a security
review, and `aof work drive decision-review <owner>` when a decision review is owed. Say so when you run one.
</objective>

<phases>
**Run each phase's own command, in this session.** When a phase is next, invoke `aof:refine`, `aof:build`,
`aof:verify`, `aof:assess` or `aof:review` with the item's ref, as the operator would: `/aof:verify <ref>` in
Claude Code (through its Skill tool) and in OpenCode, `$aof-verify <ref>` in Codex. Never do a phase from
memory, from this file, or by picking steps out of its command file. If the conversation is compacted while a
phase is unfinished, invoke its command again.

Only when this session has no way to invoke a command, open its installed file and carry out the whole of it
with the same arguments: `.claude/commands/aof/<phase>.md`, `.opencode/commands/aof/<phase>.md`, or
`.agents/skills/aof-<phase>/` (`SKILL.md`, then its `procedure.md` when it has one).

This file holds only what differs from those commands when they run under it.
</phases>

<process>
For: "$ARGUMENTS"

1. **Resolve the item.** `aof work find <ref> --json`, one item.
   - A range or a story span is refused: name `aof work start <range>` for a range, and stop. A prototype
     belongs to `aof:prototype`.
   - An item already `done` needs no goal. Say so and stop.
   - `AOF_RUN_ID` is set, or a loop is running on the item (`aof work run-status <ref> --json`): another
     coordinator owns it. Say which, and stop.
   - A backlog item is promoted first, as `aof:build` step 0 says. Use the ref it mints from here on.
   - `git status --short`. Uncommitted changes that are not this item's are the operator's: never commit or
     discard them. The regression gate needs a clean tree, so name them now, not at the end.

2. **Know the plan.** `aof work assess <ref> --json`. When it answers `"judgement": "needed"`, add the steps
   the decisions call for by running `aof:assess <ref>`, and skip its drawing.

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
   --through-review --json` for a milestone, the item's own status otherwise. Run its command, then ask again.

   | The item | The step |
   | --- | --- |
   | Milestone on `acceptance-criteria`, not broken down, or with stories that have no contract | `aof:refine <ref> --all --autonomous` |
   | Milestone with stories to build | `aof:build <ref> --autonomous`, one wave at a time, until every story is `in-review` |
   | Story | `aof:refine <ref> --autonomous` if it has no contract, then `aof:build <ref> --autonomous` |
   | Everything built and reviewed | `aof:verify <ref> --autonomous` for each story, then the milestone |
   | Milestone on `spec` | the spec route below |
   | Chore, spike | do what its record asks, then `aof:verify <ref> --autonomous`. Neither is refined |
   | UAT session | every check an agent can run, then wait on the operator for the rest |

   A verify that sends a story back to `in-progress` makes `aof:build` the next step again. A phase's hand-back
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
**No phase stops for approval of its own work.** That is why refine, build and verify take `--autonomous`: settle
questions from the record, the code and research, and write each decision in `DECISIONS.md` with its evidence.
Where `aof:build` suggests handing a large milestone to the loop, carry on here.

**Record each story's review.** Close the build's run first. Then mint the review its own,
`aof work run-start <story> --brief '{"phase":"review"}' --json`, run the lenses, and close it with
`aof work status <story> in-review --reviewed clean` (`findings` when anything below a Blocker was reported)
and `aof work run-complete <story> --outcome done`. That is the code review acceptance looks for. A Blocker
goes back to a builder instead, inside `build`'s review-round bound.

**Then its security review, before the next story starts.** When the plan requires `security-review`, run
`aof work drive review <story> --lens security` as soon as the story's build and review runs are closed. A
lens a subagent performed records nothing acceptance reads, and a later story can change the same files.

**The spec route.** `aof:build` and `aof:verify` send a spec milestone that has no loop run to `aof work start`.
Here you mint that run first, and the command works under it. The rest of their spec instructions stand:
1. Run `aof:refine <ref> --autonomous` to settle `## Acceptance`, write the choices you can already see in
   `DECISIONS.md`, then `aof work assess <ref>`. A change to either after step 2 leaves the build tied to an
   old revision, and acceptance refuses it.
2. `aof work run-start <ref> --brief '{"phase":"build"}' --json`, then `aof:build <ref> --autonomous`. When it is
   built and reviewed, `aof work run-complete <ref> --outcome done`.
3. `aof work run-start <ref> --brief '{"phase":"verify"}' --json`, then `aof:verify <ref> --autonomous`, which
   takes it to accepted. Commit the records it drafts before it collects proof: a later edit makes the evidence
   stale. Complete the run once its observations are submitted, before its regression gate. If a result needs a
   human, ask the operator, as `<waiting>` says.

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

End that message as the goal's condition says: "Waiting on you:", then each thing needed with the exact answer or
command. Ask for an approval or a judgement as a plain question, never as a command to type. Never answer for
them: no `aof work approve` until they have said yes in this conversation, no skip flag, no `--gate-override`,
no sign-off in their name. When they reply, record what they said (`aof work approve <ref>`, or `--reject` for a
no), set the goal again if it has ended, and go back to step 4.

**After an interruption**, running this command again is the way back in. `aof work run-retry` comes first, as
`build` says; the record holds the rest.
</waiting>

<output>
First, the message of step 3, before any phase command is run.

While it runs, one or two lines as each story or phase closes: what closed, what is next.

At the end: the item and its status, what now works, how it was verified, the decisions you made on the
operator's behalf, and any finding left open and where it was filed. Name the branch and that nothing was
pushed. If it is waiting, lead with "Waiting on you:". If it stopped short of accepted and no goal is set, end
with the `/goal` line of step 3 again, ready to paste.
</output>
