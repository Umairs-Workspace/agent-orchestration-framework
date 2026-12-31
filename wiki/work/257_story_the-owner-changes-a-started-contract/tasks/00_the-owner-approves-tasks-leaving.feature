@cli @work
Feature: The owner approves tasks leaving a story after its build has started
  In order that an owner's change of scope does not read as a build that deleted its own scenarios
  the owner approves the tasks that left once, and later moves are measured without them

  Background:
    Given story 9/07 was pinned at its first run with the tasks import, export and audit
    And its owner moved export to story 9/09

  Rule: R1 · The owner approves once, and both later moves pass

    @executable
    Scenario: E1 · The refused move names the way through
      When the story is moved to in-review
      Then the move is refused with ratchet-contract-shrank, and the message names "aof work rescope 9/07"

    @executable
    Scenario: E2 · The owner sees the change before approving it
      When the owner runs rescope to 9/09 with a reason
      Then they are shown the task leaving, where it went, why, and how much of the contract stays

    @executable
    Scenario: E3 · An approved story moves with no --base
      Given the owner approved export leaving
      When the story is moved to in-review, and later from in-progress to done
      Then both moves pass

    @executable
    Scenario: E4 · The approval is on the story's record
      When the owner approves export leaving
      Then STORY.md holds the task, where it went, the reason and both bases

  Rule: R2 · Only what was approved leaves the contract

    @executable
    Scenario: E5 · A weakened test is still refused after an approval
      Given the build also weakened a test
      When the owner approves export leaving, and the story is moved to in-review
      Then the move is refused with ratchet-closed-set-opened

    @executable
    Scenario: E6 · Another missing task is still refused
      Given the audit task was deleted too
      When the owner approves only export, and the story is moved to in-review
      Then the move is refused with ratchet-contract-shrank, naming audit

    @executable
    Scenario: E7 · A task renamed inside the story has not left it
      Given export is back in the story and audit has a new number
      When the owner runs rescope
      Then it is refused with rescope-nothing-moved

    @executable
    Scenario: E10 · A missing task that is not where the owner says has to be named
      Given the audit task was deleted, and is not in 9/09
      When the owner runs rescope to 9/09 without naming a task
      Then it is refused with rescope-task-not-there, naming audit

    @executable
    Scenario: E11 · What changed while the owner was reading is not approved
      Given export came back into the story while the question was open
      When the owner types 9/07
      Then it is refused with rescope-changed, and the pin and the record are unchanged

    @executable
    Scenario: E12 · A renumbered story keeps its contract
      Given the story was renumbered to 9/11 after it was pinned
      When it is moved to in-review
      Then the move is refused with ratchet-contract-shrank

  Rule: R3 · Nobody but the owner can approve

    @executable
    Scenario Outline: E8 · <session> is refused before anything is asked
      Given the command runs in <session>
      When rescope is run with a destination and a reason
      Then it is refused with rescope-owner, and the pin and the record are unchanged

      Examples:
        | session                  |
        | an agent's session       |
        | a loop's session         |
        | a shell with no terminal |

    @executable
    Scenario: E9 · Anything but the story's ref cancels
      When the owner types "yes" instead of 9/07
      Then nothing is approved, and the pin and the record are unchanged
