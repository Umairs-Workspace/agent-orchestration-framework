---
aof-generated: true
description: Extract this project's design system — read its code tokens and its mocks, exported or on the canvases you name, standardise them with you, show the operator the inventory, build a Design System artifact from it once they agree, check it against the code, and name it in work.ui.designSystem. With mocks <milestone>, draw an unrefined milestone's mocks on that system ahead of refine. Claude Code only.
argument-hint: "extract [<exported-mocks-dir>…] | mocks <milestone>"
aof-invocation: /aof:design-system
aof-runtime: claude
---

<objective>
Capture the project's look once, as a **Design System artifact** every later mock is drawn on, and
name it in `.aof/aof.config.json` → `work.ui.designSystem`. The system is built from the **code's
tokens** and the **mocks**: the repository's exported mocks and the boards of every canvas the
operator names, read back once, never live from Claude Design (198/ADR-004). Code beats mocks, and a
value only a mock paints is the operator's to accept, map onto a code token, or drop, never written
silently. **A project whose designs are scattered across canvases is consolidated here, first:** the
boards are read, their values are standardised onto the code's tokens with the operator, and only
then is the system built (198 F-06).

**The verbs own everything deterministic; this command owns only the Artifact calls and the two
conversations with the operator** (198/ADR-003). Every parse, comparison and config write is an
`aof design-system` verb, and this command reads each verb's `--json` answer. It never parses a
stylesheet, never compares two token sets by eye, and never edits the config by hand.

**Only Claude can do this**, because only a Claude session holds the Artifact tool. Codex and
OpenCode render no `aof:design-system`; say so if asked.

**A project's design lives in two artifacts, and never more** (198/ADR-005, ADR-006, amended
2026-11-27). An artifact has one type, so one artifact cannot be both:
- **the Design System**, which this command builds: the tokens, the README and the component cards;
- **the project's one Design canvas**, where every milestone's mocks are drawn, each milestone on a
  page of its own. This command draws on it only through `mocks <milestone>`, on that milestone's
  own page; `extract` only records its link, when one exists, so refine knows which canvas to add a
  page to.

**`mocks <milestone>` draws a milestone's mocks before anyone refines it** (212), so the operator can
see and settle what it looks like first, and refine then starts from mocks they already approved.
</objective>

<conversation>
**The operator's questions are answered, never acted on.** A reply that asks something, or that does
not plainly answer the question that was asked, gets an answer and the same question again; nothing
is published, deleted or written on it. A link on its own is information, not an instruction. Never
delete an artifact unless the operator says, in words, to delete that artifact. When you are unsure
what the operator wants, ask what they want to end up with, then say what is possible before doing
anything.
</conversation>

<config>
Parse `$ARGUMENTS`: the first word is the subcommand, `extract` or `mocks`. Anything else, or no
word at all, is a stop: name it and say that the subcommands are `extract` and `mocks <milestone>`.
- The words after `extract` are directories of freshly exported mocks (`.dc.html` or `.html`) the
  operator wants read as well.
- `mocks` takes exactly one word, the milestone's ref. None, or more than one, is a stop that says
  so.

Read `.aof/aof.config.json` → `work.dir` and `work.ui.designSystem`. `extract` needs no practice
switched on: it is what writes the block. `mocks` needs it on (below).
</config>

<process>
## `extract`

**0. Ask first: what exists, and what the operator wants.** Before any token is read, list the Design
System and the Design artifacts the operator can open (the Artifact tool's `list`, once with each
type), and say what the block names now. Then show the two-artifact layout above in two lines, and
ask once, in plain words, what they want to end up with. The usual answers:
- **build a new system from the code**, consuming the boards of **any number** of the listed
  canvases, so the designs scattered across them are consolidated into it (the rest of this
  process), or
- **name a system that already exists**, the operator's pick from the list: run step 9 with
  `--artifact <its link> --mode reference` and stop, or
- **stop**, with nothing changed.

In the same question, ask which canvases to consume, and which one canvas, if any, is the project's
canvas from now on: one of those consumed, another, or none (the first refine that draws creates
one). It is recorded in step 9 with `--canvas <link>`. A consumed canvas is read, never changed,
moved or deleted: retiring the old ones is the operator's, on their word. Never offer to merge the
system into a canvas: it is not possible.

**1. Gather the inputs (ADR-004 §1).**
- **The code:** the CSS files that declare the project's design tokens, usually the app's root
  stylesheet. Find them with Grep, and confirm the list with the operator in step 3. For AOF this is
  `apps/ui/src/index.css`.
- **The mocks:** every `mocks/` directory under `work.dir`, plus each directory the arguments name.
- **The consumed canvases:** read each one's `project/canvas.json` and every board it lists (its
  `project/*.dc.html` and `project/*.html`) back into a folder of its own under the scratchpad, one
  folder per canvas, keeping the file names. Each folder is one more `--mocks` directory in step 2.
  Read the boards, never their screenshots.

**2. Read the tokens and the mock-only values — through the verb, never by reading CSS yourself.**

```
aof design-system tokens <css-file>… --mocks <dir> [--mocks <dir>]… --json
```

Keep the answer: it is the token lists, in the Design System's shape, that the system is built
from. It also holds `unplaced`, every value the system cannot hold (with its file, line and reason),
and `mockOnly`, every colour a mock paints that no code token holds (with the files it appears in).
A refusal (a file it cannot read) is a stop: report it.

**3. Inventory the components the mocks repeat (ADR-004 §3).** Read the mocks and list the
components they repeat — for AOF, the bar, the nav, the scope segment, the pills, the cards and the
terminal pane — each with the mocks it appears in. A component is a repeated idiom, not every
element.

**4. The inventory review — the operator agrees before anything is published.** Show, in one message:
- the token counts per family (for AOF, 20 colours and 1 radius) and the CSS files they came from;
- every `unplaced` entry, saying the system will not hold it;
- every `mockOnly` value, grouped by its `nearest` code token, each for the operator to **map onto
  that token, accept as a new token, or drop**. Propose mapping where the verb's `distance` is
  small (a hair from the token: the same colour drawn twice) and say each value's distance, so
  the scattered boards' near-duplicates are standardised in one review;
- the component inventory;
- the title you propose: the project's name, unless the operator gives another.

Ask once, with `AskUserQuestion`: agree, change, or decline. In a session the loop drives
(`AOF_RUN_ID` is set) that question is posted through the loop, so ask it the same way: one
question, carrying the whole inventory. Never publish on a permission prompt nobody can answer.
- **Declined:** stop. Nothing is published and the config is not written.
- **A mock-only value accepted:** it goes into the **code first** — add it to the CSS file the
  tokens came from — and run step 2 again. It is never written into the system alone, so `check`
  stays clean from the first publish. Values the operator wants as one new token are accepted once:
  after the re-run, the others name it as their `nearest`, and are mapped.
- **A mock-only value mapped:** nothing is written to the code. The token's usage note in the
  system names the values it replaces, and refine brings each milestone's boards onto the token
  when it draws on that milestone's page.
- **Changed:** apply the change and show the inventory again.

**5. Resolve the title before publishing (ADR-005 §4).** List the Design System artifacts the
operator can open (the Artifact tool's `list`, with the Design System type). When any other system's
title equals the agreed title exactly, **stop before publishing**: name the title and every
candidate's title and link, and say the operator can pick another title or name an existing system
with `aof design-system use --artifact <link> --mode reference`. Never guess between them. Nothing
is published and the config is not written.

**6. Build and publish the system with the Design System type's own procedure (ADR-004 §4).**
- Read the type's instructions, and read its `from-code.md` **from the type, now, at run time**.
  This bundle ships no copy of it: a copy would go stale the day the type changes.
- Follow `from-code.md` with the inventory as its input. The token lists are the `tokens` answer of
  step 2, with a short usage note written for each token. Each listed component gets its README and
  a static preview. A live component bundle is out of scope.
- Record the provenance in the system's `tokens.json` `meta.source`: this repository, the ref you
  built from (`git rev-parse HEAD`) and the CSS paths.
- Mark the system's index `"editing": "code"`: it is synced from the code, and changes go through
  the code.
- Create it under the agreed title.

**7. Check the published system against the code (ADR-004 §5).** Save the published `tokens.json`
to a scratch file and run:

```
aof design-system check --tokens <scratch tokens.json> --source <css-file>… --json
```

It must report no drift (exit 0). Drift means the system does not hold exactly the code's tokens:
fix the system, publish it again and check again. Never move on with drift.

**8. The operator approves the published system.** Give them its link and ask once, with
`AskUserQuestion` (through the loop when it drives the session), whether to name it in the config.
A no ends the run: the system stays published and the config is not written.

**9. Name it in the config — through the verb, never by hand.**

```
aof design-system use --name "<title>" --mode owned --source <css-file> [--source <css-file>]… [--canvas <link>] --json
```

The mode is always `owned`, with the CSS files step 2 read as the source: a system someone else
owns is named with `--mode reference` (step 0). `--canvas` is the canvas the operator named in step
0; without it, a canvas the block already names is kept. Then run `aof project validate` and confirm
it reports no `design-system-*` finding.

**10. Give a named canvas its milestone pages, once (198/ADR-006 §0).** When step 9 named a canvas,
read its `project/canvas.json` back and run:

```
aof design-system canvas pages <canvas.json> --out <file> --json
```

When it reports `changed`, the canvas had no pages: the verb sorted every board onto its milestone's page `m<NN>` by the
milestone number its title starts with, and the rest onto `earlier`. Only each board's `page`
changed. Show the operator the sort, each page with its board count, and ask once whether to publish
it. On yes, publish `<file>` as the canvas's `project/canvas.json`; on no, publish nothing, and the
first refine that draws asks the same through its approval. A canvas that already has pages is left
as it is.

## `mocks <milestone>`: draw an unrefined milestone's mocks ahead of refine

This changes the repository only on Approve, and then only the milestone's `mocks/`. It never
writes the milestone's `DESIGN.md`: naming a surface's source of truth there is the refining
agent's. It mints no run on the milestone and writes no status: a run's start moves `not-started`
to `in-progress`, so drawing the mocks would refine the milestone.

**Before anything is drawn:**
- **A driven session stops.** When `AOF_RUN_ID` is set, stop before the verb runs. Say that the
  subcommand is interactive, and that a driven refine draws the mocks.
- **The practice must be on.** `mocks` needs `work.ui.designSystem` on. With no block, or a block
  whose `enabled` is not the boolean `true`, stop before drawing and name
  `/aof:design-system extract`, which builds and names the system. Steps 1–5 below are rendered
  into this command only while the practice is on, so a render that holds none of them is the same
  stop.
- **Ask the verb whether the milestone can be drawn, before any Artifact call:**
  ```
  aof design-system mocks target --item <milestone> --json
  ```
  A refusal is a stop: report it, and draw nothing. It refuses a milestone that has been refined (its
  status is not `not-started`, or a story is already under it), a backlog milestone with no number
  (naming `aof work promote`), and anything that is not a milestone. Keep the answer: `item` is
  `<NN>` below, `spec` is the SPEC to read, `mocks` is the directory, and `import` is what it already
  holds.

**On a capture retry**, when the approved import lacks its frame table or a listed PNG, run
`aof design-system mocks capture --item <NN> --json` locally and return its result before
settling the screens or contacting the canvas.

**Settle the screens with the operator.** Read the SPEC at the `spec` path the verb answered, and
list the surfaces, states and breakpoints it names. Show that list in one question, to correct or
accept, before the first board is drawn, and draw only the list as the operator left it. When the
SPEC names no screen, say so and ask which screens to draw. When the operator names none, stop:
nothing is drawn. The list is held for this session alone and written nowhere.

**Then draw, ask and import with steps 1–5, the same steps refine runs.** `<NN>` is the milestone,
and the approval's reference is `session <sessionId> <ISO instant>`.

     **Resuming an approved import with unfinished capture:** if the milestone's import README
     records approval and its frame table or a listed PNG is missing, run
     `aof design-system mocks capture --item <NN> --json` locally first. For a capture retry,
     return its result without drawing, importing or requesting approval again. For a new draw
     request, continue with the requested scope after capture succeeds.

     1. **Resolve the system (ADR-005 §4).** An `artifact` link is the system. A `name` is resolved
        here and only here: list the Design System artifacts the operator can open, and take the one
        whose title equals `name` exactly. **No match, or more than one, is a stop** before anything
        is drawn: name `name`, and every candidate's title and link, and create no canvas. Never
        guess between two.
     2. **Find the milestone's page on the project's one canvas** (ADR-006 §0).
        `work.ui.designSystem.canvas` is that canvas, and every milestone's mocks live on it, never
        on a canvas of their own.
        - **No `canvas` yet:** create one from the Design type, titled for the project, and record
          it at once with `aof design-system use --canvas <its link> --json`.
        - **The page, through the verb, never by eye.** Read `project/canvas.json` back and run
          `aof design-system canvas pages <it> --out <file> --item <NN> --json`. It answers the
          milestone's `page` and the boards already on it: the page the canvas already has for the
          milestone (`m<NN>`, or one the operator made whose name starts with its number, such as
          "05 · Directory"), else a new `m<NN>`. That id is `<page>` below; never assume `m<NN>`.
          When it reports `changed`,
          publish `<file>` as the canvas's `project/canvas.json`. When its `moved` list is not
          empty, the canvas had no pages and the verb sorted every board onto a page by the
          milestone number its title starts with: show the operator that sort (each page and its
          board count) in the approval question of step 4, since it changed only each board's
          `page`. Never move, change or remove a board or note on another milestone's page. A
          refusal (the type's limit of 40 pages) is a stop: the operator names a new canvas with
          `use --canvas`.
     3. **Draw on the page, starting from what is there.**
        - **Boards already on the page** are the starting point, never redrawn from scratch beside
          them. Bring each onto the system: its colours, type, spacing and radii become the system's
          tokens where it typed literal values. Then add a board for each surface, state and
          breakpoint the milestone needs and the page lacks, and change a board only where the
          milestone's scope differs from it.
        - **An empty page:** draw one board per surface, state and breakpoint.
        - **The milestone's `mocks/` already holds an import** of this page (its README has a
          `Canvas:` line and `Page: <page>`): when the page has not changed since that version and
          the scope still matches, there is nothing to draw and nothing to ask; the import stays the
          baseline. Otherwise revise the page, and the approved version replaces the import.
        - **Hand-made mocks** under `mocks/` (no `Canvas:` line) are a reference for the drawing,
          never the baseline: draw their surfaces on the page with the system.
        - Every board you add carries `"page": "<page>"`. Install the resolved system when the canvas
          does not hold it yet, following the type's own instructions. In `reference` mode, what the
          system lacks is drawn with its existing tokens, and each such gap is noted as one line of
          plain text for the system's owner: step 5 passes each one to the import as `--gap`.
     4. **Ask for approval** — one question that carries the page's link
        (`<canvas link>#page-<page>`): "Approve these mocks?", answered **Approve**, **Revise** (the
        change is in the answer's text) or **Later**. In a driven session (`AOF_RUN_ID` is set) it
        is one question per ask, which the loop posts. On Revise, revise the same page and ask
        again with the canvas's new version. Read the published page and its canvas version before asking, and include both in the first
        review and each revision. Stop on an unreadable version or an HTML response in place of a
        canvas. Keep that version with its answer. The question also says, in a line each, any sort step
        2 made, which existing boards step 3 brought onto the system or changed, and every gap.
        `mocks/` is untouched while the question is open: **only an approved canvas becomes a
        baseline.**
     5. **On Approve, pull it back and commit it — through the verbs, never by hand.** Read back
        `project/canvas.json`, every board on the milestone's page, every component those boards
        mount with `<dc-import name="X">` (the sibling `project/X.dc.html`, on whatever page it
        sits, and the components it mounts in turn), `project/ds/*/tokens.json` and
        the type's `artifact-type/dc-runtime.js` into one directory under the scratchpad, keeping
        their published paths. Pin every read to the approved version and check the read-back
        receipt for that version on every file. If that revision is unavailable, or any receipt
        identifies another version, discard the scratch pull and return to step 4 with the
        current page and its readable version. Wait for fresh approval before import or capture.
        If a receipt is missing, stop and report the failed read. Then run, in order:
        ```
        aof design-system mocks import <pulled-dir> --item <NN> --canvas <canvas link> --canvas-version <approved-version> --pulled-canvas-version <read-back-version> --page <page> --system <system link> --system-version <version> --approval "<reference>" [--gap "<gap>"]… --json
        aof design-system mocks capture --item <NN> --json
        ```
        Pass each gap step 3 noted as its own `--gap`, so the import's README lists it under
        `## Design-system gaps`. The approval's reference is `run <runId> ask <n>` in a driven
        session, and `session <sessionId> <ISO instant>` interactively. A refusal from either verb is
        a stop: report it. If capture failed after import, report the approved version as
        imported with frames pending. Retry capture locally and name frames only after it succeeds.

     **On Later, nothing is imported:** `mocks/` is untouched, and the page stays on the canvas,
     where the next drawing starts from its boards (step 3). **Nothing is ever published to the
     system** here, in either mode: the canvas installs it, and that is all. The system and the
     canvas stay two artifacts; never copy one into the other.

**What the answer leaves:**
- **Approve:** steps 1–5 imported and captured the page into `mocks/`, passing each gap as `--gap`,
  so its README lists them. Nothing else is written.
- **Later:** nothing is written. The page stays on the canvas, and refine will start from its boards.
- **Nothing to draw** (step 3 found the import in `mocks/` current): nothing is asked, and nothing is
  written.
</process>

<output>
For `extract`, report the system's title and link, its token counts, its components, the `check`
verdict, the canvas the block names (or that refine will create one) and its pages, and the block
`use` wrote.

For `mocks`, report the page's link, the operator's answer, the files the import wrote or that
nothing was written, and every gap. Say that `/aof:refine <milestone>` starts from this page.

On a stop, name the step that stopped and what the operator can do next, and say plainly what was
and was not published or written.
</output>
