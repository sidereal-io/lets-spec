<!-- Plain language: Make each record link identify the decision so a reader can find its rationale. Keep this manifest separate from the records themselves. -->

# ADR Review Manifest

- Status: completed
- Review date: 2026-12-16

## Review Summary

ADR review completed for this change. Of the design's eight decisions,
two pass the test:

- Decision 1, with decision 2: one skill holds the ranking rules, and
  callers pass who wrote the work. A later change could plausibly put a
  rule back into one caller, and the copies would drift again.
- Decision 3's code-review tiers, with decision 4: the order by what
  each family wrote. Flattening it back to "outside every author family"
  would look like a simplification and would let the builder review its
  own code.

The others can be read back from the specs and the skill texts, or are
cheap to change: the line `Reviewer's tier: <tier>`, how `lets-go`
holds a user's allowed model for one step, the link to the skill's file,
and where the README lists the skill.

## In-Force ADRs Reviewed

Every accepted record in `docs/decisions/`, ADR-001 to ADR-052. These
bear on this change:

- [ADR-006](../../../docs/decisions/ADR-006-the-caller-chooses-the-model.md): a resolver lists the models it can run, and the caller chooses.
- [ADR-008](../../../docs/decisions/ADR-008-lets-tries-the-ranked-models.md): the skill ranks the models, and `lets` tries them in order. ADR-053 builds on it.
- [ADR-017](../../../docs/decisions/ADR-017-lets-go-reads-where-a-run-stands-from-git-and-github.md): `lets-go` keeps no state of its own, so a model the user allows is held for the step only and written nowhere.
- [ADR-029](../../../docs/decisions/ADR-029-a-step-skill-owns-its-rules.md): a skill states its rules for every caller, which `lets-choose-model` does.
- [ADR-044](../../../docs/decisions/ADR-044-the-build-step-records-its-author-too.md), [ADR-045](../../../docs/decisions/ADR-045-the-contracts-round-records-itself-in-a-commit-trailer.md) and [ADR-047](../../../docs/decisions/ADR-047-the-test-step-trailer-marks-the-test-writers-work.md): the trailers code review reads. ADR-047's test ownership check still never reads the family; only the ranking does.
- [ADR-050](../../../docs/decisions/ADR-050-step-instructions-lists-another-family-first.md): `lets delegate` already orders the test step's and the build step's options by family, so the skill adds no rule for them.

## New Durable ADRs Created

- [ADR-053: One skill ranks the models for every delegated session](../../../docs/decisions/ADR-053-one-skill-ranks-the-models-for-every-delegated-session.md)
- [ADR-054: Code review ranks model families by what they wrote](../../../docs/decisions/ADR-054-code-review-ranks-families-by-what-they-wrote.md)
