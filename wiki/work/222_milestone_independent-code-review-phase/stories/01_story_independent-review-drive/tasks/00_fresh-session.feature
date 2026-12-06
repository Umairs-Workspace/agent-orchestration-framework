@cli @work @work-stream
Feature: Run the installed reviewer in a fresh session on either runtime

  Rule: R1 · Run the installed reviewer in a fresh session on either runtime

    @executable
    Scenario: E1 · Start an independent Claude review
      Given a story has a completed Claude build with a known maker session and a captured change
      When the loop invokes the existing review drive with its own Claude selection
      Then a distinct Claude session starts the installed review command with the story change and its selected model and effort

    @executable
    Scenario: E2 · Keep Codex review cold on a delta
      Given continue fixed a Blocker after the first Codex review
      When the next independent pass starts
      Then a new Codex thread receives the fix delta and prior Blocker without inheriting maker or reviewer conversation

    @executable
    Scenario: E3 · Scope review to the captured build
      Given an agent build adds an untracked implementation file while an unrelated change already existed before the build
      When the reviewer receives its change context
      Then it sees the new file and the story delta without attributing the pre-existing change to the builder

    @executable
    Scenario Outline: Keep model work in its owning phase
      Given a <case> reaches the review drive
      When the runtime prepares a session
      Then the resulting launch <outcome>

      Examples:
        | case | outcome |
        | Codex build followed by Claude review | uses the selected Claude review model |
        | Claude build followed by Codex review | uses the selected Codex review model |
        | review in an autonomous loop | performs a cold review with no advisor attachment |
        | unsupported review model | fails visibly before a paid review |
