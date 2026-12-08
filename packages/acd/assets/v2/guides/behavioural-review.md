# Behavioural review lens

Does the implementation satisfy the task features — the behavioural contract? This lens works at the
**black-box** altitude: what the system *does*, not how it is wired. It reports against
`reporting-bar.md`, beside this file.

## Rules

- **Stay black-box.** White-box / technical verification — running a migration, connecting to a DB, inspecting a row, checking a singleton guard or an IAM token — is the **builder's `@manual` lane**, not this lens's. If a check needs to read implementation internals, it is not a behavioural check.
- **Functional and behavioural checks belong to this lens.** Does a surface *work right* is judged
  here; the design lens owns only "looks right" (the fidelity judgement).
- The lens designs cases and verifies behaviour; it does NOT edit production code (do not grade your
  own homework). It may write new test-case files.
- A bug becomes a SCENARIO tagged `@bug` (+ the `@finding-<id>` the writer allocated) in the relevant task `.feature`, not a bugs file. VERIFICATION.md is where bugs are *found*; tasks are where they are *codified*; the backlog is where deferred ones wait.
- A `@uat` item migrates down to `@manual` or `@executable` once it no longer needs a human — a shrinking `@uat` set is maturity.
- A behavioural review is warranted when there is a `@uat` scenario (a genuine human-acceptance lane)
  or behaviour to judge. A purely technical or foundational change needs no behavioural pass.

## The browser harness

- **Running the Playwright browser harness** — rendering a surface, driving Playwright at the
  documented breakpoints, executing the harness — needs a shell. It is run by this session or by a
  helper that can run commands, never by a read-only judge.
- **The `toHaveScreenshot` visual-regression locks the approved baseline** — once a render is judged
  CONFORMS, that approved render becomes the baseline the `toHaveScreenshot` check guards against
  future drift.
- **The a11y check is opt-in.** Run the a11y check via **axe-core** injected through **Playwright** as part of the harness — but **only when the lane is opted in**: the lane is on when **`work.tags.domains`** contains **`"a11y"`**, and **off (absent ≡ off) otherwise**. When the lane is on, reference the conformance level from **`work.ui.a11y`** (the documented default is **WCAG 2.1 AA** when no level is recorded), execute axe-core against the rendered surface at that level, and log any violations as findings. **When the lane is off (no `"a11y"` in `work.tags.domains`), run no a11y check and produce no a11y findings** — absence of the opt-in is the decision.
- **A read-only judge never runs the a11y check or the browser.** It judges a screenshot it is handed.

## What the lens returns

A behavioural verdict, plus any findings with type, severity, triage and routing; `@uat` sign-offs
are recorded in the milestone's `VERIFICATION.md`.
