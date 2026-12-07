@executable @bug @finding-F-05 @cli @work @board @adapter
Feature: A read by ID asks Linear for as many rows as it names

  WHY. software-factory's second "aof work board push" on 2026-12-06 stopped with "Linear answered
  HTTP 429: Rate limit exceeded. Only 2000000 complexity points are allowed per 1 hour" (F-05).
  Linear prices a page by the size it asks for: a projects page of 50 cost 10,000 points whether it
  found one project or none (A3). Each read by ID asked for pages of 50, so reading one issue cost
  about 20,500 points, and a push reads every task and document by ID.

  Rule: R3 · Writes use the board key as the Linear ID, and every tracked change advances the revision
    Scenario: A read by ID asks for as many rows as it names
      Given issue 17/02 in project 17
      When the adapter reads 17/02 by ID, and then reads its documents
      Then every issues or projects query filtered by ID asks for as many rows as it names
      And each document query asks for one row
