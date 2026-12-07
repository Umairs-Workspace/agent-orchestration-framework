# 219/05 · Board init

## Mechanism

Three seams, each beside one that already exists.

- **Templates.** Move the Linear and Azure examples into `@aof/work`'s `assets/boards/<name>/`,
  add `"assets"` to the package's `files`, and resolve the folder through core's package asset
  class, as the ACD templates are. `board-templates.mjs` lists and resolves templates (name or
  path) and copies one into the project. The golden lanes' `selectBoard` and the two
  `*.test-support.mjs` loaders read the definitions from the template folder. The recordings stay
  in the fixtures.
- **Setup capability.** `capabilities.setup` joins `accessProbe` and `dryRun` in the schema, the
  loader and `boardCapabilities()`. The verb hands it an I/O port: `ask`, `askSecret` (raw-mode
  stdin, no echo), `choose`, `say`, plus `interactive: process.stdin.isTTY`. A non-interactive
  port's `ask` throws a coded fault naming the missing key. The Linear `setup.mjs` owns the
  credentials file, the team listing, the admin-scoped token and the creates. It reuses
  `mappingGaps` from the adapter for "what is missing". The Azure setup checks `az account show`.
- **Verb group.** Register `work:board-init`, `work:board-publish`, `work:board-access` and
  `work:board-resync` on routes `["work","board",…]`. Keep `work:board-access-alias` and
  `work:resync-board-alias` on the old routes; they call the same run and write the rename notice
  to stderr. Rename the publish-stream command and module in place. Update the conflict remedy
  text, the loop's `resync` hint and the preflight's probe argv.

`init` itself is a short sequence: resolve, refuse another board, copy or adopt, set the
manifest, call `setup`, write the returned values into the project's `board.yaml` (re-dump through
`js-yaml`, keeping comments is not required), run the access probe, and print the next step.

## Verification step

`test/work/board-init.test.mjs` runs the verb end to end in a temp project, with
`AOF_GLOBAL_HOME` and `HOME` isolated. A recorded Linear transport (extend `linear-board.mjs`
with the token grant per scope, `teams`, `workflowStateCreate`, `projectStatusCreate`,
`issueLabelCreate`, `projectLabelCreate` and the description updates) answers it. A fake `az` on
PATH stands in for Azure. Then run the golden lanes, which now load from the templates, and the
censuses the new routes move. The live run (task 05) is the operator's, in a terminal.

## Out of scope

Board-to-board moves. Deleting anything on the board: the "AOF type" labels are removed by hand.
Routing a worker's board access through the control node.
