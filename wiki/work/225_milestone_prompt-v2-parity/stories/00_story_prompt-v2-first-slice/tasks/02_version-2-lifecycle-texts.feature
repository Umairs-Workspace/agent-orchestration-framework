@cli @assets @executable
Feature: The version 2 lifecycle texts carry what the role briefs held
  In order that a version 2 session reads the guidance a solo session never read from a brief
  the four version 2 commands point at installed guides, start no role agent, and keep version 1
  continue's gates

  Background:
    Given the bundle rendered at version 2

  Scenario: Every rule the role briefs alone carried is in the guide version 2 points at
    When the guides are read
    Then each rule on the moved-rule list is present in the guide it was moved to

  Scenario: What version 2 continue relocated is in a guide it names
    When version 1 continue and version 2 continue are read
    Then each relocated passage is in version 1 continue and in its guide
    And version 2 continue names that guide

  Scenario: Every guide named is installed, and every installed guide is named
    When the version 2 commands, guides and helpers are read for guide paths
    Then every guide they name is one of the 14 installed
    And every installed guide is named by a command, a guide or a helper

  Scenario: The version 2 lifecycle commands start no role agent
    When refine, continue, verify and review are read for Claude Code and OpenCode
    Then none names a role agent
    And none carries a slot marker
    And none tells a solo session to play every role
    And no guide names a role agent

  Scenario: The delegation rules are stated once, and the commands point at them
    When the delegation guide is read
    Then it states the nine delegation rules
    And each lifecycle command names ".aof/guides/delegation.md"
    And continue, refine and review name the orchestrated default

  Scenario: Refine asks the security and compliance questions every time
    When version 2 refine is read
    Then it asks both conditional questions at Decide and names both guides
    And it says that the absence of the document is the decision
    And version 2 continue reviews with those lenses when the milestone carries either document

  Scenario: A typed milestone continue runs at most three stories at once
    When the milestone-walk guide is read
    Then it caps one session at three stories at once
    And it names "aof work loop <NN>" and a story span for more

  Scenario: Version 1 continue's gates, bounds and regions survive in version 2
    When version 2 continue is read
    Then it keeps the gate ladder, build terminator, review rounds, delta review, stall detection, read depth, progress tracking, review lanes and finding triage regions
    And it keeps the validate, doctor, run-start, run-complete, in-review and record-recall verbs
