# 231 · An operator correction becomes a regression check

## Delivered

### Project checks from retrospective lessons
A retrospective can turn one correction into a reviewable change tied to the project's fitness register. A fresh checkout runs the resulting check through the project's own tests with memory disabled. See [the printing-service walkthrough](../../guardrails.md).

## Assumptions

- **Project review** — the project applies and reverses executable changes through its ordinary review process.
- **Runner** — the configured suite discovers the check and reports unique names for the rejected and allowed examples.
