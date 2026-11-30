@bug @finding-F-02 @executable @cli @design
Feature: An import uses the revision the operator reviewed

  Rule: R3 · Approval belongs to the reviewed revision

    Scenario: a valid pull returns different board bytes after approval
      Given the operator approved board b1 on m12 at canvas version v2
      And the previous local baseline contains its approved files and frames
      When the hosted read returns a complete set of files at v3 and v2 cannot be retrieved
      Then the workflow shows v3 for a new review
      And neither import nor capture is called with the v2 approval
      And the previous baseline's files and approval are preserved
