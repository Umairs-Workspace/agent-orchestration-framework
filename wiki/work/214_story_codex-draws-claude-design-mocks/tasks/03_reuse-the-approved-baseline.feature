@executable @cli @work @design
Feature: Approved Claude Design boards become the Codex milestone baseline

  Rule: R4 · An approved import is reusable evidence

    Scenario: E7 · the approved import serves the direct request and subsequent refine
      Given v2 of the Inventory board uses system s1 and records a missing compact spacing token
      When the operator approves v2 before refine
      Then mocks import and capture produce an offline frame
      And the import README identifies the canvas, page, v2, s1, approval reference and gap
      And the direct request leaves DESIGN.md to refine
      When refine finds the approved import current for the milestone scope
      Then it names the captured frame and gap in DESIGN.md without drawing or requesting approval again

    Scenario: E12 · capture resumes from the approved import
      Given v2 was approved and imported
      When capture reports a missing browser
      Then Codex reports that v2 was imported and its frames are pending
      And no missing frame is named in DESIGN.md
      When the browser becomes available and the operator retries
      Then capture reads the existing v2 import and records the frames with their original approval
      And the retry makes no hosted draw or approval request
