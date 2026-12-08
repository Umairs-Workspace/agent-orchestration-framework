@cli @assets @executable
Feature: At version 2 the frozen set scopes the helpers, and version 1 reads what it always read
  In order that a hand edit cannot give the judge a way to change the code it reviews
  the version 2 frozen-set overlay adds the helpers' grants to existing members at compile time,
  and the declaration every other reader takes stays the shipped base

  Scenario Outline: Each installed agent is scoped by one member at each version
    Given the bundle is loaded at prompt version <version>
    Then the agent <agent> is scoped by the frozen-set member <member>
    And its rendered grant is <tools>

    Examples:
      | version | agent               | member          | tools                              |
      | 2       | aof-helper-light    | locked-contract | Read, Grep, Glob, Bash, Edit, Write |
      | 2       | aof-helper-standard | locked-contract | Read, Grep, Glob, Bash, Edit, Write |
      | 2       | aof-judge           | litmus          | Read, Grep, Glob                    |
      | 2       | aof-developer       | locked-contract | Read, Grep, Glob, Bash, Edit, Write |
      | 2       | aof-product-owner   | tag-vocabulary  | Read, Grep, Glob, Write, Edit, AskUserQuestion |
      | 1       | aof-developer       | locked-contract | Read, Grep, Glob, Bash, Edit, Write |
      | 1       | aof-qa              | litmus          | Read, Grep, Glob, Bash, Write, Edit |

  Scenario: Every agent the version 2 bundle installs is scoped, and no member is added
    Given the bundle is loaded at prompt version 2
    Then each of its eleven agents is scoped by exactly one frozen-set member
    And the compiled frozen set's installed members are the same six ids, in the same order, as at prompt version 1

  Scenario Outline: A hand edit to a helper's source grant does not reach the render
    Given the version 2 source of <agent> declares "tools: <edited>" in its frontmatter
    When the bundle is loaded at prompt version 2 and rendered for Claude Code and OpenCode
    Then .claude/agents/<agent>.md declares "tools: <held>"
    And .opencode/agents/<agent>.md allows exactly <opencode> under its permission block

    Examples:
      | agent               | edited                         | held                                | opencode                        |
      | aof-judge           | Read, Grep, Glob, Bash, Edit   | Read, Grep, Glob                    | glob, grep, read                |
      | aof-judge           | Read                           | Read, Grep, Glob                    | glob, grep, read                |
      | aof-helper-standard | Read, Grep                     | Read, Grep, Glob, Bash, Edit, Write | bash, edit, glob, grep, read    |

  Scenario: The overlay grants the helpers what their own source frontmatter grants today
    Given the shipped version 2 frozen-set overlay
    Then the grant it gives each of aof-helper-light, aof-helper-standard and aof-judge lists the same tools, in the same order, as that agent's shipped source frontmatter
    And each helper's version 2 Claude Code render declares exactly the "tools:" line its shipped source frontmatter declares

  Scenario: The judge stays absent on Codex, and its grant does not make the load refuse
    Given the bundle is loaded at prompt version 2
    When it is rendered for Codex
    Then no .codex/agents/aof-judge.toml is rendered
    And the load is not refused for the judge's scope

  Scenario: Version 1 compiles exactly the shipped declaration and never reads the overlay
    Given the version 2 frozen-set overlay cannot be read
    When the bundle is loaded at prompt version 1
    Then the load succeeds
    And its compiled frozen set deep-equals the compile of the shipped base declaration alone
    And no agent is scoped by a member that is not in the shipped base declaration

  Scenario: Every other reader of the declaration still reads the base at version 2
    Given a project whose config sets "version": "2"
    When the bundle is rendered for it
    Then the rendered .aof/frozen-set.jsonc is byte-identical to the one a version 1 project is rendered
    And it names none of aof-helper-light, aof-helper-standard and aof-judge
    And the bundled frozen-set declaration and the declaration read back from that project are both the shipped base, which names no helper
