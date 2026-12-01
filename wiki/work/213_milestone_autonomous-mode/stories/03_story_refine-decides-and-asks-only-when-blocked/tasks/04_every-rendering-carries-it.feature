@executable @docs @assets @distribution
Feature: Every rendering of refine carries autonomous mode

  WHY. "The Codex and Hyperagent rendered variants carry the same" (SPEC). An operator who drives
  refine from Codex, OpenCode or the Hyperagent planner gets the same flag, the same record and the
  same blocks as one in Claude Code (ADR-004 §5).

  Scenario Outline: each rendering holds the autonomous block once
    Given a fixture project rendered for <runtime>
    When <file> is read
    Then it holds the refine command's "--autonomous" block exactly once
    And it names DECISIONS.md and the closed set of blocks
    And it holds no slot marker

    Examples:
      | runtime  | file                                          |
      | claude   | `.claude/commands/aof/refine.md`              |
      | opencode | `.opencode/commands/aof/refine.md`            |
      | codex    | `.agents/skills/aof-refine/procedure.md`      |

  Scenario: the Hyperagent refine skill carries the same rule in its own voice
    When the Hyperagent `aof-refine` skill is read
    Then it says that with "--autonomous" in the request it settles each question it would ask from the record, the conversation and research
    And that it writes each decision into the plan branch's DECISIONS.md with its five fields, and lists every decision in the pull request
    And that it asks only when completely blocked, naming the same closed set
    And it never claims to have run an `aof` command

  Scenario: the goldens move once, together
    When the golden harness runs for `work-init`, `work-update` and `project-init`
    Then every baseline that renders refine or an `EXAMPLES.md` template matches its regenerated golden
    And no other baseline changes
