<!-- Plain language: Make each record link identify the decision so a reader can find its rationale. Keep this manifest separate from the records themselves. -->

# ADR Review Manifest

- Status: completed
- Review date: 2026-12-10

## Review Summary

ADR review completed for this change. Of design.md's seven decisions,
one gets a record: how the check recognizes the test writer's commits.
The story first named them by their `Co-Authored-By` family, so a later
reader could plausibly switch to the family. That switch would break
the check whenever the test writer falls back to the builder's family,
when every commit carries the same family. The record keeps the reason
for the `Lets-Step: test` trailer, which "Read the trailer as `lets go
records` does" applies.

The other decisions are recoverable from the code or the specs: a
command rather than git steps in the skill, the `diff-tree
--no-renames` file rule, ancestry as "later", `--base` validation, and
the section's form can each be changed in one place and are described
by the test-ownership spec. Running the check as the first step of
*Finish the change* applies the user's decision that the check depend
on no schema, which the spec states. Writing the result to the pull
request applies ADR-019.

## In-Force ADRs Reviewed

- [ADR-017: lets-go reads where a run stands from Git and GitHub](../../../docs/decisions/ADR-017-lets-go-reads-where-a-run-stands-from-git-and-github.md)
- [ADR-019: Reviews record in the pull request](../../../docs/decisions/ADR-019-reviews-record-in-the-pull-request.md)
- [ADR-029: A step skill owns its rules](../../../docs/decisions/ADR-029-a-step-skill-owns-its-rules.md)
- [ADR-044: The build step records its author too](../../../docs/decisions/ADR-044-the-build-step-records-its-author-too.md)
- [ADR-045: The contracts round records itself in a commit trailer](../../../docs/decisions/ADR-045-the-contracts-round-records-itself-in-a-commit-trailer.md)
- [ADR-046: The test step records itself in a trailer that counts only after the contracts commit](../../../docs/decisions/ADR-046-the-test-step-records-itself-after-the-contracts-commit.md)

## New Durable ADRs Created

- [ADR-047: The test step's trailer, not the model family, marks the test writer's work](../../../docs/decisions/ADR-047-the-test-step-trailer-marks-the-test-writers-work.md)
