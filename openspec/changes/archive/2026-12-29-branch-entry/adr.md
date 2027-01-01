<!-- Make each record link identify the decision so a reader can find its rationale. Keep this manifest separate from the records themselves. -->

# ADR Review Manifest

- Status: completed
- Review date: 2026-12-29

## Review Summary

ADR review completed for this change. Of the eleven decisions in
design.md, one qualifies: decisions 5 and 6 together set how
`lets go enter` recovers from a failure partway through, and later
commands that write follow the same rule. The other decisions are
recoverable from code, or are requirements that the `go-enter` spec
owns, such as the order of the base sources, the output's keys and the
stop messages.

## In-Force ADRs Reviewed

Every record in `docs/decisions/` was read by title and status.
ADR-028, ADR-056 and ADR-058 were read in full. These records bear on
this change:

- [ADR-017](../../../docs/decisions/ADR-017-lets-go-reads-where-a-run-stands-from-git-and-github.md): the command reads where the branch stands from Git and GitHub, and keeps no state between calls (D11).
- [ADR-020](../../../docs/decisions/ADR-020-lets-go-is-the-only-runner.md): `lets-go` stays the one runner; the command serves it.
- [ADR-021](../../../docs/decisions/ADR-021-where-an-outside-command-runs.md): the claim and the release run in lets code through the backlog adapter.
- [ADR-027](../../../docs/decisions/ADR-027-a-story-run-is-a-child-lets-go-session.md): a story run's child claims nothing, so it runs no `lets go enter` (D3).
- [ADR-028](../../../docs/decisions/ADR-028-each-story-run-works-in-its-own-worktree.md): each story of an epic run works in its own worktree; the command creates or reuses it.
- [ADR-031](../../../docs/decisions/ADR-031-lets-code-applies-a-step-skills-done-rule.md) and [ADR-057](../../../docs/decisions/ADR-057-lets-go-records-holds-the-order-of-the-steps.md): fixed sequences of `lets-go` move into `lets go` commands.
- [ADR-056](../../../docs/decisions/ADR-056-a-step-that-stops-to-ask-leaves-the-records-in-agreement.md): a stop leaves the records in agreement; the undo keeps a failed entry from leaving a claim with no branch.
- [ADR-058](../../../docs/decisions/ADR-058-lets-go-request-decides-where-a-run-starts-and-names-each-stop.md): the command's output copies the `stop` of `lets go request`, with the message the user sees.

## New Durable ADRs Created

- [ADR-059: lets go enter undoes only what its own call made, and reports what it could not undo](../../../docs/decisions/ADR-059-lets-go-enter-undoes-only-what-its-call-made.md)
