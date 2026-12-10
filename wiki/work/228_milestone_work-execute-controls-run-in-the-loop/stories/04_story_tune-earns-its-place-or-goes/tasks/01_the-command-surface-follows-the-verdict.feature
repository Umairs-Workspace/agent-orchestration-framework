@cli @work @planning @executable
Feature: The command surface follows the recorded verdict
  In order that `aof work tune` either commits a proposal or no longer exists (SPEC)
  exactly one of keep or delete holds, and it agrees with the verdict in the story's VERIFICATION.md (ADR-005 §2)

  Rule: R3 · On keep, the acceptor commits a proposal and verify reports what tune can commit

    Scenario: E9 · the acceptor commits the eligible proposal in a scratch workspace
      Given the recorded verdict is keep and "work:tune" is a registered command
      And a scratch workspace holding a copy of this repository's config and loop registry
      When I run "aof work acceptor --commit <key>" there with the key the verdict names
      Then the acceptor reports the proposal committed
      And the scratch workspace's config holds the knob's new value
      And this repository's config is unchanged

    Scenario: E10 · verify reports tune's commit-eligible count at a milestone's close
      Given the recorded verdict is keep
      When the installed verify prompt's milestone close is read
      Then it runs "aof work tune --json" and reports the number of commit-eligible proposals

    Scenario: E11 · without --commit the acceptor writes nothing
      Given the recorded verdict is keep and the scratch workspace above
      When I run "aof work acceptor --json" there
      Then no file in the scratch workspace changes

  Rule: R4 · On delete, tune and the acceptor are gone

    Scenario: E12 · the old verbs get the ordinary unknown-command answer
      Given the recorded verdict is delete
      When I run "aof work tune"
      Then it fails with the CLI's unknown-command answer for "tune"
      And "aof work acceptor" fails with the unknown-command answer for "acceptor"

    Scenario: E13 · nothing still cites the deleted commands
      Given the recorded verdict is delete
      When the installed loop registry, the bundle's prompts and the registered suites are searched
      Then no registry record or prompt cites "work:tune" or "work:acceptor"
      And no registered suite imports a deleted module
      And "aof work loops validate" reports no error

    Scenario: E14 · the harness ruling ledger survives the delete
      Given the recorded verdict is delete
      When a harness ruling is recorded through the harness transitions
      Then the ruling is written to its ledger exactly as before the delete

    Scenario Outline: every spelling of a deleted verb is unknown
      Given the recorded verdict is delete
      When I run "<command>"
      Then it fails with the CLI's unknown-command answer

      Examples:
        | command                                  |
        | aof work tune --json                     |
        | aof work tune --help                     |
        | aof work acceptor --commit work.loop.reviewRounds |
