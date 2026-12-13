# Walking a milestone, or a span of its stories

Read by `aof:build` when the ref is a milestone or a `NN/MM-PP` story span. The story lane each
member runs is in the command itself, and how work is handed to helpers is `delegation.md`, beside
this file.

## The milestone walk

- **milestone** — the whole milestone, to **built-and-reviewed**. **This command is the walk's one
implementation and calls no other command**: build+review lives here, and a sequencer above it
(`aof work start`) only decides which item to hand it next. Its scope is **build + review only**.
A member whose contract is not authored/tagged **halts the walk immediately** — name it, send the
operator to `aof:refine <ref>`, and stop; build never refines, and never skips it to re-ask
either, which would leave it in the ready set forever. Accepting is likewise never taken here: the
`@manual` verification lanes, `VERIFICATION.md`/`OUTCOME.md` authorship and `status: done` belong
to `aof:verify <NN>`, and this command hands back at the Review gate.

**The whole milestone — every story, never one slice.** Loop on the CLI's `state`, never on the
size of the set: **`ready`** → build that set, then ask again, because finishing one story is what
makes the next one ready; **`done`** → the walk is finished, hand back at the Review gate;
**`blocked`** → report its `waitingOn` and stop. An empty `readySet` is not "finished" — a blocked
milestone answers with an empty one too, and reading that as done builds nothing and then sends
the operator to accept a milestone no one built. A milestone build that builds one slice and
parks is the exact defect this lane exists to refuse.

**Mint the MILESTONE's run once — here, in THIS checkout, before the fan-out.** `aof work
run-start <NN> --brief '{"phase":"build"}' --json` is this session's mint and nobody else's, taken before the first
dispatch below; `aof work run-complete <NN> --outcome done` closes it at the walk's end. The mint
is what STARTS the milestone — `run.started`'s reactor (`packages/work/src/effects.mjs`) makes the
`not-started → in-progress` move — so no status move is written here by hand.
The milestone's `SPEC.md` is the one record every lane shares, so a per-lane start would put N
branches into the same two-line `status:`/`updated:` hunk of one file — a hazard a `STORY.md`
never has, because exactly one lane writes it. (`work:status` is deliberately not item-locked, and
`packages/work/src/commands/item-status.mjs` is right about why: a status write is record-keeping on your own
checkout. That reasoning holds for the record ONE lane owns; the shared one is started before the
lanes exist.) A repeat mint on a resumed run is the ordinary case and needs no flag: the reactor's
edge is bounded, so an item already past `not-started` is reported as not applicable and the walk
carries on. **A `NN/MM-PP` span mints no milestone run**, exactly as it moves no milestone status —
the span does not own that record.

**Build the ready set concurrently, not one story at a time.** `aof work next <NN> --through-review --json` — always
scoped to the milestone ref this command was invoked with — answers with `readySet`: *every* item
that is dependency-safe to start, plus the deterministic `wave` that is write-disjoint and the
`heldSet` excluded from that wave by declared-write overlap. `aof work dispatch --list --json`
reports the concurrency `bound`.
**Never ask it unscoped** — bare `aof work next --json` answers for the WHOLE stream, so its
`readySet` carries other milestones' items, and a lane cut from that set dispatches a worktree and
starts a build on work this command was never asked to do. Take up to `bound` members of `wave` —
**and never more than three at once in one session, whatever the bound says** — and build them
**together**, each in its own isolated lane:

1. `aof work next <NN> --through-review --json` → obey `wave`; report `heldSet`. `readySet` remains the dependency
   answer, but it is not a dispatch instruction.
2. `aof work dispatch --list --json` → read `bound`. Never invent a number and never exceed it:
   agents spend 33–44% of their time waiting on the toolchain, so an unbounded fan-out trades a
   serialisation problem for a contention one.
3. **Do not recompute or widen `wave`.** `work next` owns path normalization, overlap detection,
   ready-set ordering, and the conservative rule that a missing/malformed `files:` declaration runs
   alone. Never infer concurrency from prose and never substitute `readySet` for `wave`. Re-run
   `aof work next <NN> --through-review --json` after the selected wave closes.
4. **Derive the execution mode from that wave — before anything is dispatched.**

   <execution_mode>
   Take the member count from the CLI's own `wave`, the answer step 1 already holds, and resolve:

   - **A `wave` of exactly one member runs INLINE.** Dispatch no worktree, start no helper and
     write no dispatch record for it: there is nothing to parallelise, and a fan-out over one
     member pays a full cold start for no concurrency at all. The member is still built and
     reviewed in full.
   - **A `wave` of two or more members MAY be dispatched**, exactly as steps 5-7 below describe.
     In orchestrated mode that is your decision: fan out when the members are genuinely independent
     and each is big enough to repay a cold start, and walk them inline, one at a time, when they
     are not. Say which you chose, and why, in the report.
   - **A session the loop drives never fans out.** When `AOF_RUN_ID` is set the loop owns the lanes;
     walk inline.
   - **`--solo`, and a `solo` `work.agents.mode`, still win.** A solo workspace whose wave holds
     five members is still inline.
   - **An EMPTY `wave` dispatches nothing and starts nothing — and is not a finished milestone.**
     Report the held members as held, naming the `heldSet` that is why the wave is empty, never as
     done; and do not print the accept hand-off.

   **Read the wave; never recompute it.** The member count comes from the CLI's `wave` — not from
   prose, not from a `depends` comment, and not from `readySet`.

   **The derivation changes only WHO does the work.** Breadth is unchanged: re-ask
   `aof work next <NN> --through-review --json` once the member closes, and drive every story of the
   milestone exactly as before. And **no review lens is dropped on the strength of the wave's
   size** — a member reviewed inline still gets every lens its shape calls for.
   </execution_mode>
5. For each selected member, `aof work dispatch <ref> --json` → its own `worktree` on its own
   `branch`. **Tell the helper to work in that worktree**, and never dispatch two stories
   into one tree: a partition's independence claim is not reliable — measured, two stories that
   had been partitioned as independent both edited one file, ×9 and ×8 in a single milestone —
   so without a tree each they would have corrupted it.
6. Start the builds together — one helper per member, `aof-helper-standard` unless the member is
   plainly mechanical (`aof-helper-light`) — and wait for all of them, rather than starting the next
   after the previous returns. Hand each helper `build.md` as its lens, its own story's task
   `.feature` files and `reads:` set, and its worktree. **This session mints each member's run,
   walks its gate ladder, performs or hands out its review lenses, re-runs its tests and moves its
   status** — the helper builds and reports, and writes no record. As a lane finishes, dispatch the
   next member.
7. When a lane's work is merged back, `aof work dispatch --cleanup <ref>`. Cleanup retries any
   journalled projection consequence for that lane and **refuses non-zero** while one remains
   unpublished; keep the lane and stop the walk rather than hiding the checkout that owns the
   retry. If a run died, `aof work dispatch --sweep` reports what was left behind — it never
   removes a tree holding uncommitted work, and a lane's commits survive on its branch either way.

**Under `--solo` (or a solo config) there is no fan-out.** Walk the same ready set inline, one
member at a time, dispatching nothing and starting no helper — the mode's whole point is that this
session does the work. Breadth is unchanged (still every story, still in `readySet` order); the
parallelism is what solo trades away.

**Still do not infer concurrency from prose.** A claim of "independent stories" in an
`ARCHITECTURE.md` or an italic `*(depends 00, 01)*` in a `SPEC.md` is not data. What may run at
once is exactly what `readySet` says — the stories' own `depends` frontmatter, read by the same
command that gates the walk. If two stories look independent but one is missing from the set,
the set is right and the prose is stale; fix the `depends`, do not work around it.

**Each member's build + review is exactly the story lane below** — run that lane per member. It is
not restated here: two copies of a build lane drift, and the one that drifts is the one nobody
reads.

## A large milestone belongs to the loop

One session can hold a wave, not a milestone. Every member's report, review findings and merge land
in this session's context, and the session is a single point of failure for all of them.

- **Never run more than three stories at once from one session**, even when the dispatch bound is
  higher.
- **When the milestone will take more than one wave, say so before the first dispatch** and name
  the two ways to keep a session small: `aof work loop <NN>` (the loop runs each story as its own
  session, in its own process and worktree, and holds no context between them), or a span —
  `aof:build <NN>/<MM-PP>` — that chops the walk into pieces an operator hands over one at a time.
  Then carry on with the walk the operator asked for; this is advice, not a refusal.
- **Keep the walk's state in the record, not in this session.** After each wave closes, re-ask
  `aof work next <NN> --through-review --json`; take back from each member only what the hand-back
  needs — its status, its tests' summary line, its review verdicts and its open findings.

## A story span (`NN/MM-PP`)

- **story span (`NN/MM-PP`)** — the stories MM..PP of milestone NN, to **built-and-reviewed**. This
is the milestone lane run against a **named subset**, so read that lane below and follow it — the
ready set, the wave, the dispatch bound, the per-member build+review, the `--solo` behaviour, all
of it — with exactly three differences:

1. **Scope every walk to the span, never to the milestone.** `aof work next <NN/MM-PP> --through-review --json`
   answers with only the in-span stories, and it is the same command that gates a milestone walk —
   so the dependency answer stays the milestone's own. **Never widen the ref to `<NN>` mid-walk:**
   that silently enlarges the job to stories the operator excluded, in a session they will read as
   having done what they asked.
2. **A story that depends on a story OUTSIDE the span still waits for it.** The walk reports that
   as `blocked` naming the out-of-span sibling (e.g. `waitingOn: ["44/00"]`). This is not a defect
   in the span and must not be worked around by building the named sibling: report it, say the
   span cannot proceed until that story is done, and stop. The operator picks — widen the span, or
   continue the sibling first.
3. **Mint no MILESTONE run. Do not move the MILESTONE's status, and never accept it.** The
   whole-milestone lane mints `<NN>`'s run once before its fan-out — and so starts it — because it
   owns the whole record; a span does not own it. Mint only each member story's own run, in its own
   lane, exactly as the story lane says. When
   the span is finished, hand back at the Review gate naming **the stories built** — never "NN is
   ready to accept". `aof work next` will not offer the milestone from a span scope, and neither
   do you: stories outside the span were never looked at, so their state is simply unknown here.

Everything else is unchanged, and that includes the halt rule: a member whose contract is not
authored/tagged halts the span immediately, exactly as it halts a milestone.
