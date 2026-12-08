@cli @assets @executable
Feature: A version 2 frozen-set overlay that cannot mean what it says is refused by name
  In order that a typo in the overlay never installs a helper with a grant nobody declared
  the merge refuses, before anything is rendered, any entry that is not an agent grant added to an
  existing agent-tool-scope member for an agent nothing else scopes

  Scenario Outline: An overlay entry that cannot be merged refuses the version 2 load
    Given the version 2 frozen-set overlay holds <entry>
    When the bundle is loaded at prompt version 2
    Then the load is refused with the code <code>
    And the refusal names <named>
    And the overlay refusals name the overlay file they came from
    And nothing is rendered

    Examples:
      | entry                                                                                             | code                       | named              |
      | grants for the member "test-isolation", which the shipped declaration does not declare           | frozen-set-overlay-invalid | "test-isolation"   |
      | grants for the member "gate-order", which is enforced at the worker launch envelope               | frozen-set-overlay-invalid | "gate-order"       |
      | grants for the member "anchors", which is enforced by permission denials                          | frozen-set-overlay-invalid | "anchors"          |
      | a grant to aof-developer under "locked-contract", which the shipped member already scopes          | frozen-set-overlay-invalid | "aof-developer"    |
      | a grant to aof-qa under "locked-contract", while the shipped "litmus" scopes aof-qa                | frozen-set-overlay-invalid | "aof-qa"           |
      | a grant to aof-judge under "litmus" and another under "tag-vocabulary"                            | frozen-set-overlay-invalid | "aof-judge"        |
      | an entry for "litmus" that also carries "protects"                                                 | frozen-set-overlay-invalid | "protects"         |
      | an entry for "litmus" that also carries a "deny" rule                                              | frozen-set-overlay-invalid | "deny"             |
      | a grant to aof-judge of an empty tool list                                                         | frozen-set-overlay-invalid | "aof-judge"        |
      | a grant to aof-helper-heavy, which the version 2 bundle does not install                           | frozen-set-compile-refused | "aof-helper-heavy" |

  Scenario: An overlay that is not parseable is refused by name at version 2
    Given the version 2 frozen-set overlay file holds text that is not parseable JSON
    When the bundle is loaded at prompt version 2
    Then the load is refused with the code frozen-set-overlay-invalid
    And the refusal names the overlay file

  Scenario: A refused overlay leaves version 1 untouched
    Given the version 2 frozen-set overlay grants aof-developer under "locked-contract"
    When the bundle is loaded at prompt version 1
    Then the load succeeds
    And its compiled frozen set deep-equals the compile of the shipped base declaration alone

  Scenario: The shipped overlay merges cleanly
    Given the shipped version 2 frozen-set overlay
    When the bundle is loaded at prompt version 2
    Then the load is not refused
    And the overlay names only the members "locked-contract" and "litmus"
