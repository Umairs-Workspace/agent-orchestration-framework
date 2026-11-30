@executable @cli @work @work-stream
Feature: An autonomous worker session stops only when it is completely blocked

  WHY. A loop-driven session is told by the worker's appended system prompt when to print the
  NEEDS_INPUT sentinel. Today that is "a genuine judgment call". Under `--autonomous` it is
  "completely blocked", in ADR-004 §2's closed set, and every other question is settled and
  recorded (SPEC; ADR-005 §5). The sentinel itself and its detector do not change.

  Rule: R3 · An autonomous session stops only when it is completely blocked

    Scenario: E7 · the autonomous launch names the blocks
      Given an autonomous continue drive of 213/00
      When the worker launch is resolved
      Then the text appended to the system prompt says to print the sentinel only when completely blocked
      And it names access or a credential the session lacks, a contradiction the record cannot settle, an action that cannot be undone, a @uat sign-off, and a question the operator owns that nothing in the record, the chat or research bears on
      And it says every other question is settled from the record, the chat and research, and recorded with its evidence
      And it still asks for the four lines "Decision needed:", "Options:", "I would pick:" and "What the answer changes:"

    Scenario: the two texts share one sentinel
      When the autonomous producer text and the ordinary producer text are read
      Then each embeds the same NEEDS_INPUT sentinel literal
      And the transcript detector recognises the sentinel from either

    Scenario: the launch carries one producer text, never both
      Given an autonomous drive
      When the worker launch argv is built
      Then it holds exactly one "--append-system-prompt" pair
      And its value holds the autonomous producer text and the directive-complete text, and not the ordinary producer text

    Scenario: the new text survives the comment-stripping control
      When `acd-worker-driver-no-headless-print` strips comments from `session-driver.mjs`
      Then both producer texts survive intact
