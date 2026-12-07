@manual @cli @assets @work-stream
Feature: Witness consultation in both phases for every runtime pair

  Rule: R3 · Witness consultation in both phases for every runtime pair

    Scenario: E8 · Verify a real parent decision
      Given an authorized disposable project has a Claude parent, an eligible Claude advisor and conflicting story boundaries
      When autonomous refine reaches the decision
      Then the verifier witnesses one native consultation and can locate the parent's checked source and recorded decision

    Scenario Outline: Exercise the other runtime and phase pairings
      Given an authorized disposable project starts <phase> with <parent> and <advisor> and one seeded material decision
      When the parent resolves or escalates the decision
      Then evidence identifies one <route> consultation and the parent's checked source and decision or open question

      Examples:
        | phase | parent | advisor | route |
        | continue | Claude | Claude | native |
        | refine | Claude | Codex | Codex one-shot |
        | continue | Claude | Codex | Codex one-shot |
        | refine | Codex | Claude | Claude one-shot |
        | continue | Codex | Claude | Claude one-shot |
        | refine | Codex | Codex | Codex one-shot |
        | continue | Codex | Codex | Codex one-shot |
