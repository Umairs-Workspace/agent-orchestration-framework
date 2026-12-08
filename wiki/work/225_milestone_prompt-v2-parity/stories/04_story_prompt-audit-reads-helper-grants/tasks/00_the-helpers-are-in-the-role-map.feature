@cli @work @validate @executable
Feature: The judge and the build helpers are in the prompt audit's role map
  In order that an instruction ordering the judge or a build helper to run a program it was never
  granted is found, and not skipped silently in a real run
  the audit's declared role map names the three helpers, and their installed grants are checked
  exactly as a role's are

  Scenario Outline: One bolded helper word attributes the clause to that helper
    Given an installed Claude Code document for <agent> whose "tools:" is "Read, Grep, Glob"
    And an installed command that says "<clause>"
    When the prompt layer is audited
    Then one capability finding is returned
    And it names <agent> and says its grant does not include Bash

    Examples:
      | agent               | clause                                                    |
      | aof-judge           | Before the verdict, the **judge** runs `aof work debt src/a.mjs`. |
      | aof-helper-light    | The **light helper** runs `npm test` once the edit lands.  |
      | aof-helper-standard | The **standard helper** runs `git commit -m "build"` at the end. |

  Scenario Outline: A helper word that does not attribute reports nothing
    Given an installed Claude Code document for aof-judge whose "tools:" is "Read, Grep, Glob"
    And an installed command that says "<clause>"
    When the prompt layer is audited
    Then no capability finding is returned

    Examples:
      | clause                                                                    |
      | The **helper** runs `aof work debt src/a.mjs`.                            |
      | The **the judge** runs `aof work debt src/a.mjs`.                         |
      | The judge runs `aof work debt src/a.mjs`.                                 |
      | The **judge** and the **developer** run `aof work debt src/a.mjs`.        |
      | The **judge** reads `aof work debt src/a.mjs` in the report.              |

  Scenario: The judge's own document attributes to itself
    Given an installed Claude Code document for aof-judge whose "tools:" is "Read, Grep, Glob"
    And that document says "Before you judge, run `aof work debt <the files under review>`."
    When the prompt layer is audited
    Then one capability finding is returned, naming aof-judge

  Scenario: A helper granted Bash is not reported
    Given an installed Claude Code document for aof-helper-standard whose "tools:" is "Read, Grep, Glob, Bash, Edit, Write"
    And an installed command that says "The **standard helper** runs `npm test` once the edit lands."
    When the prompt layer is audited
    Then no capability finding is returned

  Scenario: A helper that is not installed has no grant to check
    Given a project with no installed aof-judge document on any runtime
    And an installed command that says "Before the verdict, the **judge** runs `aof work debt src/a.mjs`."
    When the prompt layer is audited
    Then no capability finding is returned

  Scenario: The role map is the eight roles and the three helpers, each frozen
    Given the prompt layer's declared role map
    Then it holds eleven rows: the eight role agents and aof-judge, aof-helper-light and aof-helper-standard
    And aof-judge is attributed by "judge", aof-helper-light by "light helper" and aof-helper-standard by "standard helper"
    And the map and every word list in it are frozen
