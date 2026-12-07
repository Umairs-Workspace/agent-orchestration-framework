@cli @work @board
Feature: The new verb is registered in every census that lists the work commands
  @executable
  Scenario Outline: Each census names publish-stream
    When <census> is checked
    Then it names "aof work publish-stream" and passes

    Examples:
      | census                                                     |
      | the application command inventory                          |
      | the work command route-coverage arch test                  |
      | the work command CLI bijection arch test                   |
      | the command-core contract test                             |
      | the application assembly test                              |
      | the core application test                                  |
      | the source directory budget                                |
      | the workspace runtime audit                                |
      | the yarn installation bundle test                          |

  @executable
  Scenario: The verb holds no provider code
    When the provider-boundary arch test scans the publish-stream command and its store module
    Then it finds no provider endpoint, document, credential path or provider name
