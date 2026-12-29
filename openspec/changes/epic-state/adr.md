<!-- Make each record link identify the decision so a reader can find its rationale. Keep this manifest separate from the records themselves. -->

# ADR Review Manifest

- Status: completed
- Review date: 2026-12-29

## Review Summary

ADR review completed for this change. Of the design's decisions, one
passes the test: where an epic run's state lives during the run. An
engineer could move it back into the skill, or keep it across runs,
without knowing why, and either reversal changes every call of the
command and the skill text that uses it. The other decisions, such as
the call names, the order of the reads and the move of the worktree
removal into code, live in code and the spec, and cost little to
change.

## In-Force ADRs Reviewed

Every record in `docs/decisions/` was listed, and these in-force
records were read because the change touches what they decide:

- [ADR-017: lets-go reads where a run stands from Git and GitHub](../../../docs/decisions/ADR-017-lets-go-reads-where-a-run-stands-from-git-and-github.md): the record is scratch and is rebuilt from Git and GitHub at each start.
- [ADR-020: lets-go is the only runner](../../../docs/decisions/ADR-020-lets-go-is-the-only-runner.md): `lets go epic` is a command that `lets-go` calls, not a second runner.
- [ADR-027: a story run is a child lets-go session](../../../docs/decisions/ADR-027-a-story-run-is-a-child-lets-go-session.md): the child's report and meta file are what `settle --child` reads.
- [ADR-028: each story run works in its own worktree](../../../docs/decisions/ADR-028-each-story-run-works-in-its-own-worktree.md): the worktree removal moves into the command with the same rules.
- [ADR-057: lets go records holds the order of the steps](../../../docs/decisions/ADR-057-lets-go-records-holds-the-order-of-the-steps.md): the same pattern, a command that prints ready-made lines.
- [ADR-058: lets go request decides where a run starts](../../../docs/decisions/ADR-058-lets-go-request-decides-where-a-run-starts-and-names-each-stop.md): the same test for a story shaped again.
- [ADR-059: lets go enter undoes only what its call made](../../../docs/decisions/ADR-059-lets-go-enter-undoes-only-what-its-call-made.md): the command removes only a worktree under `.workspace/lets-go/worktrees/`.

## New Durable ADRs Created

- [ADR-060: lets go epic keeps an epic run's record, and rebuilds it at each start](../../../docs/decisions/ADR-060-lets-go-epic-keeps-an-epic-runs-record-and-rebuilds-it-at-each-start.md)
