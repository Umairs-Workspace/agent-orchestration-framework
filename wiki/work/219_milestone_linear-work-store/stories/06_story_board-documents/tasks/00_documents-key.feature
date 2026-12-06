@cli @adapter @board
Feature: A board definition says whether it holds the documents
  Rule: R1 · A board definition says whether it holds the documents
    @executable
    Scenario: E1 · The Linear template holds the documents and Azure keeps the repository
      Given the shipped Linear and Azure DevOps templates
      When each definition is loaded with the shared loader
      Then the Linear definition answers documents "board"
      And the Azure definition answers documents "repository"
      And the Azure and alternate boards' 209/05 replays pass unchanged

    @executable
    Scenario: E2 · A board that holds the documents must name its document operations
      Given a definition that declares documents "board" and names no readDocuments operation
      When the definition is loaded
      Then it is refused with work-board-definition-invalid naming readDocuments
      And no adapter module is imported

    @executable
    Scenario Outline: The documents key accepts only its two values
      Given a definition whose documents key is <value>
      When the definition is loaded
      Then it <answer>

      Examples:
        | value      | answer                                                     |
        | absent     | loads, and answers documents "repository"                  |
        | repository | loads, and answers documents "repository"                  |
        | board      | loads, when readDocuments and writeDocuments are both named |
        | wiki       | is refused with work-board-definition-invalid naming documents |
