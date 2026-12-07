---
type: milestone
number: 219
slug: linear-work-store
title: "A project can keep its work-item tracking in Linear, and the aof work verbs behave as they do over files"
status: in-progress
owner: product-owner
created: 2026-12-04
updated: 2026-12-06
depends: [209]
schema: 1
aofVersion: 0.1.0
---
# 219 · A project can keep its work-item tracking in Linear, and the aof work verbs behave as they do over files

## Objective

A team that plans in Linear can see the work AOF is driving on its Linear workspace. Milestone 209
made the upstream board a project-owned definition: a YAML manifest and an adapter under the
project's `.aof/`, executed behind `WorkItemStore`, with Azure DevOps as the first worked example.
This milestone adds Linear as the second worked example, through the same entry point and with
no Linear-specific code in AOF.

AOF drives the tracked fields on Linear: title, status, parent, dependencies and order. **Amended
2026-12-05 (operator):** the board is also the document home. A remote board exists so the work is
not on disk, so the spec, records, acceptance criteria and task scenarios live on Linear too, and
each product is an initiative spanning repos, with every item naming its repo (219/06–09). This
replaces the earlier rule that the local work folder stays the document home, as it does for
Azure. Linear differs from Azure DevOps in ways that test the 209 contract. It is a GraphQL API.
Its auth goes through an OAuth app rather than a CLI sign-in. Its update mutations may carry no
revision precondition. Where the contract assumed an Azure-shaped provider, this milestone
generalises the shared schema and execution, so that the change helps the next tracker as well.

An existing project should not have to start again to adopt a board. A new `aof work` command
migrates a local file-based stream onto whichever board the workspace selects: Linear, Azure
DevOps or any other project-defined board. The command contains no provider-specific code.

It is met when:
- a project that selects a Linear board definition can run the `aof work` verbs and the loop
  end to end;
- the 205 suite exercises the Linear definition using recorded GraphQL responses, as it does
  the Azure and alternate boards;
- an external change to a linked Linear issue stops the running workflow, preserves the local
  work and identifies the changed item, and an explicit resync restores AOF's tracked values and
  verifies them before work can resume;
- the daemon-environment access probe reports Linear sign-in and board access per node;
- one verified run against a real Linear workspace is recorded;
- one command migrates an existing local stream onto the selected board. It can be previewed
  first, resumed after an interruption and repeated without creating duplicates. It is proven
  against both the Linear and Azure recorded boards, and on one real project migrated to Linear.
- a Linear board holds the work's documents: a milestone's spec and records, each story's user
  story and example map, each task's scenarios (as a sub-issue) and the ADR diagrams are read and
  written on the board; a product's projects from several repos sit under one initiative without
  mixing; and archiving an accepted milestone leaves no second copy of what Linear holds, while
  mocks, run records and AOF's other files stay in wiki/work (219/06–09, ADR-007, ADR-008).

## Scope

In scope:
- **Linear example.** An opt-in definition and project module, kept beside the Azure example. The
  definition supplies the team (or teams) and the type, state and relation mappings. A likely
  starting mapping: milestone to Project, story to Issue, task to sub-issue, `depends` to a
  blocking relation, order to `sortOrder`, and status to the team's workflow states. Refinement
  verifies this mapping and covers the remaining AOF item types (chore, spike, UAT, prototype).
- **Guarded writes without a provider precondition.** Research whether Linear can reject a stale
  update. If it cannot, the manifest declares the board's guard strength, and AOF's shared
  execution supplies the closest safe equivalent. That equivalent is a read-compare-write against
  the last acknowledged state, followed by verification after the write, with the remaining race
  window measured and recorded. The 209/ADR-003 latch and resync semantics stay unchanged.
- **Change detection.** Poll for changes since the saved cursor, for example issues updated since a
  timestamp or issue history. Detect an intervening edit even when no local edit is pending, and
  keep the conflict visible across a restart. Measure a polling interval that stays within
  Linear's complexity-based rate limits.
- **Auth through a Linear OAuth app** (operator decision, 2026-12-04), not a personal API key.
  Research the app flow that fits an unattended daemon: the grant, whether tokens refresh and how
  long they last, the scopes needed, and where each node keeps its token outside the repository.
  The sign-in belongs to the project's adapter, the way `az` does for Azure. Never write a client
  secret or token into the definition, recordings or diagnostics. Run the access probe in the
  daemon's own environment, the way 209/04 does for `az`, and report an expired or missing grant
  by name.
- **Migrate a local stream to the selected board.** Add an `aof work` command that publishes an
  existing file-based stream to the board named by `work.store.manifest`. Publication uses the
  same 209 path that completing refinement uses. A dry run lists what would be created, linked,
  ordered and related, and reports items the mapping cannot represent before anything is written.
  The command works through the 209 publication journal, so an interrupted run resumes and a
  repeated run links existing items instead of duplicating them. It covers live items in the
  stream and the backlog, their parent and `depends` relations, and their order. It is
  provider-agnostic, and the Azure example proves that. Afterwards the documents stay where they
  are, and each item links to one verified board ID.
- **Conformance.** Run the Linear definition through the work verbs against recorded responses,
  including a refused or detected stale status change. Keep FF-20901 in force: Linear URLs,
  GraphQL documents and auth stay in the example module.

Out of scope:
- Linear webhooks. They need a publicly reachable endpoint, so polling is the detection path here.
- Migrating archived (accepted) items. The migration covers live work, and archive stays a local
  file mode operation. Refine can revisit this if a team wants its history on the board.
- Board-to-board migration, such as Azure DevOps to Linear, and migrating from a board back to
  files.
- Two-way authoring, where an issue created in Linear becomes an AOF item. AOF publishes and owns
  the tracked fields, as it does in 209.
- 209's open gaps (Windows/WSL board mode and the ADR-003 diagram). They stay on 209's OUTCOME.

## Stories

- [x] `00_story_compare-guard` — A board that cannot refuse a stale write is still guarded.
- [x] `01_story_linear-example` — A Linear project supplies the mapped reads, guarded writes and its own sign-in.
- [x] `02_story_stream-publication` — An operator can move an existing stream onto the selected board.
- [x] `03_story_linear-conformance` — The work verbs, the loop and migration are verified against Linear.
- [x] `04_story_control-only-boards` — A board only control nodes may reach keeps its work off mesh workers.
- [x] `05_story_board-init` — An operator connects a project to its board with one command.
- [x] `06_story_board-documents` — The board is the only copy of the work: documents live on Linear.
- [x] `07_story_product-and-repo` — A product spans repos on one Linear workspace without their work mixing.
- [x] `08_story_completion-clears-board-documents` — Completing a milestone leaves no second copy of what Linear holds.
- [ ] `09_story_board-only-migration` — software-factory lives on Linear alone.

## Dependencies

- **209.** It provides the board definition schema, shared execution, publication journal,
  conflict latch and resync, the daemon access probe and the board conformance suite that this
  milestone reuses.
- **208.** It provides the `WorkItemStore` interface (through 209).
- **209's deferral.** 209 scoped migrating a file-based stream out "for a later item of its own".
  This is that item.
- **A Linear workspace** for the recorded responses and the live run, and a registered OAuth
  app (see Auth above).
