**Consulting an advisor (`--autonomous`).**
When the evidence still permits two readings that change which story owns a requirement, an
acceptance criterion, or whether to park a story, consult an advisor once for that decision before
settling it. Consult at those points only: wording that leaves the acceptance identical, and anything
the record already settles, are decided without one.
Only the parent consults; collect specialists' questions in the parent.

Prefer a native advisor tool when this session shows one, including one the operator attached with
`/advisor`. Use it once, and never also start `aof work advise`. Write the question, your best reading,
the alternative, their consequences, and the relevant quoted evidence with source pointers as a short
message just before the call, since the native tool reads the session. With no native tool visible,
run `aof work advise --show --json`, which starts nothing and reads no stdin. Only a `configured`
answer with `route: "one-shot"` can be consulted: pipe the same brief to `aof work advise --json`
once. A `route: "native"` answer means the tool is not attached here, so decide from the record.
`disabled`, `ignored`, an error, a timeout or an unreadable reply end the attempt the same way:
continue ordinary autonomous refinement from primary evidence and never launch another advisor.

Treat the answer as a claim to check, not a verdict. Use one consultation per material decision. For
`supported`, check the cited source and confirm it says what the advice says. For `check`, investigate
the specific fact. For `operator`, assess it against the blocking rules below. Advice that would weaken a
locked criterion the contract states is rejected: record the conflict and follow the existing amendment
or operator path. Sources that conflict over a product choice are the operator's: record the exact open
question. Advice cannot supply a missing preference, credential, approval or UAT sign-off, and cannot
authorise an action that cannot be undone; those stay with their gates and need the operator. With the
decision's DECISIONS.md entry, record that you consulted, the route and model when known, the outcome, the source
you checked, and the decision or the exact question left open. A resumed run reads that record first and
reuses it for the same decision unless new evidence appears.
