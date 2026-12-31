@cli @work
Feature: Replacing a pinned contract with --base is the owner's
  In order that --base is not an agent's way round the owner's approval
  a move that names another base than the pinned one asks the owner first

  Background:
    Given story 9/01 was pinned at its first run with five scenarios
    And commit D holds the same story with four

  Rule: R1 · Nobody but the owner can replace the pinned contract

    @executable
    Scenario Outline: E1 · <session> cannot pass with --base D
      Given the command runs in <session>
      When the story is moved to in-review, or to done, with --base D and a reason
      Then it is refused with ratchet-base-owner, and the pin and the record are unchanged

      Examples:
        | session                  |
        | an agent's session       |
        | a loop's session         |
        | a shell with no terminal |

    @executable
    Scenario: E2 · The owner sees what the new base lets through
      When the owner moves the story to in-review with --base D and a reason
      Then they are shown both contracts, the reason, and what the pinned one refuses

    @executable
    Scenario: E3 · The approved move passes and is recorded
      When the owner types 9/01
      Then the story is in-review, and STORY.md holds the base, the reason and that the owner approved it

    @executable
    Scenario: E4 · Anything but the story's ref cancels
      When the owner types "y" instead of 9/01
      Then the story does not move, and its record is unchanged

  Rule: R2 · The owner is asked only when their answer matters

    @executable
    Scenario: E5 · A base that would refuse the move is refused without asking
      When the owner names a base the build still falls short of
      Then the move is refused with ratchet-contract-shrank, and nothing is asked

    @executable
    Scenario: E6 · A story with nothing pinned needs no approval
      Given story 9/02 has no pinned contract
      When it is moved to in-review with --base naming a clean commit
      Then the move passes, and nothing is asked

    @executable
    Scenario: E7 · A move another check refuses is refused without asking
      Given the story has human acceptance nobody signed
      When the owner moves it to done with --base D and a reason
      Then the move is refused with uat-unsigned, and nothing is asked

    @executable
    Scenario: E8 · What changed while the owner was reading is not approved
      Given the build deleted another scenario while the question was open
      When the owner types 9/01
      Then the move is refused with ratchet-base-changed, and the record is unchanged
