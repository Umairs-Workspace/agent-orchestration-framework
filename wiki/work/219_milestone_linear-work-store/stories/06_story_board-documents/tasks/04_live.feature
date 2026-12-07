@cli @adapter @board
Feature: Documents, tasks and diagrams live on the VoiceVox workspace
  Rule: R2 · Documents, tasks and diagrams have one place each on the board, and nothing else leaves wiki/work
    @manual
    Scenario: The AOF app may create documents, sub-issues and uploads on VoiceVox
      Given the AOF app signed in on this control node
      When one milestone with one story, one task and one diagram is pushed to VoiceVox
      Then VERIFICATION records each Linear call that succeeded or was refused, and its error when refused

    @manual
    Scenario: Linear's display of an uploaded SVG and its size limit are recorded
      Given the push above
      When the operator opens the project's ARCHITECTURE document on Linear
      Then VERIFICATION records whether the SVG shows inline, and the template pushes the PNG in its place if it does not
      And VERIFICATION records the largest description and document Linear accepted, or the refusal it gave
