@cli @work @validate @executable
Feature: Record reliance and hold affected work
  Rule: R1 · Record reliance and hold affected work
    Scenario: E1 · Record an inherited choice without reopening it
      Given a peer offers the agreed interface
      When any role records the clause, assumption, supporting evidence and overturn condition or asks for evidence
      Then the note survives a fresh read without blocking work or launching review

    Scenario: E2 · Hold only affected work after contradictory evidence
      Given a choice conflicts with an objective, principle or observed behaviour
      When an agent reports the counterexample and consequence for one story
      Then direct build, resume and acceptance respect the hold while its sibling can proceed

    Scenario: E3 · Refuse ambiguity and preserve evidence
      Given a cited decision
      When a report lacks evidence, names an ambiguous clause or repeats a valid report
      Then only one valid challenge survives and the source stays intact
