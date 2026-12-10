@cli @work @work-stream @executable
Feature: A story's contract base is captured when its build starts
  In order to give the ratchet a base for every story (228/ADR-001 §1, §2)
  the system must snapshot a story's contract on its first run and read it before any history

  Background:
    Given a git checkout holding story 228/00 with no ref under "refs/aof/ratchet/"

  Rule: R1 · A story's contract base is captured once, when its first run after its tasks exist starts, and dropped when the story is accepted
    Scenario: E1 · The first run pins the contract as it stands, uncommitted features included
      Given the story holds three task features and one of them is not committed
      When I run "aof work run-start 228/00"
      Then "refs/aof/ratchet/228-00" names a commit whose parent is HEAD
      And that commit's tree holds all three task features

    Scenario: E2 · A later run keeps the first base
      Given the story's snapshot was taken on its first run
      And a scenario in one task feature has since been edited
      When the story's run is completed and "aof work run-start 228/00" runs again
      Then "refs/aof/ratchet/228-00" still names the first snapshot

    Scenario Outline: The snapshot is taken only once tasks exist, and holds no ignored file
      Given the story's tasks folder holds <features> task features
      And the ignored file "node_modules/x.js" exists
      When I run "aof work run-start 228/00"
      Then the snapshot ref is <ref>
      And the snapshot holds no "node_modules/x.js"

      Examples:
        | example | features | ref     |
        | E3      | 0        | absent  |
        |         | 1        | written |
        | E4      | 3        | written |

    Scenario: E19 · Accepting the story drops its snapshot
      Given the story is in-review with a snapshot under "refs/aof/ratchet/228-00"
      When I run "aof work status 228/00 done"
      Then no ref "refs/aof/ratchet/228-00" exists

  Rule: R2 · The ratchet's base is a supplied commit first, then the story's snapshot, then the history walk
    Scenario: E5 · The snapshot resolves a base the history walk cannot
      Given the story has a snapshot and no commit at which its record reads "in-progress"
      When I run "aof work ratchet 228/00 --json"
      Then the answer is ok and its base commit is the commit "refs/aof/ratchet/228-00" names

    Scenario Outline: Base precedence
      Given the story <snapshot> a snapshot and <history> an "in-progress" commit in its history
      When I run "aof work ratchet 228/00 --json" <flag>
      Then the answer is <answer>

      Examples:
        | example | snapshot | history | flag          | answer                                      |
        | E6      | has      | has no  | --base HEAD~3 | base HEAD~3, source "supplied"              |
        |         | has      | has     |               | base the snapshot, source "resolved"        |
        |         | has no   | has     |               | base the history walk's commit, "resolved"  |
        | E7      | has no   | has no  |               | code "ratchet-base-unresolved", no leg      |
