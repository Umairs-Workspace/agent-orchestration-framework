// src/work-acceptor/ledger.mjs — THE RULING RECORD (milestone 61 / ADR-006).
//
// This leaf holds the ruling record's frozen key set, the four words a pair can be, the two verdicts,
// and the constructor that refuses an incomplete record. It imports nothing, reads no file and reads
// no clock. The harness transitions record a ruling through `makeRuling`, and the acceptor store
// writes it to the ledger file.
//
// 228/04 removed `work:acceptor` and `work:tune`. The win/loss arithmetic this module once held
// (`tally`, `attained`, `evaluateRun`, `accrue`, `observedTieRate`, `assembleLedger`) and the
// evidence/budget state names went with them: their only caller was the acceptor command.

// ── THE RULING RECORD (ADR-006 §3) ───────────────────────────────────────────────
//
// The frozen key set, and it is exactly SPIKE §6's missing "why". A record missing any
// of them is refused AT CONSTRUCTION rather than rendered blank
// — a blank in the record justifying a configuration change is precisely the missing
// "why" this ledger exists to supply.
//
// `dwell` AND `dwellFrom`, AND NO COMPUTED EXPIRY. The declaration as read plus the
// epoch the change landed at. Nothing in this system counts a cycle of the receiving
// loop, so an expiry would be a fabricated conversion from a cycle count to a clock —
// banned by name (ADR-010 §5, 52/ADR-006 §5). There is no `dwellExpiry` here and there
// is no arithmetic below that could produce one.
export const RULING_KEYS = Object.freeze([
  "key",
  "from",
  "to",
  "epochId",
  "criterion",
  "ledger",
  "evalue",
  "counterMetric",
  "dwell",
  "dwellFrom",
  "provenance",
  "verdict",
  "refusals",
]);

// The four things a pair can be, the words a ruling's `ledger` sequence is written in.
export const PAIR_OUTCOMES = Object.freeze({
  FAVOURABLE: "favourable",
  UNFAVOURABLE: "unfavourable",
  TIE: "tie",
  UNMEASURABLE: "unmeasurable",
});

export const VERDICTS = Object.freeze({ COMMIT: "commit", REPORT_ONLY: "report-only" });

export const RULING_INCOMPLETE = "ruling-incomplete";

export class LedgerError extends Error {
  constructor(code, message, details = {}) {
    super(message);
    this.name = "LedgerError";
    this.code = code;
    Object.assign(this, details);
  }
}

function refuse(code, message, details = {}) {
  throw new LedgerError(code, message, details);
}

// A part of the record is missing when it is absent, undefined or null. `null` counts
// as missing deliberately: a key present and blank is the blank this refuses.
function missingParts(fields) {
  return RULING_KEYS.filter((part) => !Object.hasOwn(fields ?? {}, part) || fields[part] === undefined || fields[part] === null);
}

// makeRuling(fields) — construction, refusing rather than warning. A warning here
// produces a record that a configuration change was justified by something nobody can
// read.
export function makeRuling(fields = {}) {
  const missing = missingParts(fields);
  if (missing.length > 0) {
    refuse(
      RULING_INCOMPLETE,
      `Refusing the ruling: ${missing.join(", ")} ${missing.length === 1 ? "is" : "are"} missing. A ruling is the record justifying a configuration change, and a blank in it is the missing "why".`,
      { part: missing[0], parts: missing },
    );
  }
  const record = {};
  // Written key by key OFF THE FROZEN SET, so the record carries exactly those keys in
  // that order and no key of this module's choosing — and so no key is read by name.
  for (const part of RULING_KEYS) record[part] = fields[part];
  return Object.freeze(record);
}
