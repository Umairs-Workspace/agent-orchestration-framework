import { createAcceptorCriterionServices } from "./support/acceptor-services.mjs";
const _aofCriterion = createAcceptorCriterionServices();
// Traceability: milestone 61 / story 04 — the ledger half of the rule and the ledger, narrowed by 228/04 to what
// survives the removal of `work:acceptor`.
//
//   tasks/05_the-ledger-accrues-across-epochs.feature — the ruling record's refusal at construction only
//
// What stays is the RULING RECORD: `makeRuling` refuses a record missing any frozen key when it is made. The
// harness transitions write that record to the ledger (`packages/work/src/harness-transitions.mjs`), so its shape
// and completeness rule are still live. The win/loss arithmetic (`accrue`, `attained`, `evaluateRun`, `tally`,
// `observedTieRate`), the assembly refusal (`assembleLedger`) and `rulingsUnderCurrentCriterion` had one caller,
// the acceptor command, and went with it with their cases.
import assert from "node:assert/strict";

const criterionDigest = _aofCriterion.criterionDigest;
const defaultCriterion = _aofCriterion.defaultCriterion;
import {
  LedgerError,
  PAIR_OUTCOMES,
  RULING_INCOMPLETE,
  RULING_KEYS,
  makeRuling,
} from "@aof/work/acceptor/ledger";

const shipped = defaultCriterion();
const W = PAIR_OUTCOMES.FAVOURABLE;

// A complete ruling — all thirteen frozen keys — carrying the DIGEST OBJECT.
function ruling(overrides = {}) {
  const criterion = overrides.underCriterion ?? shipped;
  const { underCriterion: _unused, ...rest } = overrides;
  return makeRuling({
    key: "work.loop.reviewRounds",
    from: 1,
    to: 2,
    epochId: "61",
    criterion: criterionDigest(criterion),
    ledger: [W],
    evalue: 1.5,
    counterMetric: { before: 0, after: 0, direction: "unchanged", measured: true },
    dwell: "cycles:2",
    dwellFrom: "61",
    provenance: "acceptor",
    verdict: "report-only",
    refusals: [],
    ...rest,
  });
}

// The phrase each Examples row names, and the frozen key(s) it stands for.
//
// "the dwell expiry" is read as the dwell DECLARATION and the epoch it started at,
// which is what the record actually holds. ADR-006 §3 and ADR-010 §5 ban a computed
// expiry by name — nothing in this system counts a cycle of the receiving loop, so
// converting one into a clock would be a fabricated conversion — so the row is
// discharged over `dwell` AND `dwellFrom`, and no `dwellExpiry` key exists to drop.
const MISSING_PART_ROWS = Object.freeze([
  ["the knob it names", ["key"]],
  ["the value it moved from", ["from"]],
  ["the value it moved to", ["to"]],
  ["the milestone it was rendered in", ["epochId"]],
  ["the criterion it was rendered under", ["criterion"]],
  ["the win, loss and tie sequence", ["ledger"]],
  ["the wealth it attained", ["evalue"]],
  ["the counter-metric reading", ["counterMetric"]],
  ["the dwell expiry", ["dwell", "dwellFrom"]],
  ["its provenance", ["provenance"]],
  ["its verdict", ["verdict"]],
  ["the refusals it reports", ["refusals"]],
]);

function refusalFrom(body) {
  try {
    body();
  } catch (error) {
    return error;
  }
  assert.fail("expected a refusal, and nothing was refused");
  return null;
}

export const acceptorLedgerTests = [
  {
    name: "61/04 task 05: a ruling missing any part of its record is refused when it is made (12 Examples rows)",
    run: () => {
      assert.equal(RULING_KEYS.length, 13, "the frozen key set");
      const covered = new Set(MISSING_PART_ROWS.flatMap(([, parts]) => parts));
      assert.deepEqual([...RULING_KEYS].filter((key) => !covered.has(key)), [], "every frozen key is named by a row");
      for (const [phrase, parts] of MISSING_PART_ROWS) {
        for (const part of parts) {
          const complete = { ...ruling() };
          delete complete[part];
          let produced = null;
          const refusal = refusalFrom(() => {
            produced = makeRuling(complete);
          });
          assert.equal(produced, null, `${phrase}: no ruling is produced with that part left blank`);
          assert.ok(refusal instanceof LedgerError);
          assert.equal(refusal.code, RULING_INCOMPLETE);
          assert.equal(refusal.part, part, `${phrase}: it is refused naming ${part}`);
          assert.match(refusal.message, new RegExp(part));
          // A key present and BLANK is the same refusal — a null in the record
          // justifying a configuration change is the missing "why".
          assert.equal(refusalFrom(() => makeRuling({ ...ruling(), [part]: null })).part, part);
        }
      }
    },
  },
];
