@cli @work @validate
Feature: Ask a fresh evaluator for prevention
  Rule: R1 · Ask a fresh evaluator for prevention
    @executable
    Scenario: E1 · Require an explicit bounded call
      Given evaluation is off by default
      When I preview or explicitly request evaluation on a supported runtime
      Then preview starts no model and evaluation starts at most one fresh bounded session with fixed criteria

    @executable
    Scenario: E2 · Explain a missed concern even after green checks
      Given the operator corrected work that passed its checks
      When an evaluator identifies a concern
      Then it cites evidence, the assumption, responsible role, missed signal and earlier intervention
      And it explains limits and prefers repair, then deterministic checks, then guidance or review

    @executable
    Scenario: E3 · Report clear, missing and incomplete outcomes separately
      Given enough evidence for a sound design or a gap in the record
      When an evaluator responds, times out, fails or returns an invalid answer
      Then a reasoned no-findings result is distinct from missing evidence and incomplete evaluation
      And no answer may edit criteria, approve a change or execute a proposal

    @manual
    Scenario: E4 · Compare printing, downloads and unfamiliar integrations
      Given fictional cases with no expected answers in the evaluator instructions
      When I run fresh evaluations for a library, an archive and an unfamiliar integration with a sound comparison
      Then the reports distinguish client ownership from independent proof of interoperability
      And the evaluator can recommend leaving the sound design unchanged
