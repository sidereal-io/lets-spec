<!-- Make each record link identify the decision so a reader can find its rationale. Keep this manifest separate from the records themselves. -->

# ADR Review Manifest

- Status: completed
- Review date: 2026-12-29

## Review Summary

ADR review completed for this change. Of the thirteen decisions in
design.md, one qualifies: decisions 5 and 6 together set how a `lets`
command at the start of a run answers, and later stories (#443, #435)
follow that pattern. The other decisions are recoverable from code, or
are requirements that the `go-request` spec owns, such as the stop order
and the re-shape date rule.

## In-Force ADRs Reviewed

Every record in `docs/decisions/` was read by title and status. ADR-017,
ADR-025 and ADR-057 were read in full. These records bear on this
change:

- [ADR-017](../../../docs/decisions/ADR-017-lets-go-reads-where-a-run-stands-from-git-and-github.md): the command reads where a run starts from Git and GitHub, and keeps no state.
- [ADR-020](../../../docs/decisions/ADR-020-lets-go-is-the-only-runner.md): `lets-go` stays the one runner; the command serves it.
- [ADR-021](../../../docs/decisions/ADR-021-where-an-outside-command-runs.md): backlog reads run in lets code through the adapter.
- [ADR-025](../../../docs/decisions/ADR-025-an-item-key-is-opaque.md): only the backlog provider parses a key, so the command asks it.
- [ADR-031](../../../docs/decisions/ADR-031-lets-code-applies-a-step-skills-done-rule.md) and [ADR-057](../../../docs/decisions/ADR-057-lets-go-records-holds-the-order-of-the-steps.md): fixed sequences of `lets-go` move into `lets go` commands.
- [ADR-037](../../../docs/decisions/ADR-037-a-plugin-may-leave-out-what-its-backend-lacks.md): a provider with no comment thread gives `rejected`, not an error.

## New Durable ADRs Created

- [ADR-058: lets go request decides where a run starts, and a stop carries the message the user sees](../../../docs/decisions/ADR-058-lets-go-request-decides-where-a-run-starts-and-names-each-stop.md)
