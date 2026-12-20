# 239/04 · Run only the checks still needed for sign-off — example map

## R1 · Require complete evidence while retaining valid passes
- E1 · One reader changes and only its dependent suite must rerun under a complete mapping [proposed]
- E2 · A shared input change, later failure or mismatched CI environment invalidates stale passes [proposed]
- E3 · A suite that passed beside a deliberate skip counts its passes and names the skip; a run of nothing but skips counts nothing [proposed]

## Questions
