# ADR Review Manifest

- Status: completed
- Review date: 2026-12-30

## Review Summary

ADR review completed for this change. Of the design's decisions, only
where and how the assignment record is kept (D-1 and D-2) is costly to
reverse: every writer and the file format depend on it. The other
decisions are local to one command and its tests.

## In-Force ADRs Reviewed

- [ADR-017](../../../docs/decisions/ADR-017-lets-go-reads-where-a-run-stands-from-git-and-github.md): Git and GitHub decide where a run stands. The record does not decide which work is done.
- [ADR-020](../../../docs/decisions/ADR-020-lets-go-is-the-only-runner.md): `lets-go` stays the only runner; the record adds no runner.
- [ADR-022](../../../docs/decisions/ADR-022-a-step-reports-through-its-final-message.md) and [ADR-023](../../../docs/decisions/ADR-023-a-step-asks-through-its-report.md): the record keeps a report's outcome, and changes no report.
- [ADR-056](../../../docs/decisions/ADR-056-a-step-that-stops-to-ask-leaves-the-records-in-agreement.md): a step that stops to ask leaves the records in agreement; the record is not one of those records.
- [ADR-057](../../../docs/decisions/ADR-057-lets-go-records-holds-the-order-of-the-steps.md): `lets go records` holds the order of the steps; its entries gain `settled`, and the order stays there.
- [ADR-060](../../../docs/decisions/ADR-060-lets-go-epic-keeps-an-epic-runs-record-and-rebuilds-it-at-each-start.md): the epic run's record, in the same folder. The new record builds on it.

## New Durable ADRs Created

- [ADR-062](../../../docs/decisions/ADR-062-lets-keeps-each-goals-assignment-record-as-an-append-only-file-that-a-pointer-names.md): `lets` keeps each goal's assignment record as an append-only file that a pointer names.
