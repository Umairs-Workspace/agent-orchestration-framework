@executable @cli @assets @distribution @design
Feature: Both Codex mock requests use the project's milestone page

  Rule: R2 · Both entry points draw on the configured milestone page

    Scenario Outline: E3 · interactive refine and the direct mocks request select the same page
      Given a configured reference system and the project's existing page named "12 · Inventory" with id "inventory"
      And milestone 12 is unrefined and that page already has board b1
      When <entry> draws the milestone in local Codex
      Then the shared drawing procedure uses the page id returned by canvas pages and starts from b1
      And the operator receives the canvas link ending in "#page-inventory", review version and design-system gaps

      Examples:
        | entry                       |
        | $aof-refine 12              |
        | $aof-design-system mocks 12 |

    Scenario: E4 · unsupported requests stop before starting Claude
      Given milestone 12 is done
      When the operator requests its mocks directly
      Then mocks target reports the refusal before a Claude session starts

    Scenario: E9 · the first milestone records a reusable project canvas
      Given the configured system is an artifact link and the project has no canvas
      When the operator requests mocks for milestone 12
      Then one project canvas is created and its link is recorded with design-system use --canvas
      And the request draws on m12 using that system
      And retry reuses the recorded canvas and its existing boards

    Scenario Outline: E10 · a system name must resolve unambiguously
      Given the configured system name is "Inventory" and <count> accessible systems match it exactly
      When the operator requests mocks
      Then Codex reports <result> before creating a canvas or changing any board

      Examples:
        | count | result                                 |
        | 0     | the unmatched name                     |
        | 2     | both matching titles and artifact links |

    Scenario: E11 · disabled drawing leaves ordinary refine available
      Given the design-system practice is disabled
      When the operator opens refine and invokes the direct mocks request
      Then refine's rendered procedure omits the Claude drawing steps
      And the direct mocks request explains the configuration required
      And neither path starts a Claude session
