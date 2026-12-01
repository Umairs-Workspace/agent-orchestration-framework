@executable @docs @assets @planning
Feature: Refine takes `--autonomous` and settles every question itself

  WHY. The operator starts an autonomous refine and walks away (SPEC Objective). Every question
  refine would put to them is settled from the project's record, the chat and research, and written
  down in the item's `DECISIONS.md` with its evidence (ADR-002), unless the session is completely
  blocked (ADR-004 §2). The rule is stated once, in the core command (ADR-004 §5). These scenarios
  read the command as rendered.

  Background:
    Given a fixture project rendered by `aof work init` for Claude

  Rule: R1 · With --autonomous, refine settles every question itself and records each one

    Scenario: E1 · a question the record answers is decided, recorded and not asked
      When the rendered refine command is read
      Then it parses "--autonomous" beside "--all", "--solo" and "--orchestrated", and says the flag changes who settles a question, never what is produced
      And under the flag it settles every question it would otherwise ask from the record (SPECs, ADRs, prior decisions, the operator profile), the chat and research
      And it writes each decision as an entry in the item's DECISIONS.md, copying the template at ".aof/templates/work/milestone/DECISIONS.md", with its Settles, Decision, Evidence, Why and Taken
      And it says a decision is never put to the operator as a question, and never recorded as an answer

    Scenario: the blocks are named once, as a closed set
      When the rendered refine command is read
      Then its autonomous block names, as the only reasons to stop: access or a credential it does not have, a contradiction the record cannot settle, an action that cannot be undone, a @uat sign-off, and a question the operator owns that nothing in the record, the chat or research bears on
      And it names that set in exactly one place
      And it says such a question is never decided on reasoning alone: its story waits, and the question is asked at the end stop by its token

    Scenario: the flag absent changes nothing
      When the rendered refine command is read
      Then it says that without "--autonomous" every question is asked exactly as the rest of the command says

    Scenario: the flag never stands in for an effort setting
      When the rendered refine command is read
      Then "--thinking <level>" is still a stop with or without "--autonomous"

    Scenario: the argument hint names the flag
      When the rendered refine command's frontmatter is read
      Then its argument hint names "--autonomous"

  Rule: R2 · A completely blocked story waits at its Contract gate, and the rest go on

    Scenario: E4 · a blocked story stops alone
      When the rendered refine command is read
      Then it says a blocked story is set aside with what blocks it, waits at its Contract gate with no tasks/ written, and that every other story goes on
      And it says the session stops once, at the end, naming every blocked story and its block
      And it says a block that a person's answer can clear is asked then, by its token, and a block no answer clears is named, not asked
