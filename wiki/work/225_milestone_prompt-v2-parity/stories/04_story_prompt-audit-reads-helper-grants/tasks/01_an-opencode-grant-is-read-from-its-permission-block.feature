@cli @work @validate @adapter @executable
Feature: The audit reads an OpenCode agent's grant from its permission block
  In order that a helper's OpenCode document is judged on the grant OpenCode will actually apply
  the grant of an installed OpenCode agent is read from the "permission:" block that the OpenCode
  rendering writes in place of "tools:", and an agent it allows "bash" is granted Bash

  Scenario Outline: The permission block decides whether an OpenCode agent is granted Bash
    Given an installed OpenCode document for aof-helper-light whose frontmatter carries the permission block <block>
    And that document says "Before you report, run `npm test`."
    When the prompt layer is audited
    Then <count> capability finding is returned for .opencode/agents/aof-helper-light.md

    Examples:
      | block                                                          | count |
      | "*": deny, bash: allow, edit: allow, glob: allow, grep: allow, read: allow | 0 |
      | "*": deny, glob: allow, grep: allow, read: allow                | 1     |
      | "*": allow                                                      | 0     |
      | "*": allow, bash: deny                                          | 1     |
      | "*": deny, bash: deny                                           | 1     |

  Scenario: An OpenCode agent with neither a permission block nor a "tools:" key grants nothing, as a Claude Code one does
    Given an installed OpenCode document for aof-helper-light whose frontmatter carries neither "permission:" nor "tools:"
    And that document says "Before you report, run `npm test`."
    When the prompt layer is audited
    Then one capability finding is returned for .opencode/agents/aof-helper-light.md

  Scenario: The grant is read per runtime, so one runtime's rendering never answers for another
    Given an installed Claude Code document for aof-judge whose "tools:" is "Read, Grep, Glob, Bash"
    And an installed OpenCode document for aof-judge whose permission block allows glob, grep and read only
    And an installed OpenCode command that says "Before the verdict, the **judge** runs `aof work debt src/a.mjs`."
    And an installed Claude Code command that says the same
    When the prompt layer is audited
    Then one capability finding is returned, for the OpenCode command
    And no capability finding is returned for the Claude Code command

  Scenario: The bundle's own version 1 render reports no gap for an agent its runtime grants Bash
    Given this repository's bundle rendered at prompt version 1 for Claude Code, Codex and OpenCode into an empty project
    When the prompt layer is audited
    Then no capability finding names aof-architect
    And every capability finding names an agent whose installed document on that finding's runtime grants no Bash
    And the product owner's memory-recall clause in refine is still reported, once for Claude Code and once for OpenCode

  Scenario: A Claude Code grant is read exactly as before
    Given an installed Claude Code document for aof-product-owner whose "tools:" is "Read, Grep, Glob, Write"
    And an installed command that says "The **PO** runs `aof work audit` now."
    When the prompt layer is audited
    Then one capability finding is returned, naming aof-product-owner and Bash
