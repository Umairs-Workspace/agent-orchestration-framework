---
type: milestone
number: 221
slug: refinement-and-continue-advisor
title: "Autonomous refine and continue sessions can consult an advisor on either runtime"
status: in-progress
owner: product-owner
created: 2026-12-06
updated: 2026-12-06
depends: [220]
schema: 1
aofVersion: 0.1.0
---
# 221 · Autonomous refine and continue sessions can consult an advisor on either runtime

## Objective

Story 220 lets a Codex parent consult a Codex advisor during autonomous refinement. This milestone
extends that to every pairing of Claude and Codex, and to continue as well as refine. A Claude
parent with a Claude advisor uses Claude Code's native advisor tool (`--advisor` / `/advisor`)
rather than anything aof builds. Every other pairing goes through `aof work advise`. In both refine
and continue, the procedures name the decisions on which the parent consults. The parent still
verifies the evidence and owns each decision.

An operator could verify it by running an autonomous refine and continue under each pairing, and
seeing the parent consult at the named decision points and record the decision with verified
evidence. When no advisor is available, the parent carries on as it does today.

## Scope

In scope:
- **Routing.** `work.agents.advisor.runtime` accepts `claude` or `codex` and is inferred from the
  model id when unset. `aof work advise` accepts Claude callers, which rewrites 220's "a Claude
  caller starts no advisor process" scenario. A Codex parent with a Claude advisor reaches it
  through the existing `claude -p` one-shot launcher (`model-ask.mjs`). That launcher uses the same
  three answer kinds through `--json-schema`, takes `--effort`, and sets
  `CLAUDE_CODE_DISABLE_ADVISOR_TOOL=1` so the advisor's own call never gets an advisor. With a
  Claude parent and a Claude advisor, the verb starts nothing and answers "use your native advisor".
- **Loop-launched sessions.** Refine and continue sessions with a Claude parent and a Claude advisor
  launch with `--advisor <model>`. A preflight refuses a pairing Claude Code would drop silently.
  The advisor must rank at or above the parent model.
- **Sessions the operator starts.** An advisor the operator attached with `/advisor` counts as
  configured, even without `work.agents.advisor`. aof never sets or clears the advisor in these
  sessions.
- **Consult points in the Claude and Codex procedures.** Refine keeps 220's points: a story
  boundary, an acceptance criterion, or whether to park. Continue gains three: a contract the code
  cannot meet as written, a design choice the ADRs do not settle, and the same red on retry. At each
  point the rule is the same in both runtimes. Use the native advisor tool if the session has one,
  otherwise `aof work advise` when it reports a configured advisor, otherwise continue. The parent
  verifies the evidence, owns the decision and records it.

Out of scope:
- **Verify and repair consult points.** They come after refine and continue prove out (operator,
  2026-12-06).
- **Writing `advisorModel` into a generated `.claude/settings.json`.** It would attach the advisor to
  every session in the repo and every subagent, outside aof's control.
- **Per-phase advisor settings.** One `work.agents.advisor` block serves refine and continue. Split
  it only if their costs diverge, since each native advisor call re-reads the whole transcript.
- **`aof work observe` reporting of advisor use** from the transcript's `advisorModel` field and
  `advisor_tool_result` blocks. It is deferred unless research shows the format is reliable.

## Stories

- [ ] [221/00 · Ask the configured advisor from either runtime](stories/00_story_advisor-routing/STORY.md)
- [ ] [221/01 · Attach an eligible Claude advisor to a driven session](stories/01_story_native-advisor-launch/STORY.md)
- [ ] [221/02 · Consult on material refine and continue decisions](stories/02_story_consult-during-refine-and-continue/STORY.md)

## Dependencies

- `220_story_codex-refinement-advisor` provides the `aof work advise` verb, `work.agents.advisor`,
  the Codex one-shot runner and the refine consult instruction that this milestone generalises.
- **Claude Code’s native advisor** requires a supported model pair and provider, a compatible client and access to the experimental feature. Eligibility and version requirements are recorded in [RESEARCH.md](RESEARCH.md).
- [Research findings](RESEARCH.md) cover sandbox access, the one-shot recursion guard and transcript evidence.
