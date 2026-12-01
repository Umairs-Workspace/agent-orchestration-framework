@executable @cli @assets @scaffold
Feature: The register ships as a template and a milestone artifact

  WHY. Refine, continue and verify write entries by copying a template, never a grammar from memory
  (ADR-002 §1), and the register is a milestone document like `RESEARCH.md`, so the artifact list
  and every installed project know it.

  Scenario: the template teaches the five fields
    When `aof work init` installs a fresh project
    Then `.aof/templates/work/milestone/DECISIONS.md` exists
    And it opens with the `doc: decisions` frontmatter
    And its comment names the five fields, says Evidence holds one or more pointers separated by ";", lists the four pointer kinds (a record path with its anchor, a finding, the operator profile, the chat), and says a question nothing bears on is never written here but blocks its story
    And its worked entry is read complete by the register's reader

  Scenario: the register is a milestone artifact
    When the milestone artifact list is read
    Then it names "DECISIONS" with the file "DECISIONS.md"

  Scenario: the goldens move once, together
    When the golden harness runs for `work-init` and `project-init`
    Then every baseline that installs templates lists the new template, and matches its regenerated golden
    And no rendered command changes
