<!-- Plain language: Make each record link identify the decision so a reader can find its rationale. Keep this manifest separate from the records themselves. -->

# ADR Review Manifest

- Status: completed
- Review date: 2026-12-10

## Review Summary

ADR review completed for this change. Of design.md's six decisions, one
qualifies: decision 2, the test step's record, a trailer that counts
only after the contracts commit. A later reader could swap it for
ADR-045's rule, the newest trailer commit since the plan last changed,
without seeing that the two differ when the contracts round reruns with
no plan change. The swap would let tests written against old contracts
count.

The other decisions are recoverable from the code or follow from
existing records: the `test` row started with `--for test` (decision 1)
follows the walk's `<step>` and `<for>` split and the `test` intent
that `lets delegate` already has; when a change needs a test step and
when the row is done (decision 3) are requirements in the go-records
spec; `lets-test` owning the test step's rules (decision 4) and
`lets-build` owning the code round's (decision 5) apply ADR-029; and
the prose edits (decision 6) are not a fork.

## In-Force ADRs Reviewed

- [ADR-017: lets-go reads where a run stands from Git and GitHub](../../../docs/decisions/ADR-017-lets-go-reads-where-a-run-stands-from-git-and-github.md)
- [ADR-019: Reviews record in the pull request](../../../docs/decisions/ADR-019-reviews-record-in-the-pull-request.md)
- [ADR-029: A step skill owns its rules](../../../docs/decisions/ADR-029-a-step-skill-owns-its-rules.md)
- [ADR-031: lets code applies a step skill's done rule](../../../docs/decisions/ADR-031-lets-code-applies-a-step-skills-done-rule.md)
- [ADR-032: lets names the plan step's author](../../../docs/decisions/ADR-032-lets-names-the-plan-steps-author.md)
- [ADR-044: The build step records its author too](../../../docs/decisions/ADR-044-the-build-step-records-its-author-too.md)
- [ADR-045: The contracts round records itself in a commit trailer](../../../docs/decisions/ADR-045-the-contracts-round-records-itself-in-a-commit-trailer.md)

## New Durable ADRs Created

- [ADR-046: The test step records itself in a trailer that counts only after the contracts commit](../../../docs/decisions/ADR-046-the-test-step-records-itself-after-the-contracts-commit.md)
