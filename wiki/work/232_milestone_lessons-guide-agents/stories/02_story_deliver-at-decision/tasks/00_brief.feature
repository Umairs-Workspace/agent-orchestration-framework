@cli @work @validate @executable
Feature: Carry the lesson and evidence to the next decision
  Rule: R1 · Carry the lesson and evidence to the next decision
    Scenario: E1 · The archive lesson reaches the architect and developer on both runtimes before work starts
      Given an architect's mistake about a supplier's batch download support with memory disabled
      When Claude and root-launched Codex start refinement and connector replacement
      Then the architect and developer each receive one explained instruction before deciding

    Scenario: E2 · A discovered boundary changes the match and an unrelated edit gets no instructions
      Given a draft whose initial files are unrelated
      When refinement identifies the archive boundary and the brief is recomputed
      Then the new boundary receives guidance and unrelated decisions, phases and documentation receive nothing
