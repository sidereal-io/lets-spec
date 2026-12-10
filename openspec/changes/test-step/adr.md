<!-- Plain language: Make each record link identify the decision so a reader can find its rationale. Keep this manifest separate from the records themselves. -->

# ADR Review Manifest

- Status: completed
- Review date: 2026-12-09

## Review Summary

ADR review completed for this change. Two of design.md's decisions
qualify: who runs the test step (decision 1), and the record format the
contracts round and the test step write (decision 3). The other
decisions follow from these two or from existing records, and are cheap
to change in code or skill text.

## In-Force ADRs Reviewed

- [ADR-017](../../../docs/decisions/ADR-017-lets-go-reads-where-a-run-stands-from-git-and-github.md): `lets-go` reads where a run stands from Git and GitHub. The new rows' records follow it.
- [ADR-019](../../../docs/decisions/ADR-019-reviews-record-in-the-pull-request.md): reviews record in the pull request. ADR-046 builds on it.
- [ADR-020](../../../docs/decisions/ADR-020-lets-go-is-the-only-runner.md): `lets-go` is the only runner. ADR-045 builds on it.
- [ADR-029](../../../docs/decisions/ADR-029-a-step-skill-owns-its-rules.md): a step skill owns its rules. The contracts round's rules live in `lets-build`, and its prompt names only the round.
- [ADR-031](../../../docs/decisions/ADR-031-lets-code-applies-a-step-skills-done-rule.md): `lets go records` applies a step skill's done rule. The new done answers are mechanical reads of the **Tests** section.
- [ADR-032](../../../docs/decisions/ADR-032-lets-names-the-plan-steps-author.md) and [ADR-044](../../../docs/decisions/ADR-044-the-build-step-records-its-author-too.md): the plan and build steps credit their model in a `Co-Authored-By` trailer. The test writer credits its model the same way, and the **Tests** section names it.
- [ADR-038](../../../docs/decisions/ADR-038-a-code-review-fix-counts-as-a-plan-fix.md): a code review fix counts as a plan fix. Unaffected: the new commits change no plan path.

## New Durable ADRs Created

- [ADR-045: lets-go runs the test step between two build rounds](../../../docs/decisions/ADR-045-lets-go-runs-the-test-step-between-two-build-rounds.md)
- [ADR-046: The Tests section records the contracts round and the test step](../../../docs/decisions/ADR-046-the-tests-section-records-the-contracts-round-and-the-test-step.md)
