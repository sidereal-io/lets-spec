<!-- Plain language: Make each record link identify the decision so a reader can find its rationale. Keep this manifest separate from the records themselves. -->

# ADR Review Manifest

- Status: completed
- Review date: 2026-12-13

## Review Summary

ADR review completed for this change. Of the design's ten decisions,
one passes the test: decision 6, with the part of decision 2 it depends
on. Moving the round's state into `lets-go` would look like a harmless
tidy-up, and would add state that ADR-017 rules out. The others can be
read back from code and specs, or are cheap to change: the `dispute`
field's shape, the reuse of `--for test`, the outcome lines, the terms `lets-go` carries, the report
file rewrite and the failure rule.

## In-Force ADRs Reviewed

Every accepted record in `docs/decisions/`, ADR-001 to ADR-047. These
bear on this change:

- [ADR-017](../../../docs/decisions/ADR-017-lets-go-reads-where-a-run-stands-from-git-and-github.md): `lets-go` keeps no state of its own.
- [ADR-023](../../../docs/decisions/ADR-023-a-step-asks-through-its-report.md): a step asks through its report, and resumes with its answers.
- [ADR-029](../../../docs/decisions/ADR-029-a-step-skill-owns-its-rules.md): the step skill owns its rules; the prompt carries only what the caller alone knows, such as the builder's dispute.
- [ADR-045](../../../docs/decisions/ADR-045-the-contracts-round-records-itself-in-a-commit-trailer.md) and [ADR-046](../../../docs/decisions/ADR-046-the-test-step-records-itself-after-the-contracts-commit.md): the step records that a changed test must not move.
- [ADR-047](../../../docs/decisions/ADR-047-a-note-made-before-the-first-tick-travels-in-a-commit-message.md): where a `test:` commit's Deviations Ledger note goes. A dispute round's commit carries none.

## New Durable ADRs Created

- [ADR-048: A dispute round's outcome reaches the builder as a marked answer](../../../docs/decisions/ADR-048-a-dispute-rounds-outcome-reaches-the-builder-as-a-marked-answer.md)
