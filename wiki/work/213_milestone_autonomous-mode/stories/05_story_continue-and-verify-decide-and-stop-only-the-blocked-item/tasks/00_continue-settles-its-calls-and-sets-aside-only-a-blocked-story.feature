@executable @docs @assets @work-stream
Feature: Continue settles its judgement calls and sets aside only a blocked story

  WHY. "Continue settles its own judgement calls" (SPEC). Each is recorded in the item's
  `DECISIONS.md` with its evidence (ADR-002), and a halt that today ends the whole walk on one
  member stops only that member under `--autonomous`, so the rest of the milestone is still built
  (ADR-004 §3). These scenarios read the command as rendered.

  Background:
    Given a fixture project rendered by `aof work init` for Claude

  Rule: R1 · Continue settles its judgement calls and records each

    Scenario: E1 · a silent contract is decided on the record
      When the rendered continue command is read
      Then it parses "--autonomous" and says the flag changes who settles a question, never what is built or the gates it passes
      And under the flag a judgement call its roles would put to the operator is settled from the record, the chat and research, and written as an entry in the item's DECISIONS.md copying the template
      And it names the same closed set of blocks as refine, in one place

  Rule: R2 · A blocked story is set aside, and the rest of the milestone is built

    Scenario Outline: each walk-ending halt stops only its member under the flag
      When the rendered continue command is read
      Then it says that under "--autonomous" <halt> sets that story aside with its reason, the walk goes on with the rest, and the hand-back names it

      Examples:
        | example | halt                                                  |
        | E2      | a member whose contract is not authored               |
        | E3      | a member waiting on a story outside the span          |
        | E4      | the build terminator's failure-to-progress bound      |
        |         | the review-round bound                                |
        |         | a `test-fix-stopped` refusal                          |

    Scenario: E3 · a span is never widened
      When the rendered continue command is read
      Then it says that under "--autonomous" the span is still never widened, and the out-of-span story is not built

    Scenario: without the flag every halt is today's
      When the rendered continue command is read
      Then each halt above still stops the walk without "--autonomous", worded as before

    Scenario Outline: the Codex rendering carries the same
      Given a fixture project rendered for <runtime>
      When <file> is read
      Then it holds continue's "--autonomous" block exactly once and no slot marker

      Examples:
        | runtime  | file                                        |
        | codex    | `.agents/skills/aof-continue/procedure.md`  |
        | opencode | `.opencode/commands/aof/continue.md`        |
