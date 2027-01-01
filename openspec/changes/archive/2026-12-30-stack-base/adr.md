# ADR Review Manifest

- Status: completed
- Review date: 2026-12-30

## Review Summary

ADR review completed for this change. The titles of all 63 records in
`docs/decisions/` were read, and the records below in full, because they
bear on where a fixed sequence of an epic run lives and on what `lets`
writes. One decision in `design.md` needs a new record:

- D-f and D-j, `lets go epic` makes the base move itself: the command
  family was read-only on GitHub, and a later reader could move the
  edit back to the skill without the reasons. ADR-061 records it.

No other decision needs one:

- D-a, D-b, D-d and D-g (a new call, the `stack` key, the order of the
  rules, no `Stacks on` line for a resumed story) are behavior that the
  `go-epic` and `lets-go` specs state and tests check. A spec owns them.
- D-e, a failure settles the story and exits 0, applies the pattern of
  ADR-058: a command that names a stop for the run to show exits 0.
- D-c, D-h and D-i (a fresh branch read, the record's version, the
  skill text) can be read from the code and are cheap to change.

## In-Force ADRs Reviewed

- [ADR-017: lets-go reads where a run stands from Git and GitHub](../../../docs/decisions/ADR-017-lets-go-reads-where-a-run-stands-from-git-and-github.md)
- [ADR-020: lets-go is the only runner](../../../docs/decisions/ADR-020-lets-go-is-the-only-runner.md)
- [ADR-027: a story run is a child lets-go session](../../../docs/decisions/ADR-027-a-story-run-is-a-child-lets-go-session.md)
- [ADR-028: each story run works in its own worktree](../../../docs/decisions/ADR-028-each-story-run-works-in-its-own-worktree.md)
- [ADR-058: lets go request decides where a run starts and names each stop](../../../docs/decisions/ADR-058-lets-go-request-decides-where-a-run-starts-and-names-each-stop.md)
- [ADR-059: lets go enter undoes only what its call made](../../../docs/decisions/ADR-059-lets-go-enter-undoes-only-what-its-call-made.md)
- [ADR-060: lets go epic keeps an epic run's record, and rebuilds it at each start](../../../docs/decisions/ADR-060-lets-go-epic-keeps-an-epic-runs-record-and-rebuilds-it-at-each-start.md)

## New Durable ADRs Created

- [ADR-061: lets go epic moves a stacked pull request's base itself](../../../docs/decisions/ADR-061-lets-go-epic-moves-a-stacked-pull-requests-base-itself.md)
