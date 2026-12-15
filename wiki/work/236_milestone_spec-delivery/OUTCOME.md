# 236 · Projects can mix spec and acceptance-criteria delivery by milestone — Outcome

## Delivered

### Mixed delivery in a single project
Operators can deliver a small change directly from its spec and require scenario-level evidence for another milestone in the same stream without changing how completed work is interpreted.

### Targeted regression for either delivery method
Projects can enable `work.test.gate.allowTargeted` and list the required suites in a milestone’s SPEC. AOF checks the recorded passes again at acceptance. Full regression remains the default.
