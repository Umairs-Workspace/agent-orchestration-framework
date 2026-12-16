# 239 · Verification across delivery methods — Outcome

## Delivered

### From a focused correction to a gate decision

The same item plan connects project instructions, current checkout evidence, interrupted work and operator decisions across both delivery methods, with a separate comparison against independent regression results.

### Integrated sign-off

The [local decision](VERIFICATION.md#accept-decision) covered 44 suites and
810 passing cases. The CLI measured 23m 54s. Including review and status
acceptance took about 30m 36s, within the approved two-minute tolerance
on the 30-minute target (D5). On unchanged source,
only the failed group needed another run. The project lacks the input
declarations needed to retain passes across source corrections.

## Assumptions

- **Independent coverage** — A reviewed selection can close a bounded change. Broader checks remain necessary for release and unbounded impact.
- **Time target** — This checkout measures a 30-minute window across attempts. The representative comparison covers 19 checks and establishes no full-inventory duration.

## Gaps

### Full-inventory performance
- **Status:** open
- **Discharge condition:** Measure complete independent runs on the declared host, including queues and all retries, against a like-for-like baseline.
The available measurements establish neither a general tenfold speedup nor a 30-minute full-suite guarantee.
