@cli @work @executable
Feature: A declared tier table splits agent output into build, governance and unattributed
  In order that the build-versus-governance split says what a version 2 run actually spent
  each agent type's output is classified by one declared table, and a type the table does not name
  is reported apart as unattributed, never folded into governance

  Rule: R1 · A build helper's output counts as build, and the judge's as governance

    Scenario: E1 · a standard helper's code is build and the judge's review is governance
      Given agent runs attributed to the item: aof-helper-standard writing 600 output tokens, aof-judge 300 and aof-architect 100
      When the item is observed
      Then build is 600 output tokens, 60% of build plus governance
      And governance is 400 output tokens, 40% of build plus governance

    Scenario: E2 · the developer and the light helper together are all build
      Given agent runs attributed to the item: aof-developer writing 500 output tokens and aof-helper-light 500
      When the item is observed
      Then build is 1,000 output tokens at 100%
      And governance is 0 output tokens at 0%

    Scenario Outline: Each agent type the table names is counted in its bucket
      Given one agent run of type <type> attributed to the item, writing 100 output tokens
      When the item is observed
      Then its 100 output tokens are counted as <bucket>
      And the per-role table lists <type> with 100 output tokens

      Examples:
        | type                | bucket     |
        | aof-developer       | build      |
        | aof-helper-light    | build      |
        | aof-helper-standard | build      |
        | aof-judge           | governance |
        | aof-architect       | governance |
        | aof-qa              | governance |
        | aof-product-owner   | governance |
        | aof-designer        | governance |
        | aof-researcher      | governance |
        | aof-security        | governance |
        | aof-compliance      | governance |

    Scenario: The classification reads one declared table, and the report names its build types from it
      Given the observe module's exported tier table
      Then every agent type the bundle installs at prompt version 1 or 2 is named in it exactly once
      And the report's build line names aof-developer, aof-helper-light and aof-helper-standard, read from that table

    Scenario Outline: The governance warning is judged over build plus governance only
      Given agent runs attributed to the item: aof-developer writing <build>, aof-qa writing <governance> and Explore writing <unattributed>
      When the item is observed
      Then the governance share is <pct>%
      And the report <warns> that governance took most of the generation

      Examples:
        | build | governance | unattributed | pct | warns        |
        | 600   | 400        | 0            | 40  | warns        |
        | 600   | 400        | 5000         | 40  | warns        |
        | 700   | 300        | 0            | 30  | does not warn |
        | 610   | 390        | 9000         | 39  | does not warn |

  Rule: R2 · Output from an agent type the table does not name is unattributed, never governance

    Scenario: E3 · an Explore agent's output stands beside the split, outside it
      Given agent runs attributed to the item: aof-developer writing 500 output tokens and Explore 500
      When the item is observed
      Then build is 500 output tokens at 100% of build plus governance
      And unattributed is 500 output tokens, 50% of all output, shown beside the split
      And the report says the build and governance percentages are taken over build plus governance only

    Scenario: E4 · with only unattributed agents, no build or governance percentage is stated
      Given one agent run attributed to the item: general-purpose writing 300 output tokens
      When the item is observed
      Then unattributed is 300 output tokens, 100% of all output
      And the report states no build or governance percentage, saying there is no build or governance output to split
      And the JSON summary's governancePct is null, not 0

    Scenario Outline: A type outside the table is unattributed
      Given one agent run of type <type> attributed to the item, writing 100 output tokens
      When the item is observed
      Then its 100 output tokens are counted as unattributed
      And build and governance are both 0

      Examples:
        | type              |
        | Explore           |
        | general-purpose   |
        | Plan              |
        | (no agent type)   |
        | aof-developer-old |
        | AOF-DEVELOPER     |

    Scenario: The JSON report keeps its existing keys and adds the new buckets beside them
      Given agent runs attributed to the item: aof-developer writing 600 output tokens, aof-qa 400 and Explore 250
      When the item is observed with --json
      Then tokenSplit holds buildOut 600, governanceOut 400 and governancePct 40
      And tokenSplit holds unattributedOut 250
      And tokenSplit's byRole still lists every agent type with its output, its share taken over all output
      And a snapshot written before this change still reads back through readLatestSnapshot
