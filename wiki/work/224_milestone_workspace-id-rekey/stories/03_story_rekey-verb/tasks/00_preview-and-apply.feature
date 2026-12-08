@cli @work @board @executable
Feature: Preview by default, apply on request, and record the move
  In order to merge a duplicate workspace id without surprises
  the operator previews the whole move, then applies exactly that plan (224/ADR-002)

  Background:
    Given an isolated global home on a node whose daemons are stopped
    And "a1" is held in the projection store, the journal, the mesh-root files and the project "/repo"

  Rule: R1 · The verb previews by default and writes nothing

    Scenario: E1 · The preview lists everything and changes nothing
      When the operator runs `aof mesh rekey --from a1 --to c9`
      Then the output has one section per store, listing its moves, collisions and blockers
      And it lists any history it would leave naming "a1"
      And every store and file on the node is unchanged

    Scenario: E2 · Nothing to move is said plainly
      Given nothing on the node names "q7"
      When the operator runs `aof mesh rekey --from q7 --to c9`
      Then the verb answers that nothing names "q7" on this node

    Scenario: E3 · A canonical id new to the node is pointed out, not refused
      Given "c9" has no descriptor, row or pin on this node
      When the operator runs `aof mesh rekey --from a1 --to c9`
      Then the preview says "c9" is new to this node
      And the preview still lists the moves

    @bug @finding-F-01
    Scenario: A preview on a node with no stores creates none
      Given the node has no projection store and no journal
      When the operator runs `aof mesh rekey --from q7 --to c9`
      Then the verb answers that nothing names "q7" on this node
      And the node still has no projection store and no journal

  Rule: R2 · `--apply` carries out the preview's plan, store by store, and records it

    Scenario: E4 · An apply leaves nothing to move and records what it did
      When the operator runs `aof mesh rekey --from a1 --to c9 --apply`
      Then the record "rekeys/a1--c9.json" under the mesh root lists every move and every losing record
      And running `aof mesh rekey --from a1 --to c9` again answers that nothing names "a1" on this node

    Scenario: E5 · A failed apply can be finished by running it again
      Given the mesh-root files cannot be written
      When the operator runs `aof mesh rekey --from a1 --to c9 --apply`
      Then the verb exits non-zero and names the files store as the one that failed
      And the project "/repo" still resolves workspace id "a1"
      When the files can be written again and the operator re-runs the apply
      Then nothing on the node names "a1" outside the history the preview listed

    Scenario: E6 · The output says what to do next
      When the operator runs `aof mesh rekey --from a1 --to c9 --apply`
      Then the output ends by saying to restart this node
      And to rekey every worker before the control node

  Scenario: The JSON outcome carries the same plan
    When the operator runs `aof mesh rekey --from a1 --to c9 --json`
    Then the output is one JSON document with `ok`, `applied: false` and one entry per store
