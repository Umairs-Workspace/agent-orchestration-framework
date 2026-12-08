@cli @adapter @distribution
Feature: A named Codex tier remains useful across driven tool schemas

  Rule: R3 · Claims about spawn-time overrides come from the driven tool
    @executable
    Scenario: E5 · A launcher can select the pinned tier by name alone
      Given a v2 project with a native model pin on "aof-helper-light"
      And a fixture launcher accepting a named agent with no per-call model parameter
      When the installed light helper is selected by its name
      Then the selected definition carries that native model without a per-call override
      And selecting the unpinned standard definition leaves the session model inherited

    @manual
    Scenario: E6 · The verification record identifies the actual driven spawn signature
      Given an AOF-driven Codex turn in a v2 checkout with a known native tier pin
      When the verifier inspects the model-visible helper tool and verifies the named-tier route it offers
      Then the evidence identifies the Codex version, driven turn and observed tool signature
      And it states whether named selection and a per-call model argument are available
      And it records the named-tier result or the observed capability limit
      And any claim of an explicit per-call override is supported by the field exposed in that turn
