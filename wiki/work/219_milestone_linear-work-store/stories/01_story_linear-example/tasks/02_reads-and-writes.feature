@cli @work @board @adapter
Feature: Writes use the board key as the Linear ID, and every tracked change advances the revision
  Rule: R3 · Writes use the board key as the Linear ID, and every tracked change advances the revision
    @executable
    Scenario: E9 · A create whose reply was lost is found by its ID and never duplicated
      Given 17/02's board key is 3f1c9a2e-7b4d-4c1a-9e2f-5a6b7c8d9e01
      When its create sends that UUID as the issue ID and the reply is lost
      And the publication is retried
      Then the retry reads issue 3f1c9a2e-7b4d-4c1a-9e2f-5a6b7c8d9e01, finds it and sends no second create

    @executable
    Scenario: E10 · A relation change advances the revision even when updatedAt does not
      Given issue 17/02 was updated at 2026-12-04T10:00:00Z
      And a blocks relation was added to it at 10:05:00Z without advancing its updatedAt
      When the adapter reads 17/02
      Then its revision is 1796378700000

    @executable
    Scenario: E11 · A story depending on a milestone is refused and previewed as not representable
      Given story 17/02 depends on milestone 18, which is a project
      When the adapter's dry run is given that change
      Then it answers that 17/02's dependency on 18 is not representable, and nothing is written
      When the adapter is asked to apply the same change
      Then it is refused with linear-board-relation-unsupported naming 17/02 and 18

    @executable
    Scenario: E12 · Linear's own rebalancing is not a teammate's edit
      Given linked issues 17/01, 17/02 and 17/03 hold sort orders 1, 2 and 3
      When Linear rebalances them to 1, 2.5 and 4
      Then each issue's rank and revision read as before and the next poll records no stop

    @executable
    Scenario Outline: Each AOF relation becomes the Linear relation that can carry it
      Given <dependent> depends on <dependency>
      When the change is applied
      Then <answer>

      Examples:
        | dependent        | dependency       | answer                                                    |
        | milestone 18     | milestone 17     | project 18 gains a dependency relation on project 17      |
        | story 17/01      | story 17/00      | issue 17/00 blocks issue 17/01                            |
        | story 17/01      | story 16/03      | issue 16/03 blocks issue 17/01                            |
        | story 17/01      | milestone 16     | refused with linear-board-relation-unsupported            |
        | milestone 18     | story 17/02      | refused with linear-board-relation-unsupported            |

    @executable
    Scenario Outline: The dry run answers per change and writes nothing
      Given a change that <change>
      When the adapter's dry run is given it
      Then it answers <answer> and Linear receives reads only

      Examples:
        | change                                      | answer                                     |
        | creates milestone 19                        | representable                              |
        | moves 17/02 to in-review                    | representable                              |
        | gives 17/01 a dependency on milestone 16    | not representable, naming 17/01 and 16     |
        | creates a type the definition does not map  | not representable, naming the type         |

    @executable
    Scenario: A guarded update carries no revision precondition and is verified by readback
      Given 17/02 is linked and acknowledged
      When AOF moves 17/02 to in-review through the Linear example
      Then the read before the write and the readback after it are the only other requests
      And the update itself carries no expected revision
