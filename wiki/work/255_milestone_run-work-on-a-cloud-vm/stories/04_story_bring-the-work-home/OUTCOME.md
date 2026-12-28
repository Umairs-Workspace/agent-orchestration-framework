# 255/04 · Bring the work home — Outcome

## Delivered

### `aof cloud collect <run>`
It brings a run's work back as one local branch, names the files that run by themselves, and can be run again at any time. Later work follows on the same branch, or beside it once the operator uses that branch.

### A VM goes only when its work is here
`collect` asks a VM that is up what it still has, and fetches that. It destroys the VM, the push key and the run's branches only when this machine holds every commit the VM named. Otherwise it keeps them and says how to go on.

### `collect --pr`
It opens a draft pull request that says nobody has reviewed the work. Work that has ever been seen to hold the Claude token is not published.

## Assumptions

- **No other run forges a log** — a VM that has already stopped is destroyed when its log says the work was confirmed, and any run's key can write a log.
- **A leaked token is seen before it is replaced** — nothing can search the work for a token that nobody has any more.

## Gaps

### A pull request on GitHub itself
- **Status:** open
- **Discharge condition:** 255/08 has opened one.
It has been tried with a stand-in `gh`.
