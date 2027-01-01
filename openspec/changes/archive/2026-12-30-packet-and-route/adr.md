# ADR Review Manifest

- Status: completed
- Review date: 2026-12-29

## Review Summary

ADR review completed for this change. The titles of all 63 records in
`docs/decisions/` were read, and the records below in full, because they
bear on where a fixed sequence of `lets-go` lives. No decision in
`design.md` needs a new record:

- Moving the packet check and the route into `lets go request` applies
  ADR-058, which names the packet check as the next part of the start
  of a run to move into the command. It is not a new fork.
- Decisions 1, 3, 4 and 8 (the module, the shared thread read, the
  shared claim rule, the key order) can be read from the code and are
  cheap to change.
- Decisions 2, 5, 6 and 7 (when the packet is checked, how the body is
  read, the UTC day, exit 4 for no flow schema) are behavior that the
  `go-request` spec states and tests check. A spec owns them, not a
  record.

## In-Force ADRs Reviewed

- [ADR-020: lets-go is the only runner](../../../docs/decisions/ADR-020-lets-go-is-the-only-runner.md)
- [ADR-048: a change records its issue's Kind in .openspec.yaml](../../../docs/decisions/ADR-048-a-change-records-its-issues-kind-in-openspec-yaml.md)
- [ADR-055: lets-spec writes to ASD-STE100, named not copied](../../../docs/decisions/ADR-055-lets-spec-writes-to-asd-ste100-named-not-copied.md)
- [ADR-056: a step that stops to ask leaves the records in agreement](../../../docs/decisions/ADR-056-a-step-that-stops-to-ask-leaves-the-records-in-agreement.md)
- [ADR-057: lets go records holds the order of the steps](../../../docs/decisions/ADR-057-lets-go-records-holds-the-order-of-the-steps.md)
- [ADR-058: lets go request decides where a run starts, and a stop carries the message the user sees](../../../docs/decisions/ADR-058-lets-go-request-decides-where-a-run-starts-and-names-each-stop.md)
- [ADR-060: lets go epic keeps an epic run's record and rebuilds it at each start](../../../docs/decisions/ADR-060-lets-go-epic-keeps-an-epic-runs-record-and-rebuilds-it-at-each-start.md)

## New Durable ADRs Created

- None - no major durable architectural decisions were introduced. This
  change applies ADR-058.
