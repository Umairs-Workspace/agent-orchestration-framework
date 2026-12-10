# 228/03 · Each loop phase is credited to the loop it runs — example map

## R1 · Each phase the loop shell runs declares the loop it runs, with the shell as its parent
- E1 · The loop mints a `continue` run on 228/03: its `brief.loop` reads `id: loop:build-to-green` and `parent: loop:autonomous-cascade` [proposed]
- E2 · The loop mints a `refine` run on 228: its `brief.loop` reads `id: loop:autonomous-cascade` and `parent: null` [proposed]
- E3 · The loop mints a `verify` run on 228/03: its `brief.loop` reads `id: loop:verify-triage-accept` and `parent: loop:autonomous-cascade` [stated Q1]
- E4 · A `continue` run's declaration lists the keys it listed before this change in the same order, with `parent` as its last key [proposed]

## R2 · The execution record credits each inner loop, and the shell once, per loop run
- E5 · Loop run `lr-1` on 228/03 ran refine, continue at cycles 1 and 2, the independent review and verify: `aof work loop-record 228/03` lists `loop:autonomous-cascade` once, `loop:build-to-green` with 2 cycles and 2 attempts, `loop:review-fix-rereview` and `loop:verify-triage-accept`, and none of the four under "Declared, never ran" [proposed]
- E6 · Loop run `lr-2` ran continue only, with code review left off, so review happened inside the continue session: `loop:review-fix-rereview` stays under "Declared, never ran" [proposed]
- E7 · Two loop runs `lr-1` and `lr-2` each ran continue on the same story: the record shows two `loop:build-to-green` engagements and two `loop:autonomous-cascade` engagements, one of each per loop run [proposed]

## R3 · Runs minted before this change stay credited as they were
- E8 · 198's three continue runs carry `id: loop:autonomous-cascade` and no `parent`: `aof work loop-record 198` still shows one `loop:autonomous-cascade` engagement with phases `continue` and 3 attempts, and `loop:build-to-green` under "Declared, never ran" [proposed]
- E9 · A loop run resumed across the change holds an old continue run (`loop:autonomous-cascade`, no `parent`) and a new one (`loop:build-to-green`, `parent: loop:autonomous-cascade`): the cascade engagement counts both runs and the build-to-green engagement counts only the new one [proposed]

## Questions
- Q1 · business · answered · The SPEC asks for the build and review phases to be credited to their own loops. Refine also credited the verify phase to `loop:verify-triage-accept` (ADR-004 §1), because the same table has the same defect there and the loop is already declared. Should verify be credited to its own loop as well, or stay credited to the cascade? Answer: include verify; it is credited to `loop:verify-triage-accept`.
- Q2 · technical · defaulted ADR-004 · Does the shell's engagement still span every run of its loop run? Yes: it reads exactly as today's single engagement, and each inner loop's engagement is added beside it (§3).
- Q3 · technical · defaulted ADR-004 · Where does `parent` sit in the declaration? Last, after the conditional `autonomous`, `codeReview` and `execution` keys, so no earlier key moves (§2).
- Q4 · technical · defaulted ADR-004 · Does the shell's own loop id stay exported? Yes, read from the table's entry rather than spelt a second time, so the modules and suites that import it keep working (§1).
- Q5 · technical · defaulted ADR-004 · Where is the phase mapped to its loop? Where the shell builds each declaration from its phase, so the build, review, verify and repair call sites are unchanged (§1).
