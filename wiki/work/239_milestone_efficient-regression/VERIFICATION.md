---
doc: verification
updated: 2026-12-16
---
# 239 · Efficient regression verification

## Fitness functions

| id | enforced by | result | red probe |
| --- | --- | --- | --- |
| FF-23901 | `test/arch/testing/acd-one-selector-one-changed-set.test.mjs` | passed | The test inserted a second specifier expression into the command text. The scan named the command and line. |
| FF-23902 | `test/arch/testing/acd-test-record-one-writer.test.mjs` | passed | Passed a second source naming the store to storeWriterProblems. It reported “other.mjs names the test-record store”. |
| FF-23903 | `test/arch/grade/acd-gate-result-is-evidence.test.mjs` | passed | Substituted a named result and a widened run for whole-tree evidence. Both left the acceptance condition false. |

## Findings

| id | finding | severity | disposition |
| --- | --- | --- | --- |
| F-01 | The imported Markdown fence parser in targeted.mjs triggers the single-selector control at line 21 because it constructs a regular expression. | Blocker | Resolved in 239/01 with fixed fence recognition. The unmodified control and negative probe passed. |
