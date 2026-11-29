# 212 · `/aof:design-system mocks <milestone>` draws an unrefined milestone's mocks — example map

## R1 · `mocks` draws only a numbered milestone that has not been refined
- E1 · Milestone 214 is `not-started` and no story names it as its parent: its page is drawn [proposed]
- E2 · Milestone 198 is `done`: refused, naming its status and that redrawing a refined milestone's mocks is refine's job, and nothing is drawn [proposed]
- E3 · Milestone 214 is `not-started` but `aof:add-story` has already put one story under it: refused as refined, and nothing is drawn [proposed]
- E4 · The backlog milestone `milestone_autonomous-mode` has no number: refused, pointing to `aof work promote`, and nothing is drawn [proposed]
- E5 · Story 212 is named instead of a milestone: refused, because mocks belong to a milestone [proposed]

## R2 · The operator settles what is drawn, and their approval decides what lands
- E15 · 214's SPEC names a fleet table, empty, loading and populated, at 1280 and 390 wide: `mocks` shows that list first, the operator answers "drop 390", and only the 1280 boards are drawn [stated Q2]
- E16 · 214's SPEC names no screen at all: `mocks` says so and asks which screens to draw, and draws the ones the operator names [stated Q3]
- E17 · Asked which screens to draw, the operator names none: it stops, and nothing is drawn [proposed]
- E6 · The operator answers Approve: the page is imported into 214's `mocks/` and framed, and 214's `DESIGN.md` is not written [proposed]
- E7 · The operator answers Later: nothing in the repository changes, and the page stays on the canvas [proposed]
- E8 · The operator answers Revise with "the empty state needs a call to action": the same page is revised and the approval is asked again [proposed]
- E13 · The system lacks a warning colour, so a board draws it with the nearest existing token, and the operator approves: 214's `mocks/README.md` lists "no warning colour token" under `## Design-system gaps` [stated Q1]

## R3 · Refine starts from what `mocks` left
- E9 · 214's `mocks/` holds an approved import of its page, and the page has not changed since: refine draws nothing and asks nothing, and still names each imported frame in `DESIGN.md` as its surface's source of truth [proposed]
- E10 · The operator answered Later: refine starts from the boards already on 214's page and asks its own approval [proposed]
- E14 · 214's `mocks/README.md` lists "no warning colour token" as a gap and refine has nothing to draw: refine copies it under `## Design-system gaps` in 214's `DESIGN.md` [stated Q1]

## R4 · `mocks` runs only where it can draw and be answered
- E11 · The project has no `work.ui.designSystem`: it stops, naming `/aof:design-system extract`, and nothing is drawn [proposed]
- E12 · The session carries `AOF_RUN_ID` (a loop drives it): it stops, saying the subcommand is interactive and a driven refine draws the mocks [proposed]

## Questions
- Q1 · business · answered · The design system is `reference` mode here, so anything it lacks is drawn with its existing tokens and, at refine, listed under `## Design-system gaps` in `DESIGN.md` for you to pass to the system's owner. `mocks` writes no `DESIGN.md`. Is listing the gaps in its closing report enough, with refine recording them in `DESIGN.md` later, or should they also be written into the milestone's `mocks/README.md` when you approve? Answered (2026-11-29): also into `mocks/README.md` on Approve.
- Q2 · business · answered · `mocks` reads the screens, states and breakpoints to draw from the milestone's SPEC. Should it show you that list and let you correct it before it draws anything, or draw straight away and let a Revise correct it? Answered (2026-11-29): show the list first.
- Q3 · business · answered · When the milestone's SPEC names no screen at all, should `mocks` stop, or ask you which screens to draw? Answered (2026-11-29): ask which to draw.
- Q4 · technical · defaulted STORY.md#refine-decisions · What counts as "not refined": status `not-started` and no story under the milestone, both required (E3 is the case only the second catches)
- Q5 · technical · defaulted STORY.md#refine-decisions · Does `mocks` mint a run on the milestone? No: a run's start moves `not-started` to `in-progress`, which would make the milestone refined by drawing its mocks
- Q6 · technical · defaulted STORY.md#refine-decisions · Does `work.ui.designSystem` with `enabled` not `true` stop like an absent block? Yes: the practice is off, and the drawing steps are not rendered into the command
